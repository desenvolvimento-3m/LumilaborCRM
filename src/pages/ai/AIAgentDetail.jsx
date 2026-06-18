import { useState, useCallback, useRef, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { Bot, ArrowLeft, Copy, Check, Pencil, MessageSquare, Clock, User, Link as LinkIcon, X } from 'lucide-react'
import { useAsync } from '../../hooks/useAsync'
import { LoadingState, ErrorState } from '../../components/States'
import { useToast } from '../../components/Toast'
import {
  listAgents, listConversations, listFollowups,
  cancelFollowup, updateFollowup, getWebhookUrl, listMessages,
} from '../../lib/aiAgents'
import AIAgentForm from './AIAgentForm'
import Modal from '../../components/Modal'

const STATUS_CONV = {
  active: { label: 'Ativo', cls: 'text-accent bg-accent-soft' },
  closed: { label: 'Encerrado', cls: 'text-ink-ghost bg-surface-raised' },
  escalated: { label: 'Escalado', cls: 'text-yellow-400 bg-yellow-400/10' },
}

const STATUS_FU = {
  pending: { label: 'Pendente', cls: 'text-accent bg-accent-soft' },
  sent: { label: 'Enviado', cls: 'text-ink-ghost bg-surface-raised' },
  cancelled: { label: 'Cancelado', cls: 'text-ink-ghost bg-surface-raised line-through' },
  failed: { label: 'Falhou', cls: 'text-status-failed bg-status-failed/10' },
}

function TabBar({ tabs, active, onChange }) {
  return (
    <div className="flex gap-1 border-b border-line mb-6">
      {tabs.map(t => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition -mb-px ${
            active === t.id
              ? 'border-accent text-accent'
              : 'border-transparent text-ink-muted hover:text-ink'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {}
  }
  return (
    <button className="btn-ghost !px-2 !py-1.5" onClick={handleCopy} title="Copiar">
      {copied ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  )
}

function ConfigTab({ agent, onEdit }) {
  const webhookUrl = getWebhookUrl(agent)

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${agent.active ? 'bg-accent-soft' : 'bg-surface-raised'}`}>
            <Bot className={`w-5 h-5 ${agent.active ? 'text-accent' : 'text-ink-ghost'}`} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-ink">{agent.name}</h2>
            {agent.client_name && <p className="text-sm text-ink-faint">{agent.client_name}</p>}
          </div>
        </div>
        <button className="btn-secondary" onClick={onEdit}>
          <Pencil className="w-3.5 h-3.5" /> Editar
        </button>
      </div>

      {agent.description && (
        <p className="text-sm text-ink-muted">{agent.description}</p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-surface-raised rounded-lg border border-line p-3">
          <p className="text-[11px] text-ink-ghost uppercase tracking-wide mb-1">Status</p>
          <span className={`chip text-xs ${agent.active ? 'text-accent bg-accent-soft' : 'text-ink-ghost bg-surface'}`}>
            {agent.active ? 'Ativo' : 'Inativo'}
          </span>
        </div>
        <div className="bg-surface-raised rounded-lg border border-line p-3">
          <p className="text-[11px] text-ink-ghost uppercase tracking-wide mb-1">Modelo</p>
          <p className="text-sm text-ink font-mono">{agent.model}</p>
        </div>
        <div className="bg-surface-raised rounded-lg border border-line p-3">
          <p className="text-[11px] text-ink-ghost uppercase tracking-wide mb-1">Instância</p>
          <p className="text-sm text-ink truncate">
            {agent.evolution_instances?.name || agent.evolution_instances?.instance || <span className="text-ink-ghost">—</span>}
          </p>
        </div>
      </div>

      {webhookUrl && (
        <div className="bg-accent-soft border border-accent/20 rounded-lg p-3">
          <div className="flex items-center gap-2 mb-2">
            <LinkIcon className="w-3.5 h-3.5 text-accent" />
            <span className="text-xs font-medium text-accent">URL do Webhook n8n</span>
          </div>
          <div className="flex items-center gap-2">
            <code className="text-[11px] text-ink-muted break-all flex-1 bg-surface rounded px-2 py-1.5 border border-line font-mono">
              {webhookUrl}
            </code>
            <CopyButton text={webhookUrl} />
          </div>
          <p className="text-[11px] text-ink-ghost mt-1.5">
            Configure essa URL como webhook da instância no painel da Evolution API.
          </p>
        </div>
      )}

      {agent.system_prompt && (
        <div>
          <p className="text-xs font-medium text-ink-ghost uppercase tracking-wide mb-2">System Prompt</p>
          <pre className="text-xs text-ink-muted bg-surface-raised border border-line rounded-lg p-3 whitespace-pre-wrap font-mono overflow-auto max-h-72">
            {agent.system_prompt}
          </pre>
        </div>
      )}
    </div>
  )
}

function ConversationMessagesModal({ conv, onClose }) {
  const load = useCallback(() => listMessages(conv.id), [conv.id])
  const msgs = useAsync(load, [conv.id])
  const bottomRef = useRef(null)
  const s = STATUS_CONV[conv.status] || STATUS_CONV.active

  useEffect(() => {
    if (!msgs.loading) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [msgs.loading, msgs.data])

  function fmtTime(ts) {
    if (!ts) return ''
    return new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={conv.contact_name || conv.phone}
      subtitle={
        <span className="flex items-center gap-2">
          {conv.contact_name && <span className="font-mono text-xs">{conv.phone}</span>}
          <span className={`chip text-[11px] ${s.cls}`}>{s.label}</span>
          <span className="text-xs text-ink-ghost">{conv.messages_count} mensagens</span>
        </span>
      }
      footer={<button className="btn-secondary" onClick={onClose}>Fechar</button>}
    >
      <div className="flex flex-col gap-3 min-h-[300px] max-h-[480px] overflow-y-auto pr-1">
        {msgs.loading ? (
          <LoadingState />
        ) : msgs.error ? (
          <ErrorState error={msgs.error} onRetry={msgs.refetch} />
        ) : (msgs.data || []).length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-12 text-ink-faint">
            <MessageSquare className="w-8 h-8 mb-2 opacity-30" />
            <p className="text-sm">Nenhuma mensagem registrada.</p>
          </div>
        ) : (
          <>
            {(msgs.data || []).map(msg => {
              const isUser = msg.role === 'user'
              const isSystem = msg.role === 'system'
              if (isSystem) return (
                <div key={msg.id} className="flex justify-center">
                  <span className="text-[11px] text-ink-ghost bg-surface-raised border border-line rounded-full px-3 py-0.5">
                    {msg.content}
                  </span>
                </div>
              )
              return (
                <div key={msg.id} className={`flex gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}>
                  {!isUser && (
                    <div className="w-7 h-7 rounded-full bg-accent-soft flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="w-3.5 h-3.5 text-accent" />
                    </div>
                  )}
                  <div className={`max-w-[75%] ${isUser ? 'items-end' : 'items-start'} flex flex-col gap-0.5`}>
                    <div className={`rounded-2xl px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                      isUser
                        ? 'bg-surface-raised text-ink rounded-tr-sm'
                        : 'bg-accent text-[#0a0a0b] rounded-tl-sm'
                    }`}>
                      {msg.content}
                    </div>
                    <span className="text-[10px] text-ink-ghost px-1">{fmtTime(msg.created_at)}</span>
                  </div>
                  {isUser && (
                    <div className="w-7 h-7 rounded-full bg-surface-raised flex items-center justify-center shrink-0 mt-0.5">
                      <User className="w-3.5 h-3.5 text-ink-ghost" />
                    </div>
                  )}
                </div>
              )
            })}
            <div ref={bottomRef} />
          </>
        )}
      </div>
    </Modal>
  )
}

function ConversationsTab({ agentId }) {
  const [search, setSearch] = useState('')
  const [selectedConv, setSelectedConv] = useState(null)
  const load = useCallback(() => listConversations(agentId, { search }), [agentId, search])
  const convs = useAsync(load, [agentId, search])

  function fmt(ts) {
    if (!ts) return '—'
    return new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
  }

  return (
    <div className="space-y-4">
      <input
        className="w-full max-w-xs"
        placeholder="Buscar por telefone ou nome…"
        value={search}
        onChange={e => setSearch(e.target.value)}
      />

      {convs.loading ? <LoadingState /> : convs.error ? <ErrorState error={convs.error} onRetry={convs.refetch} /> : (
        <>
          {(convs.data || []).length === 0 ? (
            <div className="text-center py-12 text-ink-faint">
              <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">Nenhuma conversa registrada.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {(convs.data || []).map(conv => {
                const s = STATUS_CONV[conv.status] || STATUS_CONV.active
                return (
                  <button
                    key={conv.id}
                    className="card w-full text-left flex items-start gap-3 hover:bg-surface-hover cursor-pointer transition"
                    onClick={() => setSelectedConv(conv)}
                  >
                    <div className="w-8 h-8 rounded-full bg-surface-raised flex items-center justify-center shrink-0">
                      <User className="w-4 h-4 text-ink-ghost" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-ink">
                          {conv.contact_name || conv.phone}
                        </span>
                        {conv.contact_name && (
                          <span className="text-xs text-ink-ghost font-mono">{conv.phone}</span>
                        )}
                        <span className={`chip text-[11px] ${s.cls}`}>{s.label}</span>
                        {conv.person_id && (
                          <Link
                            to="/crm/people"
                            className="text-[11px] text-accent hover:underline"
                            onClick={e => e.stopPropagation()}
                          >
                            Ver no CRM
                          </Link>
                        )}
                      </div>
                      {conv.last_message_preview && (
                        <p className="text-xs text-ink-muted mt-0.5 truncate">{conv.last_message_preview}</p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[11px] text-ink-ghost">{fmt(conv.last_message_at)}</p>
                      <p className="text-[11px] text-ink-ghost">{conv.messages_count} msg</p>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </>
      )}

      {selectedConv && (
        <ConversationMessagesModal
          conv={selectedConv}
          onClose={() => setSelectedConv(null)}
        />
      )}
    </div>
  )
}

function FollowupsTab({ agentId }) {
  const toast = useToast()
  const [statusFilter, setStatusFilter] = useState('')
  const [editTarget, setEditTarget] = useState(null)
  const [editForm, setEditForm] = useState({ message: '', scheduled_at: '' })
  const [editBusy, setEditBusy] = useState(false)

  const load = useCallback(() => listFollowups(agentId, { status: statusFilter }), [agentId, statusFilter])
  const fus = useAsync(load, [agentId, statusFilter])

  async function handleCancel(id) {
    try {
      await cancelFollowup(id)
      toast.success('Follow-up cancelado.')
      fus.refetch()
    } catch (err) {
      toast.error(err.message)
    }
  }

  function openEdit(fu) {
    const local = new Date(fu.scheduled_at)
    const pad = n => String(n).padStart(2, '0')
    const localStr = `${local.getFullYear()}-${pad(local.getMonth()+1)}-${pad(local.getDate())}T${pad(local.getHours())}:${pad(local.getMinutes())}`
    setEditForm({ message: fu.message, scheduled_at: localStr })
    setEditTarget(fu)
  }

  async function handleSaveEdit() {
    setEditBusy(true)
    try {
      await updateFollowup(editTarget.id, {
        message: editForm.message,
        scheduled_at: new Date(editForm.scheduled_at).toISOString(),
      })
      toast.success('Follow-up atualizado.')
      setEditTarget(null)
      fus.refetch()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setEditBusy(false)
    }
  }

  function fmt(ts) {
    if (!ts) return '—'
    return new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  }

  const STATUS_FILTERS = [
    { value: '', label: 'Todos' },
    { value: 'pending', label: 'Pendentes' },
    { value: 'sent', label: 'Enviados' },
    { value: 'cancelled', label: 'Cancelados' },
    { value: 'failed', label: 'Falhos' },
  ]

  return (
    <div className="space-y-4">
      <div className="flex gap-2 flex-wrap">
        {STATUS_FILTERS.map(f => (
          <button
            key={f.value}
            onClick={() => setStatusFilter(f.value)}
            className={`text-xs px-3 py-1.5 rounded-full border transition ${
              statusFilter === f.value
                ? 'bg-accent text-[#0a0a0b] border-accent font-medium'
                : 'border-line text-ink-muted hover:text-ink'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {fus.loading ? <LoadingState /> : fus.error ? <ErrorState error={fus.error} onRetry={fus.refetch} /> : (
        <>
          {(fus.data || []).length === 0 ? (
            <div className="text-center py-12 text-ink-faint">
              <Clock className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">Nenhum follow-up encontrado.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {(fus.data || []).map(fu => {
                const s = STATUS_FU[fu.status] || STATUS_FU.pending
                const isPending = fu.status === 'pending'
                return (
                  <div key={fu.id} className="card flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="text-sm font-medium text-ink">
                          {fu.contact_name || fu.phone}
                        </span>
                        {fu.contact_name && (
                          <span className="text-xs text-ink-ghost font-mono">{fu.phone}</span>
                        )}
                        <span className={`chip text-[11px] ${s.cls}`}>{s.label}</span>
                      </div>
                      <p className="text-sm text-ink-muted line-clamp-2">{fu.message}</p>
                      <div className="mt-1.5 flex items-center gap-3 text-[11px] text-ink-ghost">
                        <span>Agendado: {fmt(fu.scheduled_at)}</span>
                        {fu.sent_at && <span>Enviado: {fmt(fu.sent_at)}</span>}
                      </div>
                      {fu.error_message && (
                        <p className="text-xs text-status-failed mt-1">{fu.error_message}</p>
                      )}
                    </div>
                    {isPending && (
                      <div className="flex gap-1 shrink-0">
                        <button
                          className="btn-ghost !px-2 !py-1.5 text-xs"
                          onClick={() => openEdit(fu)}
                          title="Editar"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          className="btn-ghost !px-2 !py-1.5 text-xs hover:text-status-failed"
                          onClick={() => handleCancel(fu.id)}
                          title="Cancelar"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      {/* Edit followup modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={editBusy ? undefined : () => setEditTarget(null)}
        size="sm"
        title="Editar follow-up"
        footer={
          <>
            <button className="btn-secondary" onClick={() => setEditTarget(null)} disabled={editBusy}>Cancelar</button>
            <button className="btn-primary" onClick={handleSaveEdit} disabled={editBusy}>
              {editBusy ? 'Salvando…' : 'Salvar'}
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <label className="label">Mensagem</label>
            <textarea
              className="w-full resize-y"
              rows={4}
              value={editForm.message}
              onChange={e => setEditForm(p => ({ ...p, message: e.target.value }))}
            />
          </div>
          <div>
            <label className="label">Data e hora</label>
            <input
              type="datetime-local"
              className="w-full"
              value={editForm.scheduled_at}
              onChange={e => setEditForm(p => ({ ...p, scheduled_at: e.target.value }))}
            />
          </div>
        </div>
      </Modal>
    </div>
  )
}

const TABS = [
  { id: 'config', label: 'Configuração' },
  { id: 'conversations', label: 'Conversas' },
  { id: 'followups', label: 'Follow-ups' },
]

export default function AIAgentDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [tab, setTab] = useState('config')
  const [formOpen, setFormOpen] = useState(false)

  const agentsAsync = useAsync(() => listAgents(), [])
  const agent = (agentsAsync.data || []).find(a => a.id === id)

  if (agentsAsync.loading) return <LoadingState />
  if (agentsAsync.error) return <ErrorState error={agentsAsync.error} onRetry={agentsAsync.refetch} />
  if (!agent) return (
    <div className="text-center py-20">
      <p className="text-ink-muted mb-4">Agente não encontrado.</p>
      <button className="btn-secondary" onClick={() => navigate('/ai-agents')}>
        <ArrowLeft className="w-4 h-4" /> Voltar
      </button>
    </div>
  )

  return (
    <>
      <div className="flex items-center gap-3 mb-6">
        <button
          className="btn-ghost !px-2 !py-2"
          onClick={() => navigate('/ai-agents')}
          title="Voltar"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex items-center gap-2 min-w-0">
          <Bot className="w-5 h-5 text-accent shrink-0" />
          <h1 className="text-base font-semibold text-ink truncate">{agent.name}</h1>
          {agent.client_name && (
            <span className="text-sm text-ink-faint truncate hidden sm:block">— {agent.client_name}</span>
          )}
        </div>
      </div>

      <TabBar tabs={TABS} active={tab} onChange={setTab} />

      {tab === 'config' && (
        <ConfigTab agent={agent} onEdit={() => setFormOpen(true)} />
      )}
      {tab === 'conversations' && <ConversationsTab agentId={id} />}
      {tab === 'followups' && <FollowupsTab agentId={id} />}

      <AIAgentForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        agent={agent}
        onSaved={() => agentsAsync.refetch()}
      />
    </>
  )
}
