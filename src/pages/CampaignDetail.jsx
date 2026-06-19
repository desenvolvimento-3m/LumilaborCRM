import { useEffect, useRef, useState } from 'react'
import {
  Play,
  Square,
  Phone,
  Clock,
  CheckCircle2,
  XCircle,
  Ban,
  Loader,
  History,
  Users,
  AlertTriangle,
  RefreshCw,
  Upload,
  Info,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import Modal from '../components/Modal'
import { useToast } from '../components/Toast'
import {
  listContacts,
  listExecutions,
  updateContactStatus,
  setCampaignStatus,
  createExecution,
  finishExecution,
  addContacts,
  parseContacts,
} from '../lib/campaigns'
import { sendMessage, getInstanceById } from '../lib/evolutionApi'

/* ── Campaign status config ─────────────────────────────── */
const CS = {
  draft:     { label: 'Rascunho',   color: '#71717a', Icon: Clock },
  scheduled: { label: 'Agendada',   color: '#3b82f6', Icon: Clock },
  running:   { label: 'Executando', color: '#3b82f6', Icon: Loader },
  completed: { label: 'Concluída',  color: '#22c55e', Icon: CheckCircle2 },
  cancelled: { label: 'Cancelada',  color: '#71717a', Icon: Ban },
  failed:    { label: 'Falhou',     color: '#ef4444', Icon: XCircle },
}

const CONTACT_STATUS = {
  pending:   { label: 'Pendente',  color: '#eab308', Icon: Clock },
  sent:      { label: 'Enviado',   color: '#22c55e', Icon: CheckCircle2 },
  failed:    { label: 'Falhou',    color: '#ef4444', Icon: XCircle },
  cancelled: { label: 'Cancelado', color: '#71717a', Icon: Ban },
}

function fmt(ts) {
  if (!ts) return '—'
  return new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function CampaignStatusBadge({ status }) {
  const cfg = CS[status]
  if (!cfg) return null
  return (
    <span
      className="chip px-2 py-0.5 text-xs"
      style={{ color: cfg.color, backgroundColor: `${cfg.color}1a`, boxShadow: `inset 0 0 0 1px ${cfg.color}33` }}
    >
      <cfg.Icon className={`w-3 h-3 ${status === 'running' ? 'animate-spin' : ''}`} />
      {cfg.label}
    </span>
  )
}

function ContactStatusBadge({ status }) {
  const cfg = CONTACT_STATUS[status]
  if (!cfg) return null
  return (
    <span
      className="chip px-1.5 py-0.5 text-[11px]"
      style={{ color: cfg.color, backgroundColor: `${cfg.color}1a` }}
    >
      <cfg.Icon className="w-3 h-3" />
      {cfg.label}
    </span>
  )
}

export default function CampaignDetail({ open, onClose, campaign, onChanged }) {
  const toast = useToast()
  const [tab, setTab] = useState('contacts')
  const [contacts, setContacts] = useState([])
  const [executions, setExecutions] = useState([])
  const [loadingContacts, setLoadingContacts] = useState(false)
  const [contactFilter, setContactFilter] = useState('all')
  const [sendState, setSendState] = useState(null) // { total, sent, failed, running }
  const abortRef = useRef(false)
  const isSendingRef = useRef(false)
  const [showAddContacts, setShowAddContacts] = useState(false)
  const [addText, setAddText] = useState('')
  const [addBusy, setAddBusy] = useState(false)

  async function load() {
    if (!campaign) return
    setLoadingContacts(true)
    try {
      const [c, e] = await Promise.all([listContacts(campaign.id), listExecutions(campaign.id)])
      setContacts(c)
      setExecutions(e)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoadingContacts(false)
    }
  }

  useEffect(() => {
    if (open && campaign) {
      setTab('contacts')
      setContactFilter('all')
      setSendState(null)
      setShowAddContacts(false)
      setAddText('')
      load()
    }
  }, [open, campaign?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!campaign) return null

  const cfg = CS[campaign.status] || CS.draft
  const totalContacts = campaign.total_contacts || 0
  const totalSent = campaign.total_sent || 0
  const totalFailed = campaign.total_failed || 0
  const totalPending = totalContacts - totalSent - totalFailed
  const progressPct = totalContacts > 0 ? Math.round((totalSent / totalContacts) * 100) : 0

  const canSend = ['draft', 'scheduled', 'cancelled', 'failed'].includes(campaign.status)
  const canCancel = ['scheduled', 'running'].includes(campaign.status)

  const filtered = contactFilter === 'all' ? contacts : contacts.filter((c) => c.status === contactFilter)

  /* ── Send campaign ──────────────────────────────────────── */
  async function handleSend() {
    // Guard ref-level: evita disparo duplo antes do re-render (ex: clique duplo)
    if (isSendingRef.current) return
    isSendingRef.current = true

    const instance = await getInstanceById(campaign.evolution_instance_id)
    if (!instance) {
      toast.error('Instância Evolution não encontrada. Configure em Configurações.')
      isSendingRef.current = false
      return
    }

    const pending = contacts.filter((c) => c.status === 'pending')
    if (pending.length === 0) {
      toast.error('Não há contatos pendentes para enviar.')
      isSendingRef.current = false
      return
    }

    abortRef.current = false
    setSendState({ total: pending.length, sent: 0, failed: 0, running: true })

    let execution = null
    try {
      execution = await createExecution(campaign.id, 'manual')
      await setCampaignStatus(campaign.id, 'running', { started_at: new Date().toISOString() })
      onChanged?.()
    } catch (err) {
      toast.error('Erro ao iniciar execução: ' + err.message)
      setSendState(null)
      isSendingRef.current = false
      return
    }

    let sent = 0, failed = 0
    const contactsCopy = [...pending]
    const updatedContacts = [...contacts]

    for (const contact of contactsCopy) {
      if (abortRef.current) break

      const jid = `${contact.phone}@s.whatsapp.net`
      try {
        const response = await sendMessage(campaign.evolution_instance_id, jid, campaign)
        await updateContactStatus(contact.id, 'sent', {
          sent_at: new Date().toISOString(),
          response_body: response ?? null,
        })
        sent++
        const idx = updatedContacts.findIndex((c) => c.id === contact.id)
        if (idx >= 0) updatedContacts[idx] = { ...updatedContacts[idx], status: 'sent', sent_at: new Date().toISOString(), response_body: response ?? null }
      } catch (err) {
        const errBody = { error: err.message }
        await updateContactStatus(contact.id, 'failed', { error_message: err.message, response_body: errBody }).catch(() => {})
        failed++
        const idx = updatedContacts.findIndex((c) => c.id === contact.id)
        if (idx >= 0) updatedContacts[idx] = { ...updatedContacts[idx], status: 'failed', error_message: err.message, response_body: errBody }
      }

      setContacts([...updatedContacts])
      setSendState((s) => ({ ...s, sent, failed }))
    }

    const wasAborted = abortRef.current
    const finalStatus = wasAborted ? 'cancelled' : failed === contactsCopy.length ? 'failed' : 'completed'

    try {
      await finishExecution(execution.id, {
        total_processed: wasAborted ? sent + failed : contactsCopy.length,
        total_sent: sent,
        total_failed: failed,
        ...(wasAborted ? { status: 'cancelled' } : {}),
      })
      await setCampaignStatus(campaign.id, finalStatus, { completed_at: new Date().toISOString() })
      onChanged?.()
      await load()
    } catch {}

    isSendingRef.current = false
    setSendState((s) => ({ ...s, running: false }))
    if (wasAborted) {
      toast.info(`Envio interrompido. ${sent} enviados, ${failed} falhas.`)
    } else {
      toast.success(`Envio concluído! ${sent} enviados, ${failed} falhas.`)
    }
  }

  function handleAbort() {
    abortRef.current = true
  }

  /* ── Cancel campaign ─────────────────────────────────── */
  async function handleCancel() {
    try {
      await setCampaignStatus(campaign.id, 'cancelled')
      toast.success('Campanha cancelada.')
      onChanged?.()
    } catch (err) {
      toast.error(err.message)
    }
  }

  /* ── Add contacts ────────────────────────────────────── */
  async function handleAddContacts() {
    const { contacts: newContacts, failed } = parseContacts(addText)
    if (newContacts.length === 0) {
      toast.error('Nenhum contato válido encontrado.')
      return
    }
    setAddBusy(true)
    try {
      await addContacts(campaign.id, newContacts)
      toast.success(`${newContacts.length} contato(s) adicionado(s).${failed.length > 0 ? ` ${failed.length} linha(s) ignorada(s).` : ''}`)
      setAddText('')
      setShowAddContacts(false)
      onChanged?.()
      await load()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setAddBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={sendState?.running ? undefined : onClose}
      size="lg"
      title={campaign.name}
      subtitle={campaign.description || 'Campanha de disparo individual'}
      footer={
        <div className="flex items-center gap-2 flex-wrap">
          <button className="btn-secondary" onClick={onClose} disabled={sendState?.running}>
            Fechar
          </button>
          {canCancel && !sendState?.running && (
            <button className="btn-danger" onClick={handleCancel}>
              Cancelar campanha
            </button>
          )}
          {sendState?.running ? (
            <button className="btn-danger" onClick={handleAbort}>
              <Square className="w-4 h-4" /> Parar envio
            </button>
          ) : (
            canSend && (
              <button
                className="btn-primary"
                onClick={handleSend}
                disabled={!campaign.evolution_instance_id || totalContacts === 0}
              >
                <Play className="w-4 h-4" /> Disparar agora
              </button>
            )
          )}
        </div>
      }
    >
      <div className="space-y-4">
        {/* Header stats */}
        <div className="flex items-center gap-3 flex-wrap">
          <CampaignStatusBadge status={campaign.status} />
          <span className="text-xs text-ink-ghost">{totalContacts} contato(s)</span>
        </div>

        {/* Progress bar */}
        {totalContacts > 0 && (
          <div>
            <div className="flex justify-between text-xs text-ink-faint mb-1.5">
              <span>{progressPct}% enviados</span>
              <span>{totalSent}/{totalContacts}</span>
            </div>
            <div className="h-2 bg-surface-raised rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${progressPct}%`,
                  backgroundColor: totalFailed > 0 && totalSent === 0 ? '#ef4444' : '#22c55e',
                }}
              />
            </div>
            <div className="flex gap-4 mt-1.5 text-xs text-ink-ghost">
              {totalSent > 0 && <span className="text-status-sent">✓ {totalSent} enviados</span>}
              {totalFailed > 0 && <span className="text-status-failed">✕ {totalFailed} falhas</span>}
              {totalPending > 0 && <span className="text-status-pending">◷ {totalPending} pendentes</span>}
            </div>
          </div>
        )}

        {/* Send progress overlay */}
        {sendState && (
          <div className="bg-surface-raised border border-line rounded-lg px-4 py-3 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-ink font-medium">
                {sendState.running ? 'Enviando…' : 'Envio finalizado'}
              </span>
              <span className="text-ink-faint tabular-nums">
                {sendState.sent + sendState.failed} / {sendState.total}
              </span>
            </div>
            <div className="h-1.5 bg-surface rounded-full overflow-hidden">
              <div
                className="h-full bg-accent rounded-full transition-all duration-300"
                style={{ width: `${Math.round(((sendState.sent + sendState.failed) / sendState.total) * 100)}%` }}
              />
            </div>
            <div className="flex gap-4 text-xs">
              <span className="text-accent">✓ {sendState.sent} enviados</span>
              {sendState.failed > 0 && <span className="text-status-failed">✕ {sendState.failed} falhas</span>}
              {sendState.running && (
                <span className="text-ink-ghost flex items-center gap-1">
                  <Loader className="w-3 h-3 animate-spin" /> processando…
                </span>
              )}
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex border-b border-line gap-4">
          {[
            { id: 'contacts', label: 'Contatos', icon: Users },
            { id: 'history', label: 'Histórico', icon: History },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-1.5 pb-2.5 text-sm border-b-2 transition -mb-px ${
                tab === id
                  ? 'border-accent text-accent font-medium'
                  : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>

        {/* Contacts tab */}
        {tab === 'contacts' && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              {/* Filter */}
              <div className="flex gap-1">
                {[
                  { v: 'all', label: 'Todos' },
                  { v: 'pending', label: 'Pendentes' },
                  { v: 'sent', label: 'Enviados' },
                  { v: 'failed', label: 'Falhas' },
                ].map(({ v, label }) => (
                  <button
                    key={v}
                    onClick={() => setContactFilter(v)}
                    className={`px-2.5 py-1 rounded-md text-xs transition ${
                      contactFilter === v
                        ? 'bg-accent-soft text-accent font-medium'
                        : 'text-ink-muted hover:bg-surface-hover'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex-1" />
              <button
                onClick={() => setShowAddContacts((p) => !p)}
                className="btn-secondary text-xs !py-1"
                disabled={sendState?.running}
              >
                <Upload className="w-3.5 h-3.5" /> Adicionar contatos
              </button>
              <button onClick={load} className="btn-ghost !px-2 !py-1.5" title="Atualizar" disabled={loadingContacts}>
                <RefreshCw className={`w-3.5 h-3.5 ${loadingContacts ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* Add contacts textarea */}
            {showAddContacts && (
              <div className="bg-surface-raised border border-line rounded-lg p-3 space-y-2">
                <div className="flex items-start gap-1.5 text-xs text-ink-ghost">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>Um número por linha. Formato: <code className="font-mono bg-surface px-1 rounded">5511999999999</code> ou <code className="font-mono bg-surface px-1 rounded">5511999999999,Nome</code></span>
                </div>
                <textarea
                  className="w-full font-mono text-xs resize-none"
                  rows={5}
                  placeholder="5598999990001&#10;5598999990002,João Silva"
                  value={addText}
                  onChange={(e) => setAddText(e.target.value)}
                />
                <div className="flex gap-2 justify-end">
                  <button className="btn-secondary text-xs !py-1" onClick={() => setShowAddContacts(false)}>Cancelar</button>
                  <button className="btn-primary text-xs !py-1" onClick={handleAddContacts} disabled={addBusy || !addText.trim()}>
                    {addBusy ? 'Adicionando…' : 'Adicionar'}
                  </button>
                </div>
              </div>
            )}

            {/* Contacts list */}
            {loadingContacts ? (
              <div className="flex items-center justify-center py-8 text-ink-ghost">
                <Loader className="w-5 h-5 animate-spin" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-8 text-ink-faint text-sm">
                {contacts.length === 0 ? 'Nenhum contato cadastrado.' : 'Nenhum contato neste filtro.'}
              </div>
            ) : (
              <ContactsTable contacts={filtered} />
            )}
            {filtered.length > 0 && (
              <p className="text-xs text-ink-ghost text-right">{filtered.length} contato(s)</p>
            )}
          </div>
        )}

        {/* History tab */}
        {tab === 'history' && (
          <div className="space-y-2">
            {executions.length === 0 ? (
              <p className="text-center text-sm text-ink-faint py-8">Nenhuma execução registrada.</p>
            ) : (
              executions.map((ex) => (
                <div key={ex.id} className="card p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <CampaignStatusBadge status={ex.status} />
                      <span className="text-xs text-ink-ghost capitalize">{ex.triggered_by}</span>
                    </div>
                    <span className="text-xs text-ink-ghost">{fmt(ex.started_at)}</span>
                  </div>
                  <div className="flex gap-4 text-xs text-ink-faint">
                    <span>Total: {ex.total_processed}</span>
                    <span className="text-status-sent">✓ {ex.total_sent}</span>
                    <span className="text-status-failed">✕ {ex.total_failed}</span>
                    {ex.completed_at && (
                      <span>Duração: {Math.round((new Date(ex.completed_at) - new Date(ex.started_at)) / 1000)}s</span>
                    )}
                  </div>
                  {ex.error_message && (
                    <p className="text-xs text-status-failed bg-status-failed/5 rounded px-2 py-1">
                      {ex.error_message}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </Modal>
  )
}

/* ── Contacts table with expandable response body ──────── */
function ContactsTable({ contacts }) {
  const [expanded, setExpanded] = useState(null)

  function toggle(id) {
    setExpanded(prev => prev === id ? null : id)
  }

  return (
    <div className="max-h-72 overflow-y-auto rounded-lg border border-line">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-surface border-b border-line">
          <tr>
            <th className="px-3 py-2 text-left text-xs font-medium text-ink-faint">Número</th>
            <th className="px-3 py-2 text-left text-xs font-medium text-ink-faint hidden sm:table-cell">Nome</th>
            <th className="px-3 py-2 text-left text-xs font-medium text-ink-faint">Status</th>
            <th className="px-3 py-2 text-left text-xs font-medium text-ink-faint hidden md:table-cell">Enviado</th>
            <th className="px-3 py-2 w-8" />
          </tr>
        </thead>
        <tbody>
          {contacts.map((c) => (
            <>
              <tr key={c.id} className="border-b border-line hover:bg-surface-hover">
                <td className="px-3 py-2 font-mono text-xs text-ink">{c.phone}</td>
                <td className="px-3 py-2 text-xs text-ink-muted hidden sm:table-cell">{c.name || '—'}</td>
                <td className="px-3 py-2">
                  <ContactStatusBadge status={c.status} />
                  {c.error_message && (
                    <span className="ml-1.5 text-[10px] text-status-failed" title={c.error_message}>
                      <AlertTriangle className="w-3 h-3 inline" />
                    </span>
                  )}
                </td>
                <td className="px-3 py-2 text-xs text-ink-ghost hidden md:table-cell">{fmt(c.sent_at)}</td>
                <td className="px-3 py-2">
                  {c.response_body && (
                    <button
                      className="btn-ghost !px-1.5 !py-1"
                      title="Ver resposta da API"
                      onClick={() => toggle(c.id)}
                    >
                      {expanded === c.id
                        ? <ChevronUp className="w-3.5 h-3.5 text-ink-ghost" />
                        : <ChevronDown className="w-3.5 h-3.5 text-ink-ghost" />}
                    </button>
                  )}
                </td>
              </tr>
              {expanded === c.id && c.response_body && (
                <tr key={`${c.id}-body`} className="border-b border-line bg-surface-raised">
                  <td colSpan={5} className="px-3 py-2">
                    <pre className="text-[11px] text-ink-muted font-mono whitespace-pre-wrap break-all leading-relaxed max-h-40 overflow-y-auto">
                      {JSON.stringify(c.response_body, null, 2)}
                    </pre>
                  </td>
                </tr>
              )}
            </>
          ))}
        </tbody>
      </table>
    </div>
  )
}
