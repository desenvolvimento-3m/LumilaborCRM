import { useMemo, useRef, useState } from 'react'
import {
  Plus,
  Send,
  ChevronDown,
  Pencil,
  Ban,
  RotateCw,
  Trash2,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  PlayCircle,
  Loader2,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { LoadingState, EmptyState, ErrorState } from '../components/States'
import ConfirmDialog from '../components/ConfirmDialog'
import { useToast } from '../components/Toast'
import { useAsync } from '../hooks/useAsync'
import { StatusBadge, MessageTypeBadge } from '../components/Badges'
import { fmtDateTime } from '../lib/format'
import { TASK_STATUS_LIST, MESSAGE_TYPE_LIST, can } from '../lib/constants'
import {
  listTasks,
  listTaskGroups,
  claimTaskForSending,
  setTaskStatus,
  updateTaskGroupStatus,
  retryTask,
  deleteTask,
} from '../lib/queries'
import { sendMessage, getInstanceById } from '../lib/evolutionApi'
import TaskForm from './TaskForm'
import TaskGroupsDetail from './TaskGroupsDetail'

export default function Tasks() {
  const toast = useToast()
  const { data: tasks, loading, error, refetch } = useAsync(() => listTasks(), [])
  const [statusFilter, setStatusFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [expanded, setExpanded] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [sendingId, setSendingId] = useState(null)
  // Ref-level lock: impede chamadas concorrentes mesmo que o estado React
  // ainda não tenha re-renderizado (ex: duplo clique antes do próximo frame).
  const isSendingRef = useRef(false)

  const filtered = useMemo(() => {
    return (tasks || []).filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false
      if (typeFilter !== 'all' && t.message_type !== typeFilter) return false
      return true
    })
  }, [tasks, statusFilter, typeFilter])

  function openEdit(task) {
    setEditing(task)
    setFormOpen(true)
  }

  async function handleCancel(task) {
    setConfirm({
      title: 'Cancelar disparo',
      message: 'O disparo será marcado como cancelado e não será enviado. Continuar?',
      confirmLabel: 'Cancelar disparo',
      onConfirm: async () => {
        try {
          await setTaskStatus(task.id, 'cancelled')
          toast.success('Disparo cancelado.')
          refetch()
        } catch (e) {
          toast.error(e.message)
        }
      },
    })
  }

  async function handleRetry(task) {
    try {
      await retryTask(task.id)
      toast.success('Disparo reenfileirado (pending).')
      refetch()
    } catch (e) {
      toast.error(e.message)
    }
  }

  function handleDelete(task) {
    setConfirm({
      title: 'Excluir disparo',
      message: 'Esta ação remove o disparo e seus vínculos com grupos permanentemente. Continuar?',
      confirmLabel: 'Excluir',
      danger: true,
      onConfirm: async () => {
        try {
          await deleteTask(task.id)
          toast.success('Disparo excluído.')
          refetch()
        } catch (e) {
          toast.error(e.message)
        }
      },
    })
  }

  function handleSendNow(task) {
    setConfirm({
      title: 'Enviar agora',
      message: `Enviar esta mensagem para ${task.total_groups || 0} grupo(s) imediatamente via Evolution API?`,
      confirmLabel: 'Enviar agora',
      onConfirm: () => executeSendNow(task),
    })
  }

  async function executeSendNow(task) {
    // Guard JS-level: evita invocação concorrente antes do re-render
    if (isSendingRef.current) return
    isSendingRef.current = true
    setSendingId(task.id)
    try {
      // Guard DB-level (atômico): só prossegue se a task estava em 'pending'.
      // Protege contra duas abas abertas ou qualquer outra chamada concorrente.
      const claimed = await claimTaskForSending(task.id)
      if (!claimed) {
        toast.error('Este disparo já está sendo enviado ou já foi processado.')
        return
      }

      const taskGroups = await listTaskGroups(task.id)
      const pendingGroups = taskGroups.filter((tg) => tg.status === 'pending')

      if (pendingGroups.length === 0) {
        await setTaskStatus(task.id, 'sent', { sent_at: new Date().toISOString() })
        toast.info('Nenhum grupo pendente para enviar.')
        refetch()
        return
      }

      const instance = await getInstanceById(task.evolution_instance_id)
      if (!instance) {
        await setTaskStatus(task.id, 'failed', {
          error_message: 'Instância Evolution não encontrada. Configure em Configurações.',
        })
        toast.error('Instância Evolution não encontrada para este disparo.')
        refetch()
        return
      }

      let sentCount = 0
      let failedCount = 0

      for (const tg of pendingGroups) {
        const group = tg.groups
        try {
          await sendMessage(task.evolution_instance_id, group.whatsapp_id, task)
          await updateTaskGroupStatus(task.id, group.id, 'sent', {
            sent_at: new Date().toISOString(),
          })
          sentCount++
        } catch (e) {
          await updateTaskGroupStatus(task.id, group.id, 'failed', {
            error_message: e.message.slice(0, 500),
          })
          failedCount++
        }
      }

      if (failedCount === 0) {
        await setTaskStatus(task.id, 'sent', { sent_at: new Date().toISOString() })
        toast.success(`Mensagem enviada para ${sentCount} grupo(s) com sucesso.`)
      } else if (sentCount === 0) {
        await setTaskStatus(task.id, 'failed', {
          error_message: `Falha ao enviar para todos os ${failedCount} grupo(s).`,
        })
        toast.error(`Falha ao enviar para ${failedCount} grupo(s).`)
      } else {
        await setTaskStatus(task.id, 'failed', {
          error_message: `Enviado para ${sentCount} grupo(s), falhou em ${failedCount}.`,
        })
        toast.error(`Parcial: ${sentCount} enviado(s), ${failedCount} falhou(aram).`)
      }
    } catch (e) {
      toast.error('Erro inesperado: ' + e.message)
      try {
        await setTaskStatus(task.id, 'failed', { error_message: e.message.slice(0, 500) })
      } catch {}
    } finally {
      isSendingRef.current = false
      setSendingId(null)
      refetch()
    }
  }

  return (
    <>
      <PageHeader
        title="Disparos"
        subtitle="Mensagens agendadas e manuais"
        action={
          <button
            className="btn-primary"
            onClick={() => {
              setEditing(null)
              setFormOpen(true)
            }}
          >
            <Plus className="w-4 h-4" />
            Novo disparo
          </button>
        }
      />

      {/* Filtros */}
      {!loading && !error && tasks?.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <FilterSelect
            value={statusFilter}
            onChange={setStatusFilter}
            options={[{ value: 'all', label: 'Todos os status' }].concat(
              TASK_STATUS_LIST.map((s) => ({ value: s.value, label: s.label }))
            )}
          />
          <FilterSelect
            value={typeFilter}
            onChange={setTypeFilter}
            options={[{ value: 'all', label: 'Todos os tipos' }].concat(
              MESSAGE_TYPE_LIST.map((t) => ({ value: t.value, label: t.label }))
            )}
          />
          <span className="text-xs text-ink-ghost ml-auto">
            {filtered.length} de {tasks.length}
          </span>
        </div>
      )}

      {loading ? (
        <LoadingState label="Carregando disparos…" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !tasks?.length ? (
        <EmptyState
          icon={Send}
          title="Nenhum disparo criado"
          message="Crie seu primeiro disparo para um ou mais grupos de WhatsApp."
          action={
            <button className="btn-primary" onClick={() => setFormOpen(true)}>
              <Plus className="w-4 h-4" />
              Criar disparo
            </button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState title="Nenhum disparo com esses filtros" message="Ajuste os filtros acima." />
      ) : (
        <div className="space-y-2 animate-fade-in">
          {filtered.map((t) => {
            const isOpen = expanded === t.id
            const isSendingThis = sendingId === t.id
            return (
              <div key={t.id} className="card overflow-hidden">
                {/* Linha principal */}
                <div className="flex items-center gap-3 p-3.5">
                  <button
                    className="shrink-0 text-ink-faint hover:text-ink transition"
                    onClick={() => setExpanded(isOpen ? null : t.id)}
                    title="Ver status por grupo"
                  >
                    <ChevronDown
                      className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <MessageTypeBadge type={t.message_type} />
                      <StatusBadge status={t.status} />
                      {t.send_mode === 'manual' && (
                        <span className="chip text-[10px] px-1.5 py-0 bg-surface-raised text-ink-faint border border-line">
                          Manual
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-ink mt-1.5 truncate">
                      {t.message_type === 'poll'
                        ? t.poll_question
                        : t.content || (
                            <span className="text-ink-ghost italic">
                              {t.media_filename || t.media_url || 'sem texto'}
                            </span>
                          )}
                    </p>
                    <div className="flex items-center gap-3 mt-1 text-xs text-ink-faint">
                      {t.send_mode === 'manual' ? (
                        <span className="text-ink-ghost italic">Envio manual</span>
                      ) : (
                        <span>{fmtDateTime(t.scheduled_at)}</span>
                      )}
                      <span className="text-ink-ghost">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        {t.total_groups || 0}
                      </span>
                      {t.groups_sent > 0 && (
                        <span className="inline-flex items-center gap-1 text-status-sent">
                          <CheckCircle2 className="w-3 h-3" />
                          {t.groups_sent}
                        </span>
                      )}
                      {t.groups_failed > 0 && (
                        <span className="inline-flex items-center gap-1 text-status-failed">
                          <XCircle className="w-3 h-3" />
                          {t.groups_failed}
                        </span>
                      )}
                      {t.groups_pending > 0 && (
                        <span className="inline-flex items-center gap-1 text-status-pending">
                          <Clock className="w-3 h-3" />
                          {t.groups_pending}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Ações */}
                  <div className="flex items-center gap-0.5 shrink-0">
                    {can.sendNow(t.status) && (
                      <IconBtn
                        title="Enviar agora"
                        onClick={() => !isSendingThis && handleSendNow(t)}
                        disabled={sendingId !== null}
                      >
                        {isSendingThis ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <PlayCircle className="w-3.5 h-3.5 text-accent" />
                        )}
                      </IconBtn>
                    )}
                    {can.edit(t.status) && (
                      <IconBtn title="Editar" onClick={() => openEdit(t)} disabled={sendingId !== null}>
                        <Pencil className="w-3.5 h-3.5" />
                      </IconBtn>
                    )}
                    {can.retry(t.status) && (
                      <IconBtn title="Reenviar" onClick={() => handleRetry(t)} disabled={sendingId !== null}>
                        <RotateCw className="w-3.5 h-3.5" />
                      </IconBtn>
                    )}
                    {can.cancel(t.status) && (
                      <IconBtn title="Cancelar" onClick={() => handleCancel(t)} disabled={sendingId !== null}>
                        <Ban className="w-3.5 h-3.5" />
                      </IconBtn>
                    )}
                    <IconBtn
                      title="Excluir"
                      danger
                      onClick={() => handleDelete(t)}
                      disabled={sendingId !== null}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </IconBtn>
                  </div>
                </div>

                {/* Detalhe expandido */}
                {isOpen && (
                  <div className="px-3.5 pb-3.5 pt-1 border-t border-line-soft bg-surface-raised/30 animate-fade-in">
                    {t.error_message && (
                      <p className="text-xs text-status-failed mb-2 mt-2">⚠ {t.error_message}</p>
                    )}
                    <p className="text-[11px] uppercase tracking-wider text-ink-ghost my-2">
                      Status por grupo
                    </p>
                    <TaskGroupsDetail taskId={t.id} />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      <TaskForm
        open={formOpen}
        task={editing}
        onClose={() => setFormOpen(false)}
        onSaved={refetch}
      />
      <ConfirmDialog open={Boolean(confirm)} onClose={() => setConfirm(null)} {...(confirm || {})} />
    </>
  )
}

function FilterSelect({ value, onChange, options }) {
  return (
    <select
      className="text-sm !py-1.5 cursor-pointer w-full sm:w-auto"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

function IconBtn({ children, title, onClick, danger, disabled }) {
  return (
    <button
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={`p-2 rounded-lg transition text-ink-faint hover:bg-surface-hover disabled:opacity-40 disabled:cursor-not-allowed ${
        danger ? 'hover:text-status-failed' : 'hover:text-ink'
      }`}
    >
      {children}
    </button>
  )
}
