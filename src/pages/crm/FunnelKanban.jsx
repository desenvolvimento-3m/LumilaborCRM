import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  DndContext, DragOverlay, PointerSensor, useSensor, useSensors,
  closestCorners, useDroppable,
} from '@dnd-kit/core'
import {
  SortableContext, verticalListSortingStrategy,
  useSortable, arrayMove,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  ArrowLeft, Settings2, Plus, Phone, Tag, Clock,
  User, Search, X, Loader,
} from 'lucide-react'
import { useToast } from '../../components/Toast'
import {
  getFunnel, listStages, loadKanban,
  addLeadToFunnel, updateLead, persistLeadsOrder,
  listPeople,
} from '../../lib/crm'
import StagesManager from './StagesManager'
import LeadDetail from './LeadDetail'
import FunnelForm from './FunnelForm'
import PersonForm from './PersonForm'

function fmtDate(iso) {
  if (!iso) return null
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}

/* ── Sortable lead card ──────────────────────────────────── */
function SortableLeadCard({ lead, onClick }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: lead.id,
    data: { type: 'card', stageId: lead.stage_id },
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners} className={isDragging ? 'opacity-30' : ''}>
      <LeadCardContent lead={lead} onClick={onClick} />
    </div>
  )
}

function LeadCardContent({ lead, onClick, ghost = false }) {
  return (
    <div
      className={`card p-3 cursor-pointer select-none transition group ${
        ghost
          ? 'shadow-pop rotate-2 opacity-90'
          : 'hover:border-line active:scale-[0.98]'
      }`}
      onClick={onClick}
    >
      <p className="text-sm font-semibold text-ink truncate">{lead.full_name}</p>
      <div className="mt-1.5 space-y-1">
        {lead.niche && (
          <div className="flex items-center gap-1.5 text-xs text-ink-ghost">
            <Tag className="w-3 h-3 shrink-0" />
            <span className="truncate">{lead.niche}</span>
          </div>
        )}
        {lead.whatsapp && (
          <div className="flex items-center gap-1.5 text-xs text-ink-ghost">
            <Phone className="w-3 h-3 shrink-0" />
            <span className="font-mono truncate">{lead.whatsapp}</span>
          </div>
        )}
        {(lead.lead_last_contact_at || lead.person_last_contact_at) && (
          <div className="flex items-center gap-1.5 text-xs text-ink-ghost">
            <Clock className="w-3 h-3 shrink-0" />
            <span>{fmtDate(lead.lead_last_contact_at || lead.person_last_contact_at)}</span>
          </div>
        )}
      </div>
      {lead.lead_notes && (
        <p className="mt-2 text-xs text-ink-faint line-clamp-2">{lead.lead_notes}</p>
      )}
    </div>
  )
}

/* ── Kanban column ───────────────────────────────────────── */
function KanbanColumn({ stage, leads, onLeadClick, onAddClick, isOver: forceIsOver }) {
  const { setNodeRef, isOver } = useDroppable({
    id: stage.id,
    data: { type: 'column', stageId: stage.id },
  })

  const highlighted = isOver || forceIsOver

  return (
    <div className="flex flex-col shrink-0 w-[272px]">
      {/* Column header */}
      <div className="flex items-center gap-2 px-1 pb-2">
        <span
          className="w-3 h-3 rounded-full shrink-0"
          style={{ backgroundColor: stage.color }}
        />
        <span className="text-sm font-medium text-ink flex-1 truncate">{stage.name}</span>
        <span className="chip px-1.5 py-0.5 text-[11px] text-ink-ghost">{leads.length}</span>
      </div>

      {/* Cards area */}
      <div
        ref={setNodeRef}
        className={`flex-1 rounded-xl p-2 space-y-2 min-h-[80px] transition-colors ${
          highlighted
            ? 'bg-accent/5 ring-2 ring-accent/30'
            : 'bg-surface-raised'
        } overflow-y-auto`}
        style={{ maxHeight: 'calc(100dvh - 220px)' }}
      >
        <SortableContext items={leads.map(l => l.id)} strategy={verticalListSortingStrategy}>
          {leads.map(lead => (
            <SortableLeadCard
              key={lead.id}
              lead={lead}
              onClick={() => onLeadClick(lead)}
            />
          ))}
        </SortableContext>
        {leads.length === 0 && (
          <div className="flex items-center justify-center h-16 text-xs text-ink-ghost">
            Arraste um card aqui
          </div>
        )}
      </div>

      {/* Add button */}
      <button
        className="mt-2 flex items-center gap-1.5 px-2 py-1.5 text-xs text-ink-muted hover:text-ink hover:bg-surface-hover rounded-lg transition w-full"
        onClick={() => onAddClick(stage)}
      >
        <Plus className="w-3.5 h-3.5" /> Adicionar pessoa
      </button>
    </div>
  )
}

/* ── Add lead modal (inline) ─────────────────────────────── */
function AddLeadModal({ open, onClose, funnel, stages, defaultStage, onAdded }) {
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [selectedStageId, setSelectedStageId] = useState('')
  const [addingId, setAddingId] = useState(null)
  const [createMode, setCreateMode] = useState(false)

  useEffect(() => {
    if (!open) return
    setSearch('')
    setResults([])
    setCreateMode(false)
    setSelectedStageId(defaultStage?.id || stages[0]?.id || '')
  }, [open, defaultStage?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!search.trim() || search.length < 2) { setResults([]); return }
    const t = setTimeout(async () => {
      setSearching(true)
      try {
        const data = await listPeople(search)
        setResults(data)
      } finally {
        setSearching(false)
      }
    }, 350)
    return () => clearTimeout(t)
  }, [search])

  async function handleAdd(person) {
    if (!selectedStageId) { toast.error('Selecione uma etapa.'); return }
    setAddingId(person.id)
    try {
      await addLeadToFunnel(funnel.id, selectedStageId, person.id, 0)
      toast.success(`${person.full_name} adicionado ao funil.`)
      onAdded?.()
      onClose()
    } catch (err) {
      const msg = err.message?.includes('duplicate')
        ? `${person.full_name} já está neste funil.`
        : err.message
      toast.error(msg)
    } finally {
      setAddingId(null)
    }
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md bg-surface border border-line rounded-2xl shadow-pop overflow-hidden">
        <div className="px-5 pt-5 pb-4 border-b border-line flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink">Adicionar pessoa ao funil</h2>
            <p className="text-sm text-ink-faint mt-0.5">{funnel?.name}</p>
          </div>
          <button className="btn-ghost !px-2 !py-2" onClick={onClose}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {/* Stage selector */}
          <div>
            <label className="label">Etapa de entrada</label>
            <select
              className="w-full"
              value={selectedStageId}
              onChange={e => setSelectedStageId(e.target.value)}
            >
              {stages.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>

          {/* Search */}
          <div>
            <label className="label">Buscar contato</label>
            <div className="relative">
              {searching
                ? <Loader className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-ghost animate-spin" />
                : <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-ghost" />
              }
              <input
                className="w-full pl-9"
                placeholder="Digite o nome, WhatsApp ou e-mail…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                autoFocus
              />
            </div>
          </div>

          {/* Results */}
          {results.length > 0 && (
            <div className="border border-line rounded-lg overflow-hidden max-h-48 overflow-y-auto">
              {results.map(person => (
                <button
                  key={person.id}
                  className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-surface-hover transition text-left border-b border-line last:border-0"
                  onClick={() => handleAdd(person)}
                  disabled={addingId === person.id}
                >
                  <div className="w-7 h-7 rounded-full bg-accent-soft flex items-center justify-center text-accent text-xs font-semibold shrink-0">
                    {person.full_name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{person.full_name}</p>
                    <p className="text-xs text-ink-ghost">
                      {person.whatsapp || person.email || person.niche || '—'}
                    </p>
                  </div>
                  {addingId === person.id
                    ? <Loader className="w-4 h-4 text-ink-ghost animate-spin shrink-0" />
                    : <Plus className="w-4 h-4 text-ink-ghost shrink-0" />
                  }
                </button>
              ))}
            </div>
          )}

          {search.length >= 2 && !searching && results.length === 0 && (
            <div className="text-center py-4">
              <p className="text-sm text-ink-faint mb-2">Nenhum contato encontrado.</p>
              <button
                className="btn-secondary text-xs"
                onClick={() => setCreateMode(true)}
              >
                <User className="w-3.5 h-3.5" /> Criar novo contato
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Inline PersonForm for new person */}
      {createMode && (
        <PersonForm
          open={createMode}
          onClose={() => setCreateMode(false)}
          onSaved={async () => {
            setCreateMode(false)
            // Re-search to show the newly created person
            const data = await listPeople(search)
            setResults(data)
          }}
        />
      )}
    </div>
  )
}

/* ── Main kanban page ────────────────────────────────────── */
export default function FunnelKanban() {
  const { id: funnelId } = useParams()
  const navigate = useNavigate()
  const toast = useToast()

  const [funnel, setFunnel] = useState(null)
  const [stages, setStages] = useState([])
  const [columns, setColumns] = useState({}) // { stageId: Lead[] }
  const columnsRef = useRef({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Modals
  const [stagesOpen, setStagesOpen] = useState(false)
  const [editFunnelOpen, setEditFunnelOpen] = useState(false)
  const [addLeadStage, setAddLeadStage] = useState(null) // stage to add to
  const [leadDetail, setLeadDetail] = useState(null)

  // DND
  const [activeId, setActiveId] = useState(null)
  const snapshotRef = useRef(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  )

  // Keep ref in sync with state
  useEffect(() => { columnsRef.current = columns }, [columns])

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const [funnelData, stagesData, leads] = await Promise.all([
        getFunnel(funnelId),
        listStages(funnelId),
        loadKanban(funnelId),
      ])
      setFunnel(funnelData)
      setStages(stagesData)

      // Build columns
      const cols = {}
      stagesData.forEach(s => { cols[s.id] = [] })
      leads.forEach(l => {
        if (cols[l.stage_id]) cols[l.stage_id].push(l)
        else cols[l.stage_id] = [l]
      })
      setColumns(cols)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [funnelId]) // eslint-disable-line react-hooks/exhaustive-deps

  // --- DND helpers ---
  function findCardStage(cardId) {
    for (const [sid, leads] of Object.entries(columnsRef.current)) {
      if (leads.some(l => l.id === cardId)) return sid
    }
    return null
  }

  function getActiveCard() {
    if (!activeId) return null
    for (const leads of Object.values(columnsRef.current)) {
      const c = leads.find(l => l.id === activeId)
      if (c) return c
    }
    return null
  }

  // --- DND handlers ---
  function handleDragStart({ active }) {
    setActiveId(active.id)
    snapshotRef.current = JSON.parse(JSON.stringify(columnsRef.current))
  }

  function handleDragOver({ active, over }) {
    if (!over || active.id === over.id) return

    const overType = over.data.current?.type

    // Always use `prev` inside setColumns to avoid stale-closure bugs
    setColumns(prev => {
      let srcStageId = null
      for (const [sid, leads] of Object.entries(prev)) {
        if (leads.some(l => l.id === active.id)) { srcStageId = sid; break }
      }

      let dstStageId = overType === 'column' ? over.id : (over.data.current?.stageId || null)
      if (!dstStageId) {
        for (const [sid, leads] of Object.entries(prev)) {
          if (leads.some(l => l.id === over.id)) { dstStageId = sid; break }
        }
      }

      if (!srcStageId || !dstStageId || srcStageId === dstStageId) return prev

      const src = prev[srcStageId]?.filter(l => l.id !== active.id) || []
      const dst = [...(prev[dstStageId] || [])]
      const movedCard = prev[srcStageId]?.find(l => l.id === active.id)
      if (!movedCard) return prev

      const overIdx = overType === 'column' ? dst.length : dst.findIndex(l => l.id === over.id)
      dst.splice(overIdx === -1 ? dst.length : overIdx, 0, { ...movedCard, stage_id: dstStageId })

      return { ...prev, [srcStageId]: src, [dstStageId]: dst }
    })
  }

  function handleDragEnd({ active, over }) {
    setActiveId(null)

    if (!over) {
      // Restore snapshot on cancel
      if (snapshotRef.current) setColumns(snapshotRef.current)
      snapshotRef.current = null
      return
    }

    const snapshot = snapshotRef.current
    snapshotRef.current = null

    const currCols = columnsRef.current

    // Use snapshot to find original stage (handleDragOver already moved card)
    let originalStageId = null
    if (snapshot) {
      for (const [sid, leads] of Object.entries(snapshot)) {
        if (leads.some(l => l.id === active.id)) { originalStageId = sid; break }
      }
    }
    const currentStageId = findCardStage(active.id)
    if (!currentStageId) return

    const isCrossColumn = originalStageId && originalStageId !== currentStageId

    if (isCrossColumn) {
      // Cross-column move: persist stage_id change + order in both columns
      const dstLeads = currCols[currentStageId] || []
      const srcLeads = currCols[originalStageId] || []
      const movedIdx = dstLeads.findIndex(l => l.id === active.id)

      updateLead(active.id, {
        stage_id: currentStageId,
        position: movedIdx >= 0 ? movedIdx : 0,
      }).catch(err => {
        toast.error('Erro ao mover lead: ' + err.message)
        if (snapshot) setColumns(snapshot)
      })
      persistLeadsOrder(srcLeads).catch(() => {})
      persistLeadsOrder(dstLeads).catch(() => {})
    } else {
      // Same-column sort
      const cards = currCols[currentStageId] || []
      const oldIdx = cards.findIndex(l => l.id === active.id)
      const newIdx = cards.findIndex(l => l.id === over.id)

      if (oldIdx !== -1 && newIdx !== -1 && oldIdx !== newIdx) {
        const newOrder = arrayMove(cards, oldIdx, newIdx)
        setColumns(prev => ({ ...prev, [currentStageId]: newOrder }))
        persistLeadsOrder(newOrder).catch(() => toast.error('Erro ao salvar ordem.'))
      }
    }
  }

  function handleDragCancel() {
    setActiveId(null)
    if (snapshotRef.current) setColumns(snapshotRef.current)
    snapshotRef.current = null
  }

  // --- Render ---
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <span className="w-6 h-6 border-2 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="text-center py-16">
        <p className="text-status-failed mb-4">{error}</p>
        <button className="btn-secondary" onClick={load}>Tentar novamente</button>
      </div>
    )
  }

  const activeCard = getActiveCard()
  const totalLeads = Object.values(columns).reduce((acc, leads) => acc + leads.length, 0)

  return (
    <div className="-mx-4 sm:-mx-6 -mt-6 sm:-mt-8 px-4 sm:px-6 pt-5">
      {/* Header */}
      <div className="flex items-center gap-3 mb-5 flex-wrap">
        <button
          className="btn-ghost !px-2 !py-2"
          onClick={() => navigate('/crm/funnels')}
          title="Voltar para funis"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div
          className="w-8 h-8 rounded-lg shrink-0"
          style={{ backgroundColor: `${funnel?.color}22`, border: `1.5px solid ${funnel?.color}55` }}
        >
          <div className="w-full h-full flex items-center justify-center">
            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: funnel?.color }} />
          </div>
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-semibold text-ink truncate">{funnel?.name}</h1>
          {funnel?.description && (
            <p className="text-xs text-ink-faint truncate">{funnel.description}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-ink-ghost">{totalLeads} lead(s)</span>
          <button
            className="btn-ghost !px-2.5 !py-1.5 text-xs"
            onClick={() => setStagesOpen(true)}
          >
            <Settings2 className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Etapas</span>
          </button>
          <button
            className="btn-secondary !px-2.5 !py-1.5 text-xs"
            onClick={() => setEditFunnelOpen(true)}
          >
            <span className="hidden sm:inline">Editar funil</span>
          </button>
          <button
            className="btn-primary !px-2.5 !py-1.5 text-xs"
            onClick={() => setAddLeadStage(stages[0] || null)}
          >
            <Plus className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Adicionar pessoa</span>
          </button>
        </div>
      </div>

      {stages.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <p className="text-ink-faint mb-4">Este funil não tem etapas ainda.</p>
          <button className="btn-primary" onClick={() => setStagesOpen(true)}>
            <Plus className="w-4 h-4" /> Criar etapas
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto pb-6">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
            onDragCancel={handleDragCancel}
          >
            <div className="flex gap-3 w-max">
              {stages.map(stage => (
                <KanbanColumn
                  key={stage.id}
                  stage={stage}
                  leads={columns[stage.id] || []}
                  onLeadClick={setLeadDetail}
                  onAddClick={setAddLeadStage}
                />
              ))}
            </div>

            <DragOverlay dropAnimation={null}>
              {activeCard ? <LeadCardContent lead={activeCard} ghost /> : null}
            </DragOverlay>
          </DndContext>
        </div>
      )}

      {/* Modals */}
      <StagesManager
        open={stagesOpen}
        onClose={() => setStagesOpen(false)}
        funnel={funnel}
        onChanged={load}
      />

      <FunnelForm
        open={editFunnelOpen}
        onClose={() => setEditFunnelOpen(false)}
        funnel={funnel}
        onSaved={load}
      />

      <AddLeadModal
        open={Boolean(addLeadStage)}
        onClose={() => setAddLeadStage(null)}
        funnel={funnel}
        stages={stages}
        defaultStage={addLeadStage}
        onAdded={load}
      />

      {leadDetail && (
        <LeadDetail
          open={Boolean(leadDetail)}
          onClose={() => setLeadDetail(null)}
          lead={leadDetail}
          onChanged={() => {
            setLeadDetail(null)
            load()
          }}
        />
      )}
    </div>
  )
}
