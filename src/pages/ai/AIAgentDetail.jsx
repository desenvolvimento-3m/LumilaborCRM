import { useState, useCallback, useRef, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { Bot, ArrowLeft, Copy, Check, Pencil, MessageSquare, Clock, User, Link as LinkIcon, X, Plus, Users } from 'lucide-react'
import { useAsync } from '../../hooks/useAsync'
import { LoadingState, ErrorState } from '../../components/States'
import { useToast } from '../../components/Toast'
import {
  listAgents, listConversations, listFollowups,
  cancelFollowup, updateFollowup, createFollowup, getWebhookUrl, listMessages,
  getConvAiStatus, setConvAiStatus,
} from '../../lib/aiAgents'
import AIAgentForm from './AIAgentForm'
import Modal from '../../components/Modal'
import { listFunnels, listStages, loadKanban, listPeople } from '../../lib/crm'

const STATUS_CONV = {
  active:    { label: 'Ativo',      cls: 'text-accent bg-accent-soft' },
  closed:    { label: 'Encerrado',  cls: 'text-ink-ghost bg-surface-raised' },
  escalated: { label: 'Escalado',   cls: 'text-yellow-400 bg-yellow-400/10' },
}

const STATUS_FU = {
  pending:   { label: 'Pendente',   cls: 'text-accent bg-accent-soft' },
  sent:      { label: 'Enviado',    cls: 'text-ink-ghost bg-surface-raised' },
  cancelled: { label: 'Cancelado',  cls: 'text-ink-ghost bg-surface-raised line-through' },
  failed:    { label: 'Falhou',     cls: 'text-status-failed bg-status-failed/10' },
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

/* ── AI on/off toggle per conversation ────────────────────────── */

function AiToggle({ agentId, phone }) {
  const toast = useToast()
  const [isOn, setIsOn] = useState(null) // null = loading
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let stale = false
    getConvAiStatus(agentId, phone)
      .then(v => { if (!stale) setIsOn(v) })
      .catch(() => { if (!stale) setIsOn(null) })
    return () => { stale = true }
  }, [agentId, phone])

  async function toggle() {
    if (busy || isOn === null) return
    const next = !isOn
    setIsOn(next) // optimistic
    setBusy(true)
    try {
      await setConvAiStatus(agentId, phone, next)
      toast.success(next ? 'IA reativada para este contato.' : 'Atendimento humano ativado.')
    } catch (err) {
      setIsOn(!next) // rollback
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  // Still loading or row doesn't exist
  if (isOn === null) return null

  return (
    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        role="switch"
        aria-checked={isOn}
        onClick={toggle}
        disabled={busy}
        title={isOn ? 'IA ativa — clique para desligar' : 'Atendimento humano — clique para religar IA'}
        className={`relative inline-flex h-5 w-9 items-center rounded-full transition ${
          busy ? 'opacity-50 cursor-wait' : 'cursor-pointer'
        } ${isOn ? 'bg-accent' : 'bg-amber-500'}`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition ${
            isOn ? 'translate-x-4' : 'translate-x-0.5'
          }`}
        />
      </button>
      <span className={`text-[11px] font-medium whitespace-nowrap ${isOn ? 'text-accent' : 'text-amber-400'}`}>
        {isOn ? 'IA Ativa' : 'Humano'}
      </span>
    </div>
  )
}

/* ── Chat messages panel (inline, no modal) ──────────────────── */

function MessagesPanel({ conv, agentId, onBack }) {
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
    return new Date(ts).toLocaleString('pt-BR', {
      day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
    })
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-line bg-surface-raised shrink-0">
        <button
          className="btn-ghost !px-2 !py-1.5 md:hidden"
          onClick={onBack}
          title="Voltar"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="w-9 h-9 rounded-full bg-surface flex items-center justify-center shrink-0 border border-line">
          <User className="w-4 h-4 text-ink-ghost" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-ink truncate">
              {conv.contact_name || conv.crm_name || conv.phone}
            </span>
            {conv.crm_name && !conv.contact_name && (
              <span className="chip text-[10px] text-accent bg-accent-soft shrink-0">CRM</span>
            )}
            <span className={`chip text-[11px] shrink-0 ${s.cls}`}>{s.label}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <p className="text-xs text-ink-ghost font-mono">{conv.phone}</p>
            {conv.crm_name && conv.contact_name && conv.crm_name !== conv.contact_name && (
              <span className="text-xs text-ink-ghost">· {conv.crm_name}</span>
            )}
          </div>
        </div>
        <span className="text-[11px] text-ink-ghost shrink-0 hidden sm:block">
          {conv.messages_count} msg
        </span>
        {conv.person_id && (
          <Link
            to="/crm/people"
            className="text-[11px] text-accent hover:underline shrink-0"
          >
            Ver no CRM
          </Link>
        )}
        {agentId && <AiToggle agentId={agentId} phone={conv.phone} />}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
        {msgs.loading ? (
          <div className="flex-1 flex items-center justify-center">
            <LoadingState />
          </div>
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
                  <div className={`max-w-[75%] flex flex-col gap-0.5 ${isUser ? 'items-end' : 'items-start'}`}>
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
    </div>
  )
}

/* ── Conversations tab — split layout ────────────────────────── */

function ConversationsTab({ agentId }) {
  const [search, setSearch] = useState('')
  const [selectedConv, setSelectedConv] = useState(null)

  const load = useCallback(
    () => listConversations(agentId, { search }),
    [agentId, search],
  )
  const convs = useAsync(load, [agentId, search])

  function fmt(ts) {
    if (!ts) return '—'
    return new Date(ts).toLocaleString('pt-BR', {
      day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
    })
  }

  // On mobile: show list OR messages. On desktop: always side-by-side.
  const showListMobile = !selectedConv
  const showMsgsMobile = !!selectedConv

  return (
    <div
      className="flex gap-3 min-h-[400px] h-[calc(100dvh-16rem)] sm:h-[calc(100dvh-14rem)] max-h-[820px]"
    >
      {/* ── Left: conversation list ──────────────────────── */}
      <div className={`
        flex flex-col gap-3
        w-full md:w-72 lg:w-80 shrink-0
        ${showListMobile ? 'flex' : 'hidden'} md:flex
      `}>
        <input
          className="w-full"
          placeholder="Buscar por telefone ou nome…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />

        <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
          {convs.loading ? (
            <LoadingState />
          ) : convs.error ? (
            <ErrorState error={convs.error} onRetry={convs.refetch} />
          ) : (convs.data || []).length === 0 ? (
            <div className="text-center py-12 text-ink-faint">
              <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">Nenhuma conversa registrada.</p>
            </div>
          ) : (
            (convs.data || []).map(conv => {
              const s = STATUS_CONV[conv.status] || STATUS_CONV.active
              const isSelected = selectedConv?.id === conv.id
              return (
                <button
                  key={conv.id}
                  onClick={() => setSelectedConv(conv)}
                  className={`w-full text-left flex items-start gap-3 p-3 rounded-xl border transition ${
                    isSelected
                      ? 'bg-accent-soft border-accent/30'
                      : 'bg-surface-raised border-line hover:bg-surface-hover'
                  }`}
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                    isSelected ? 'bg-accent/20' : 'bg-surface border border-line'
                  }`}>
                    <User className={`w-4 h-4 ${isSelected ? 'text-accent' : 'text-ink-ghost'}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-1 mb-0.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-sm font-medium text-ink truncate leading-tight">
                          {conv.contact_name || conv.crm_name || conv.phone}
                        </span>
                        {conv.crm_name && !conv.contact_name && (
                          <span className="chip text-[10px] text-accent bg-accent-soft shrink-0">CRM</span>
                        )}
                      </div>
                      <span className="text-[10px] text-ink-ghost shrink-0 mt-0.5">
                        {fmt(conv.last_message_at)}
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-ghost font-mono mb-0.5">
                      {conv.phone}
                      {conv.crm_name && conv.contact_name && conv.crm_name !== conv.contact_name && (
                        <span className="not-italic font-sans text-ink-ghost ml-1.5">· {conv.crm_name}</span>
                      )}
                    </p>
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs text-ink-muted truncate flex-1">
                        {conv.last_message_preview || <span className="text-ink-ghost">Sem mensagens</span>}
                      </p>
                      <span className={`chip text-[10px] shrink-0 ${s.cls}`}>{s.label}</span>
                    </div>
                  </div>
                </button>
              )
            })
          )}
        </div>
      </div>

      {/* ── Right: messages panel ────────────────────────── */}
      <div className={`
        flex-1 min-w-0 rounded-xl border border-line overflow-hidden bg-surface
        ${showMsgsMobile ? 'flex flex-col' : 'hidden'} md:flex md:flex-col
      `}>
        {selectedConv ? (
          <MessagesPanel
            key={selectedConv.id}
            conv={selectedConv}
            agentId={agentId}
            onBack={() => setSelectedConv(null)}
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 text-ink-ghost">
            <MessageSquare className="w-10 h-10 opacity-20" />
            <p className="text-sm text-ink-faint">Selecione uma conversa</p>
          </div>
        )}
      </div>
    </div>
  )
}

/* ── Follow-ups tab ──────────────────────────────────────────── */

const EMPTY_CREATE = { phone: '', contact_name: '', message: '', scheduled_at: '' }

function FollowupsTab({ agentId }) {
  const toast = useToast()
  const [statusFilter, setStatusFilter] = useState('')

  // edit state
  const [editTarget, setEditTarget] = useState(null)
  const [editForm, setEditForm] = useState({ message: '', scheduled_at: '' })
  const [editBusy, setEditBusy] = useState(false)

  // create state
  const [createOpen, setCreateOpen] = useState(false)
  const [createMode, setCreateMode] = useState('manual') // 'manual' | 'people' | 'crm'
  const [createForm, setCreateForm] = useState(EMPTY_CREATE)
  const [createBusy, setCreateBusy] = useState(false)

  // people selector state
  const [people, setPeople] = useState([])
  const [peopleSearch, setPeopleSearch] = useState('')
  const [peopleSelected, setPeopleSelected] = useState(new Set())
  const [peopleLoading, setPeopleLoading] = useState(false)

  // crm funnel/stage selector state
  const [funnels, setFunnels] = useState([])
  const [stages, setStages] = useState([])
  const [crmLeads, setCrmLeads] = useState([])
  const [crmFunnelId, setCrmFunnelId] = useState('')
  const [crmStageId, setCrmStageId] = useState('')
  const [crmSelected, setCrmSelected] = useState(new Set())
  const [crmLoading, setCrmLoading] = useState(false)

  const load = useCallback(
    () => listFollowups(agentId, { status: statusFilter }),
    [agentId, statusFilter],
  )
  const fus = useAsync(load, [agentId, statusFilter])

  // load people when switching to people mode
  useEffect(() => {
    if (createMode !== 'people' || !createOpen) return
    setPeopleSearch('')
    setPeopleSelected(new Set())
    setPeopleLoading(true)
    listPeople('').then(setPeople).catch(() => {}).finally(() => setPeopleLoading(false))
  }, [createMode, createOpen])

  // re-search people when search term changes
  useEffect(() => {
    if (createMode !== 'people') return
    setPeopleLoading(true)
    listPeople(peopleSearch).then(setPeople).catch(() => {}).finally(() => setPeopleLoading(false))
  }, [peopleSearch, createMode])

  // load funnels when switching to CRM mode
  useEffect(() => {
    if (createMode !== 'crm' || !createOpen) return
    listFunnels().then(setFunnels).catch(() => {})
    setCrmFunnelId('')
    setCrmStageId('')
    setStages([])
    setCrmLeads([])
    setCrmSelected(new Set())
  }, [createMode, createOpen])

  // load stages when funnel changes
  useEffect(() => {
    if (!crmFunnelId) { setStages([]); setCrmStageId(''); setCrmLeads([]); setCrmSelected(new Set()); return }
    listStages(crmFunnelId).then(setStages).catch(() => {})
    setCrmStageId('')
    setCrmLeads([])
    setCrmSelected(new Set())
  }, [crmFunnelId])

  // load leads when stage changes
  useEffect(() => {
    if (!crmFunnelId || !crmStageId) { setCrmLeads([]); setCrmSelected(new Set()); return }
    setCrmLoading(true)
    loadKanban(crmFunnelId)
      .then(all => {
        const inStage = all.filter(l => l.stage_id === crmStageId)
        setCrmLeads(inStage)
        setCrmSelected(new Set())
      })
      .catch(() => {})
      .finally(() => setCrmLoading(false))
  }, [crmFunnelId, crmStageId])

  function closeCreate() {
    setCreateOpen(false)
    setCreateForm(EMPTY_CREATE)
    setCreateMode('manual')
    setPeople([])
    setPeopleSearch('')
    setPeopleSelected(new Set())
    setCrmFunnelId('')
    setCrmStageId('')
    setStages([])
    setCrmLeads([])
    setCrmSelected(new Set())
  }

  function togglePerson(id) {
    setPeopleSelected(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  function toggleAllPeople() {
    const eligible = people.filter(p => p.whatsapp)
    if (peopleSelected.size === eligible.length) {
      setPeopleSelected(new Set())
    } else {
      setPeopleSelected(new Set(eligible.map(p => p.id)))
    }
  }

  function toggleLead(id) {
    setCrmSelected(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  function toggleAllLeads() {
    const eligible = crmLeads.filter(l => l.whatsapp)
    if (crmSelected.size === eligible.length) {
      setCrmSelected(new Set())
    } else {
      setCrmSelected(new Set(eligible.map(l => l.id)))
    }
  }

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

  async function handleCreate() {
    if (!createForm.message.trim()) return toast.error('Mensagem é obrigatória.')
    if (!createForm.scheduled_at) return toast.error('Data e hora são obrigatórias.')
    const iso = new Date(createForm.scheduled_at).toISOString()

    if (createMode === 'manual') {
      if (!createForm.phone.trim()) return toast.error('Telefone é obrigatório.')
      setCreateBusy(true)
      try {
        await createFollowup(agentId, {
          phone: createForm.phone,
          contact_name: createForm.contact_name,
          message: createForm.message,
          scheduled_at: iso,
        })
        toast.success('Follow-up agendado.')
        closeCreate()
        fus.refetch()
      } catch (err) {
        toast.error(err.message)
      } finally {
        setCreateBusy(false)
      }
      return
    }

    // people or crm mode: batch create
    const batch = createMode === 'people'
      ? people.filter(p => peopleSelected.has(p.id)).map(p => ({ phone: p.whatsapp, contact_name: p.full_name || null }))
      : crmLeads.filter(l => crmSelected.has(l.id)).map(l => ({ phone: l.whatsapp, contact_name: l.full_name || null }))

    if (batch.length === 0) return toast.error('Selecione pelo menos 1 contato.')
    setCreateBusy(true)
    let ok = 0, fail = 0
    for (const item of batch) {
      try {
        await createFollowup(agentId, { ...item, message: createForm.message, scheduled_at: iso })
        ok++
      } catch {
        fail++
      }
    }
    setCreateBusy(false)
    if (ok > 0) toast.success(`${ok} follow-up${ok > 1 ? 's' : ''} agendado${ok > 1 ? 's' : ''}.`)
    if (fail > 0) toast.error(`${fail} falhou ao agendar.`)
    closeCreate()
    fus.refetch()
  }

  function fmt(ts) {
    if (!ts) return '—'
    return new Date(ts).toLocaleString('pt-BR', {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
    })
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
      <div className="flex items-center justify-between gap-3 flex-wrap">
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
        <button
          className="btn-primary text-xs shrink-0"
          onClick={() => setCreateOpen(true)}
        >
          <Plus className="w-3.5 h-3.5" /> Agendar follow-up
        </button>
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

      {/* Modal: criar follow-up manual / CRM */}
      <Modal
        open={createOpen}
        onClose={createBusy ? undefined : closeCreate}
        size="md"
        title="Agendar follow-up"
        footer={
          <>
            <button className="btn-secondary" onClick={closeCreate} disabled={createBusy}>
              Cancelar
            </button>
            <button className="btn-primary" onClick={handleCreate} disabled={createBusy}>
              {createBusy
                ? 'Agendando…'
                : createMode === 'people' && peopleSelected.size > 1
                  ? `Agendar ${peopleSelected.size} follow-ups`
                  : createMode === 'crm' && crmSelected.size > 1
                    ? `Agendar ${crmSelected.size} follow-ups`
                    : 'Agendar'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {/* mode toggle */}
          <div className="flex rounded-lg border border-line overflow-hidden text-sm">
            {[
              { id: 'manual',  icon: <User className="w-3.5 h-3.5" />,  label: 'Manual' },
              { id: 'people',  icon: <Users className="w-3.5 h-3.5" />, label: 'Contatos' },
              { id: 'crm',     icon: <Clock className="w-3.5 h-3.5" />, label: 'Etapa do Funil' },
            ].map((m, i) => (
              <button
                key={m.id}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 transition text-xs ${
                  i > 0 ? 'border-l border-line' : ''
                } ${createMode === m.id ? 'bg-accent text-[#0a0a0b] font-medium' : 'text-ink-muted hover:text-ink'}`}
                onClick={() => setCreateMode(m.id)}
              >
                {m.icon} {m.label}
              </button>
            ))}
          </div>

          {createMode === 'manual' ? (
            <>
              <div>
                <label className="label">Telefone <span className="text-status-failed">*</span></label>
                <input
                  className="w-full"
                  placeholder="5511999999999"
                  value={createForm.phone}
                  onChange={e => setCreateForm(p => ({ ...p, phone: e.target.value }))}
                />
                <p className="text-[11px] text-ink-ghost mt-1">Apenas dígitos, com código do país (ex: 5511…)</p>
              </div>
              <div>
                <label className="label">Nome do contato</label>
                <input
                  className="w-full"
                  placeholder="João Silva (opcional)"
                  value={createForm.contact_name}
                  onChange={e => setCreateForm(p => ({ ...p, contact_name: e.target.value }))}
                />
              </div>
            </>
          ) : createMode === 'people' ? (
            <>
              {/* people search + checklist */}
              <div>
                <input
                  className="w-full"
                  placeholder="Buscar por nome, WhatsApp ou e-mail…"
                  value={peopleSearch}
                  onChange={e => setPeopleSearch(e.target.value)}
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="label mb-0">Contatos <span className="text-status-failed">*</span></label>
                  {people.filter(p => p.whatsapp).length > 0 && (
                    <button className="text-[11px] text-accent hover:underline" onClick={toggleAllPeople}>
                      {peopleSelected.size === people.filter(p => p.whatsapp).length ? 'Desmarcar todos' : 'Selecionar todos'}
                    </button>
                  )}
                </div>
                {peopleLoading ? (
                  <p className="text-sm text-ink-ghost py-3 text-center">Carregando…</p>
                ) : people.length === 0 ? (
                  <p className="text-sm text-ink-ghost py-3 text-center">Nenhum contato encontrado.</p>
                ) : (
                  <div className="border border-line rounded-lg overflow-hidden divide-y divide-line max-h-52 overflow-y-auto">
                    {people.map(person => {
                      const hasPhone = !!person.whatsapp
                      const checked = peopleSelected.has(person.id)
                      return (
                        <label
                          key={person.id}
                          className={`flex items-center gap-3 px-3 py-2.5 transition ${
                            hasPhone ? 'cursor-pointer hover:bg-surface-hover' : 'opacity-40 cursor-not-allowed'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={!hasPhone}
                            onChange={() => hasPhone && togglePerson(person.id)}
                            className="shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-ink truncate">{person.full_name || '—'}</p>
                            {person.whatsapp
                              ? <p className="text-[11px] text-ink-ghost font-mono">{person.whatsapp}</p>
                              : <p className="text-[11px] text-status-failed">Sem WhatsApp</p>
                            }
                          </div>
                        </label>
                      )
                    })}
                  </div>
                )}
                {peopleSelected.size > 0 && (
                  <p className="text-[11px] text-accent mt-1.5">
                    {peopleSelected.size} contato{peopleSelected.size > 1 ? 's' : ''} selecionado{peopleSelected.size > 1 ? 's' : ''}
                  </p>
                )}
              </div>
            </>
          ) : (
            <>
              {/* funnel selector */}
              <div>
                <label className="label">Funil <span className="text-status-failed">*</span></label>
                <select
                  className="w-full"
                  value={crmFunnelId}
                  onChange={e => setCrmFunnelId(e.target.value)}
                >
                  <option value="">Selecione um funil…</option>
                  {funnels.map(f => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </div>

              {/* stage selector */}
              {crmFunnelId && (
                <div>
                  <label className="label">Etapa <span className="text-status-failed">*</span></label>
                  <select
                    className="w-full"
                    value={crmStageId}
                    onChange={e => setCrmStageId(e.target.value)}
                  >
                    <option value="">Selecione uma etapa…</option>
                    {stages.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* leads checklist */}
              {crmStageId && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="label mb-0">Leads <span className="text-status-failed">*</span></label>
                    {crmLeads.filter(l => l.whatsapp).length > 0 && (
                      <button
                        className="text-[11px] text-accent hover:underline"
                        onClick={toggleAllLeads}
                      >
                        {crmSelected.size === crmLeads.filter(l => l.whatsapp).length
                          ? 'Desmarcar todos'
                          : 'Selecionar todos'}
                      </button>
                    )}
                  </div>

                  {crmLoading ? (
                    <p className="text-sm text-ink-ghost py-3 text-center">Carregando leads…</p>
                  ) : crmLeads.length === 0 ? (
                    <p className="text-sm text-ink-ghost py-3 text-center">Nenhum lead nesta etapa.</p>
                  ) : (
                    <div className="border border-line rounded-lg overflow-hidden divide-y divide-line max-h-52 overflow-y-auto">
                      {crmLeads.map(lead => {
                        const hasPhone = !!lead.whatsapp
                        const checked = crmSelected.has(lead.id)
                        return (
                          <label
                            key={lead.id}
                            className={`flex items-center gap-3 px-3 py-2.5 transition ${
                              hasPhone ? 'cursor-pointer hover:bg-surface-hover' : 'opacity-40 cursor-not-allowed'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={!hasPhone}
                              onChange={() => hasPhone && toggleLead(lead.id)}
                              className="shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm text-ink truncate">{lead.full_name || '—'}</p>
                              {lead.whatsapp
                                ? <p className="text-[11px] text-ink-ghost font-mono">{lead.whatsapp}</p>
                                : <p className="text-[11px] text-status-failed">Sem WhatsApp</p>
                              }
                            </div>
                          </label>
                        )
                      })}
                    </div>
                  )}
                  {crmSelected.size > 0 && (
                    <p className="text-[11px] text-accent mt-1.5">{crmSelected.size} lead{crmSelected.size > 1 ? 's' : ''} selecionado{crmSelected.size > 1 ? 's' : ''}</p>
                  )}
                </div>
              )}
            </>
          )}

          {/* message + datetime — shared between modes */}
          <div>
            <label className="label">Mensagem <span className="text-status-failed">*</span></label>
            <textarea
              className="w-full resize-y"
              rows={4}
              placeholder="Olá! Passando para dar um retorno…"
              value={createForm.message}
              onChange={e => setCreateForm(p => ({ ...p, message: e.target.value }))}
            />
          </div>
          <div>
            <label className="label">Data e hora <span className="text-status-failed">*</span></label>
            <input
              type="datetime-local"
              className="w-full"
              value={createForm.scheduled_at}
              onChange={e => setCreateForm(p => ({ ...p, scheduled_at: e.target.value }))}
            />
          </div>
        </div>
      </Modal>

      {/* Modal: editar follow-up */}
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

/* ── Page ────────────────────────────────────────────────────── */

const TABS = [
  { id: 'config',        label: 'Configuração' },
  { id: 'conversations', label: 'Conversas' },
  { id: 'followups',     label: 'Follow-ups' },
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

      {tab === 'config'        && <ConfigTab agent={agent} onEdit={() => setFormOpen(true)} />}
      {tab === 'conversations' && <ConversationsTab agentId={id} />}
      {tab === 'followups'     && <FollowupsTab agentId={id} />}

      <AIAgentForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        agent={agent}
        onSaved={() => agentsAsync.refetch()}
      />
    </>
  )
}
