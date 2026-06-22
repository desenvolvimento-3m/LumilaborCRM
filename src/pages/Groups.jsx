import { useState } from 'react'
import { Plus, Users, Pencil, History, Trash2, Power, Search, Download } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { LoadingState, EmptyState, ErrorState } from '../components/States'
import ConfirmDialog from '../components/ConfirmDialog'
import { useToast } from '../components/Toast'
import { useAsync } from '../hooks/useAsync'
import {
  listGroups,
  setGroupActive,
  deleteGroup,
  countPendingTasksForGroup,
} from '../lib/queries'
import GroupForm from './GroupForm'
import GroupHistory from './GroupHistory'
import EvolutionImportModal from './EvolutionImportModal'

export default function Groups() {
  const toast = useToast()
  const { data: groups, loading, error, refetch } = useAsync(() => listGroups(), [])
  const [search, setSearch] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [historyGroup, setHistoryGroup] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [importOpen, setImportOpen] = useState(false)

  const filtered = (groups || []).filter(
    (g) =>
      g.name.toLowerCase().includes(search.toLowerCase()) ||
      g.whatsapp_id.toLowerCase().includes(search.toLowerCase())
  )

  async function handleToggle(group) {
    try {
      if (group.active) {
        const pending = await countPendingTasksForGroup(group.id)
        if (pending > 0) {
          setConfirm({
            title: 'Desativar grupo',
            message: `Este grupo tem ${pending} disparo(s) pendente(s) vinculado(s). Desativá-lo não cancela essas tasks, mas o grupo não receberá novos disparos. Continuar?`,
            confirmLabel: 'Desativar',
            danger: false,
            onConfirm: async () => {
              await setGroupActive(group.id, false)
              toast.success(`"${group.name}" desativado.`)
              refetch()
            },
          })
          return
        }
      }
      await setGroupActive(group.id, !group.active)
      toast.success(`"${group.name}" ${group.active ? 'desativado' : 'ativado'}.`)
      refetch()
    } catch (e) {
      toast.error(e.message)
    }
  }

  function handleDelete(group) {
    setConfirm({
      title: 'Excluir grupo',
      message: `Tem certeza que deseja excluir "${group.name}"? Esta ação remove o grupo e seus vínculos com disparos. Não pode ser desfeita.`,
      confirmLabel: 'Excluir',
      danger: true,
      onConfirm: async () => {
        try {
          await deleteGroup(group.id)
          toast.success('Grupo excluído.')
          refetch()
        } catch (e) {
          toast.error(e.message)
        }
      },
    })
  }

  return (
    <>
      <PageHeader
        title="Grupos"
        subtitle="Grupos de WhatsApp que recebem os disparos"
        action={
          <div className="flex items-center gap-2">
            <button
              className="btn-secondary"
              onClick={() => setImportOpen(true)}
            >
              <Download className="w-4 h-4" />
              Importar da Evolution
            </button>
            <button
              className="btn-primary"
              onClick={() => {
                setEditing(null)
                setFormOpen(true)
              }}
            >
              <Plus className="w-4 h-4" />
              Novo grupo
            </button>
          </div>
        }
      />

      {!loading && !error && groups?.length > 0 && (
        <div className="relative mb-4 w-full max-w-sm">
          <Search className="w-4 h-4 text-ink-ghost absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            className="w-full !pl-9"
            placeholder="Buscar por nome ou JID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      )}

      {loading ? (
        <LoadingState label="Carregando grupos…" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !groups?.length ? (
        <EmptyState
          icon={Users}
          title="Nenhum grupo cadastrado"
          message="Cadastre seu primeiro grupo de WhatsApp para começar a agendar disparos."
          action={
            <button className="btn-primary" onClick={() => setFormOpen(true)}>
              <Plus className="w-4 h-4" />
              Cadastrar grupo
            </button>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 animate-fade-in">
          {filtered.map((g) => (
            <div key={g.id} className="card p-4 flex flex-col gap-3 hover:border-line transition">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium text-ink truncate">{g.name}</h3>
                    <span
                      className={`chip px-1.5 py-0 text-[10px] ${
                        g.active
                          ? 'bg-accent-soft text-accent'
                          : 'bg-surface-raised text-ink-faint border border-line'
                      }`}
                    >
                      {g.active ? 'Ativo' : 'Inativo'}
                    </span>
                  </div>
                  <p className="text-xs text-ink-ghost font-mono truncate mt-1">{g.whatsapp_id}</p>
                  {g.description && (
                    <p className="text-xs text-ink-faint mt-1.5 line-clamp-2">{g.description}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 pt-1 border-t border-line-soft">
                <button
                  className="btn-ghost !px-2 !py-1.5 text-xs"
                  onClick={() => setHistoryGroup(g)}
                  title="Histórico"
                >
                  <History className="w-3.5 h-3.5" />
                  Histórico
                </button>
                <button
                  className="btn-ghost !px-2 !py-1.5 text-xs"
                  onClick={() => {
                    setEditing(g)
                    setFormOpen(true)
                  }}
                  title="Editar"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Editar
                </button>
                <button
                  className="btn-ghost !px-2 !py-1.5 text-xs"
                  onClick={() => handleToggle(g)}
                  title={g.active ? 'Desativar' : 'Ativar'}
                >
                  <Power className="w-3.5 h-3.5" />
                  {g.active ? 'Desativar' : 'Ativar'}
                </button>
                <button
                  className="btn-ghost !px-2 !py-1.5 text-xs ml-auto text-ink-faint hover:!text-status-failed"
                  onClick={() => handleDelete(g)}
                  title="Excluir"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <GroupForm
        open={formOpen}
        group={editing}
        onClose={() => setFormOpen(false)}
        onSaved={refetch}
      />
      <GroupHistory
        open={Boolean(historyGroup)}
        group={historyGroup}
        onClose={() => setHistoryGroup(null)}
      />
      <EvolutionImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        existingGroups={groups || []}
        onImported={refetch}
      />
      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        {...(confirm || {})}
      />
    </>
  )
}
