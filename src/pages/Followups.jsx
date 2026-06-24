import { useState, useCallback, useEffect, useRef } from 'react'
import { Clock, Plus, Pencil, X, User, Users, Bot, Send, Ban, AlertTriangle, Phone } from 'lucide-react'
import { useAsync } from '../hooks/useAsync'
import { LoadingState, ErrorState } from '../components/States'
import { PageHeader } from '../components/PageHeader'
import { useToast } from '../components/Toast'
import Modal from '../components/Modal'
import { listAllFollowups, createStandaloneFollowup, updateFollowup, cancelFollowup } from '../lib/followups'
import { getInstances } from '../lib/evolutionApi'
import { listFunnels, listStages, loadKanban, listPeople } from '../lib/crm'

const EMPTY_CREATE = { phone: '', contact_name: '', message: '', scheduled_at: '', evolution_instance_id: '' }

const STATUS_FU = {
  pending:   { label: 'Pendente',  cls: 'text-accent bg-accent-soft',              icon: Clock,           border: 'border-accent/20',    indicator: 'bg-accent' },
  sent:      { label: 'Enviado',   cls: 'text-emerald-400 bg-emerald-500/10',      icon: Send,            border: 'border-emerald-500/20', indicator: 'bg-emerald-500' },
  cancelled: { label: 'Cancelado', cls: 'text-ink-ghost bg-surface-raised',         icon: Ban,             border: 'border-line',          indicator: 'bg-ink-ghost' },
  failed:    { label: 'Falhou',    cls: 'text-status-failed bg-status-failed/10',   icon: AlertTriangle,   border: 'border-status-failed/20', indicator: 'bg-status-failed' },
}

const STATUS_FILTERS = [
  { value: '', label: 'Todos' },
  { value: 'pending', label: 'Pendentes' },
  { value: 'sent', label: 'Enviados' },
  { value: 'cancelled', label: 'Cancelados' },
  { value: 'failed', label: 'Falhos' },
]

function fmt(ts) {
  if (!ts) return '—'
  return new Date(ts).toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

export default function Followups() {
  const toast = useToast()
  const [statusFilter, setStatusFilter] = useState('')

  // instances
  const [instances, setInstances] = useState([])
  useEffect(() => { getInstances().then(setInstances).catch(() => {}) }, [])

  // edit state
  const [editTarget, setEditTarget] = useState(null)
  const [editForm, setEditForm] = useState({ message: '', scheduled_at: '' })
  const [editBusy, setEditBusy] = useState(false)

  // create state
  const [createOpen, setCreateOpen] = useState(false)
  const [createMode, setCreateMode] = useState('manual')
  const [createForm, setCreateForm] = useState(EMPTY_CREATE)
  const [createBusy, setCreateBusy] = useState(false)

  // people selector
  const [people, setPeople] = useState([])
  const [peopleSearch, setPeopleSearch] = useState('')
  const [debouncedPeopleSearch, setDebouncedPeopleSearch] = useState('')
  const [peopleSelected, setPeopleSelected] = useState(new Set())
  const [peopleLoading, setPeopleLoading] = useState(false)
  const peopleTimerRef = useRef(null)

  // crm funnel/stage selector
  const [funnels, setFunnels] = useState([])
  const [stages, setStages] = useState([])
  const [crmLeads, setCrmLeads] = useState([])
  const [crmFunnelId, setCrmFunnelId] = useState('')
  const [crmStageId, setCrmStageId] = useState('')
  const [crmSelected, setCrmSelected] = useState(new Set())
  const [crmLoading, setCrmLoading] = useState(false)

  const load = useCallback(
    () => listAllFollowups({ status: statusFilter }),
    [statusFilter],
  )
  const fus = useAsync(load, [statusFilter])

  // load people when switching to people mode
  useEffect(() => {
    if (createMode !== 'people' || !createOpen) return
    setPeopleSearch('')
    setDebouncedPeopleSearch('')
    setPeopleSelected(new Set())
    setPeopleLoading(true)
    listPeople('').then(setPeople).catch(() => {}).finally(() => setPeopleLoading(false))
  }, [createMode, createOpen])

  // debounced people search
  useEffect(() => {
    if (createMode !== 'people') return
    clearTimeout(peopleTimerRef.current)
    peopleTimerRef.current = setTimeout(() => setDebouncedPeopleSearch(peopleSearch), 400)
    return () => clearTimeout(peopleTimerRef.current)
  }, [peopleSearch, createMode])

  // re-search people (uses debounced value)
  useEffect(() => {
    if (createMode !== 'people' || !createOpen) return
    let stale = false
    setPeopleLoading(true)
    listPeople(debouncedPeopleSearch)
      .then(data => { if (!stale) setPeople(data) })
      .catch(() => {})
      .finally(() => { if (!stale) setPeopleLoading(false) })
    return () => { stale = true }
  }, [debouncedPeopleSearch, createMode, createOpen])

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
        setCrmLeads(all.filter(l => l.stage_id === crmStageId))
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
    setPeopleSelected(
      peopleSelected.size === eligible.length ? new Set() : new Set(eligible.map(p => p.id)),
    )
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
    setCrmSelected(
      crmSelected.size === eligible.length ? new Set() : new Set(eligible.map(l => l.id)),
    )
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
    const localStr = `${local.getFullYear()}-${pad(local.getMonth() + 1)}-${pad(local.getDate())}T${pad(local.getHours())}:${pad(local.getMinutes())}`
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
    if (!createForm.evolution_instance_id) return toast.error('Selecione uma instância.')
    if (!createForm.message.trim()) return toast.error('Mensagem é obrigatória.')
    if (!createForm.scheduled_at) return toast.error('Data e hora são obrigatórias.')
    const iso = new Date(createForm.scheduled_at).toISOString()

    if (createMode === 'manual') {
      if (!createForm.phone.trim()) return toast.error('Telefone é obrigatório.')
      setCreateBusy(true)
      try {
        await createStandaloneFollowup({
          phone: createForm.phone,
          contact_name: createForm.contact_name,
          message: createForm.message,
          scheduled_at: iso,
          evolution_instance_id: createForm.evolution_instance_id,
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
        await createStandaloneFollowup({
          ...item,
          message: createForm.message,
          scheduled_at: iso,
          evolution_instance_id: createForm.evolution_instance_id,
        })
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

  const bulkCount = createMode === 'people' ? peopleSelected.size : crmSelected.size
  const createLabel = createBusy
    ? 'Agendando…'
    : (createMode !== 'manual' && bulkCount > 1)
      ? `Agendar ${bulkCount} follow-ups`
      : 'Agendar'

  return (
    <>
      <PageHeader
        title="Follow-ups"
        subtitle="Agendar mensagens de acompanhamento"
        action={
          <button className="btn-primary text-xs" onClick={() => setCreateOpen(true)}>
            <Plus className="w-3.5 h-3.5" /> Agendar follow-up
          </button>
        }
      />

      {/* Status filters */}
      <div className="flex gap-2 flex-wrap mb-4">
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

      {/* List */}
      {fus.loading ? <LoadingState /> : fus.error ? <ErrorState error={fus.error} onRetry={fus.refetch} /> : (
        <>
          {(fus.data || []).length === 0 ? (
            <div className="text-center py-12 text-ink-faint">
              <Clock className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">Nenhum follow-up encontrado.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {(fus.data || []).map(fu => {
                const s = STATUS_FU[fu.status] || STATUS_FU.pending
                const StatusIcon = s.icon
                const isPending = fu.status === 'pending'
                const isCancelled = fu.status === 'cancelled'
                const isAgent = !!fu.agent_id
                return (
                  <div
                    key={fu.id}
                    className={`card overflow-hidden transition ${
                      isAgent ? 'border-purple-500/40 shadow-[0_0_8px_rgba(168,85,247,0.15)]' : ''
                    }`}
                  >
                    {/* Top row: contact + status + actions */}
                    <div className="flex items-center gap-3 px-4 pt-4 pb-0">
                      {/* Avatar / status indicator */}
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                        isAgent ? 'bg-purple-500/15' : 'bg-surface-raised'
                      }`}>
                        {isAgent
                          ? <Bot className="w-4 h-4 text-purple-400" />
                          : <User className="w-4 h-4 text-ink-ghost" />
                        }
                      </div>

                      {/* Name + phone */}
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-semibold text-ink truncate ${isCancelled ? 'line-through opacity-50' : ''}`}>
                          {fu.contact_name || fu.phone}
                        </p>
                        {fu.contact_name && (
                          <div className="flex items-center gap-1 mt-0.5">
                            <Phone className="w-3 h-3 text-ink-ghost" />
                            <span className="text-xs text-ink-ghost font-mono truncate">{fu.phone}</span>
                          </div>
                        )}
                      </div>

                      {/* Status chip */}
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`chip text-[11px] ${s.cls} border ${s.border}`}>
                          <StatusIcon className="w-3 h-3" />
                          {s.label}
                        </span>
                        {isAgent && (
                          <span className="chip text-[11px] text-purple-400 bg-purple-500/10 border border-purple-500/30">
                            {fu.ai_agents?.name || 'Agente IA'}
                          </span>
                        )}
                      </div>

                      {/* Actions */}
                      {isPending && !isAgent && (
                        <div className="flex gap-0.5 shrink-0 -mr-1">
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

                    {/* Message body */}
                    <div className="px-4 pt-3 pb-3">
                      <p className={`text-sm leading-relaxed ${
                        isCancelled ? 'text-ink-ghost line-through' : 'text-ink-muted'
                      } line-clamp-2`}>
                        {fu.message}
                      </p>
                    </div>

                    {/* Footer: timestamps + error */}
                    <div className={`flex items-center flex-wrap gap-x-4 gap-y-1 px-4 py-2.5 border-t border-line bg-surface-raised/40 ${
                      fu.error_message ? '' : ''
                    }`}>
                      <div className="flex items-center gap-1.5 text-[11px] text-ink-ghost">
                        <Clock className="w-3 h-3" />
                        <span>{fmt(fu.scheduled_at)}</span>
                      </div>
                      {fu.sent_at && (
                        <div className="flex items-center gap-1.5 text-[11px] text-emerald-400">
                          <Send className="w-3 h-3" />
                          <span>{fmt(fu.sent_at)}</span>
                        </div>
                      )}
                      {fu.error_message && (
                        <p className="text-[11px] text-status-failed flex items-center gap-1.5 ml-auto">
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          <span className="truncate max-w-[260px]">{fu.error_message}</span>
                        </p>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      {/* Create modal */}
      <Modal
        open={createOpen}
        onClose={createBusy ? undefined : closeCreate}
        size="md"
        title="Agendar follow-up"
        footer={
          <>
            <button className="btn-secondary" onClick={closeCreate} disabled={createBusy}>Cancelar</button>
            <button className="btn-primary" onClick={handleCreate} disabled={createBusy}>{createLabel}</button>
          </>
        }
      >
        <div className="space-y-4">
          {/* Instance selector */}
          <div>
            <label className="label">Instância WhatsApp <span className="text-status-failed">*</span></label>
            <select
              className="w-full"
              value={createForm.evolution_instance_id}
              onChange={e => setCreateForm(p => ({ ...p, evolution_instance_id: e.target.value }))}
            >
              <option value="">Selecione uma instância…</option>
              {instances.map(inst => (
                <option key={inst.id} value={inst.id}>{inst.name}</option>
              ))}
            </select>
          </div>

          {/* Mode toggle */}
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
              {crmStageId && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="label mb-0">Leads <span className="text-status-failed">*</span></label>
                    {crmLeads.filter(l => l.whatsapp).length > 0 && (
                      <button className="text-[11px] text-accent hover:underline" onClick={toggleAllLeads}>
                        {crmSelected.size === crmLeads.filter(l => l.whatsapp).length ? 'Desmarcar todos' : 'Selecionar todos'}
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

          {/* Message + datetime — shared */}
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

      {/* Edit modal */}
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
    </>
  )
}
