import { useState } from 'react'
import {
  Megaphone,
  Plus,
  Play,
  Pencil,
  Trash2,
  Eye,
  CheckCircle2,
  XCircle,
  Ban,
  Clock,
  Loader,
  Search,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { LoadingState, ErrorState, EmptyState } from '../components/States'
import { MessageTypeBadge } from '../components/Badges'
import { useAsync } from '../hooks/useAsync'
import ConfirmDialog from '../components/ConfirmDialog'
import { useToast } from '../components/Toast'
import { listCampaigns, deleteCampaign } from '../lib/campaigns'
import CampaignForm from './CampaignForm'
import CampaignDetail from './CampaignDetail'

/* ── Campaign status config ──────────────────────────────── */
const CS = {
  draft:     { label: 'Rascunho',   color: '#71717a', Icon: Clock },
  scheduled: { label: 'Agendada',   color: '#3b82f6', Icon: Clock },
  running:   { label: 'Executando', color: '#3b82f6', Icon: Loader },
  completed: { label: 'Concluída',  color: '#22c55e', Icon: CheckCircle2 },
  cancelled: { label: 'Cancelada',  color: '#71717a', Icon: Ban },
  failed:    { label: 'Falhou',     color: '#ef4444', Icon: XCircle },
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

const STATUS_TABS = [
  { value: 'all', label: 'Todas' },
  { value: 'draft', label: 'Rascunho' },
  { value: 'scheduled', label: 'Agendadas' },
  { value: 'running', label: 'Ativas' },
  { value: 'completed', label: 'Concluídas' },
  { value: 'failed', label: 'Falhas' },
  { value: 'cancelled', label: 'Canceladas' },
]

function canEdit(status) { return ['draft', 'scheduled', 'cancelled', 'failed'].includes(status) }
function canDelete(status) { return status !== 'running' }

export default function Campaigns() {
  const toast = useToast()
  const campaigns = useAsync(() => listCampaigns(), [])

  const [formOpen, setFormOpen] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [detailTarget, setDetailTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [statusTab, setStatusTab] = useState('all')
  const [search, setSearch] = useState('')

  function refresh() { campaigns.refetch() }

  function openCreate() { setEditTarget(null); setFormOpen(true) }
  function openEdit(c) { setEditTarget(c); setFormOpen(true) }
  function openDetail(c) { setDetailTarget(c) }

  async function handleDelete() {
    try {
      await deleteCampaign(deleteTarget.id)
      toast.success('Campanha excluída.')
      refresh()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setDeleteTarget(null)
    }
  }

  const filtered = (campaigns.data || []).filter((c) => {
    if (statusTab !== 'all' && c.status !== statusTab) return false
    if (search) {
      const q = search.toLowerCase()
      return c.name?.toLowerCase().includes(q) || c.description?.toLowerCase().includes(q)
    }
    return true
  })

  // Sync detail target with fresh data when campaign changes
  function handleDetailChanged() {
    campaigns.refetch().then((list) => {
      if (!list) return
      if (detailTarget) {
        const updated = list.find((c) => c.id === detailTarget.id)
        if (updated) setDetailTarget(updated)
      }
    })
  }

  return (
    <>
      <PageHeader
        title="Campanhas"
        subtitle="Disparos em massa para listas de números"
        action={
          <button className="btn-primary" onClick={openCreate}>
            <Plus className="w-4 h-4" /> Nova campanha
          </button>
        }
      />

      {campaigns.loading ? (
        <LoadingState />
      ) : campaigns.error ? (
        <ErrorState error={campaigns.error} onRetry={refresh} />
      ) : (
        <div className="space-y-4 animate-fade-in">
          {/* Status tabs + search */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex gap-1 overflow-x-auto">
              {STATUS_TABS.map(({ value, label }) => (
                <button
                  key={value}
                  onClick={() => setStatusTab(value)}
                  className={`px-3 py-1.5 rounded-lg text-xs whitespace-nowrap transition ${
                    statusTab === value
                      ? 'bg-accent-soft text-accent font-medium'
                      : 'text-ink-muted hover:bg-surface-hover'
                  }`}
                >
                  {label}
                  {value === 'all' && campaigns.data?.length
                    ? ` (${campaigns.data.length})`
                    : ''}
                </button>
              ))}
            </div>
            <div className="relative sm:ml-auto sm:w-56">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-ghost pointer-events-none" />
              <input
                type="text"
                placeholder="Buscar campanha…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 !py-1.5 text-sm"
              />
            </div>
          </div>

          {/* Empty state */}
          {!filtered.length ? (
            <div className="card">
              <EmptyState
                icon={Megaphone}
                title={campaigns.data?.length ? 'Nenhuma campanha neste filtro' : 'Sem campanhas'}
                message={
                  campaigns.data?.length
                    ? 'Tente outro filtro ou busca.'
                    : 'Crie uma campanha para disparar mensagens em massa.'
                }
                action={
                  !campaigns.data?.length && (
                    <button className="btn-primary" onClick={openCreate}>
                      <Plus className="w-4 h-4" /> Nova campanha
                    </button>
                  )
                }
              />
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {filtered.map((c) => (
                <CampaignCard
                  key={c.id}
                  campaign={c}
                  onEdit={() => openEdit(c)}
                  onDetail={() => openDetail(c)}
                  onDelete={() => setDeleteTarget(c)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      <CampaignForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        campaign={editTarget}
        onSaved={refresh}
      />

      {detailTarget && (
        <CampaignDetail
          open={Boolean(detailTarget)}
          onClose={() => setDetailTarget(null)}
          campaign={detailTarget}
          onChanged={handleDetailChanged}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Excluir campanha"
        message={`Tem certeza que deseja excluir "${deleteTarget?.name}"? Todos os contatos e histórico serão removidos permanentemente.`}
        danger
      />
    </>
  )
}

/* ── Campaign Card ───────────────────────────────────────── */
function CampaignCard({ campaign: c, onEdit, onDetail, onDelete }) {
  const total = c.total_contacts || 0
  const sent = c.total_sent || 0
  const failed = c.total_failed || 0
  const pending = total - sent - failed
  const pct = total > 0 ? Math.round((sent / total) * 100) : 0
  const editable = canEdit(c.status)
  const deletable = canDelete(c.status)

  return (
    <div className="card p-4 flex flex-col gap-3 hover:border-line transition group">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink truncate">{c.name}</p>
          {c.description && (
            <p className="text-xs text-ink-ghost truncate mt-0.5">{c.description}</p>
          )}
        </div>
        <CampaignStatusBadge status={c.status} />
      </div>

      {/* Type badge */}
      <div className="flex items-center gap-2">
        <MessageTypeBadge type={c.message_type} />
        {total > 0 && (
          <span className="text-xs text-ink-ghost">{total} contato(s)</span>
        )}
      </div>

      {/* Progress bar */}
      {total > 0 && (
        <div>
          <div className="h-1.5 bg-surface-raised rounded-full overflow-hidden mb-1">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${pct}%`,
                backgroundColor: failed > 0 && sent === 0 ? '#ef4444' : '#22c55e',
              }}
            />
          </div>
          <div className="flex gap-3 text-[11px] text-ink-ghost">
            {sent > 0 && <span style={{ color: '#22c55e' }}>✓ {sent}</span>}
            {failed > 0 && <span style={{ color: '#ef4444' }}>✕ {failed}</span>}
            {pending > 0 && <span style={{ color: '#eab308' }}>◷ {pending}</span>}
            <span className="ml-auto">{pct}%</span>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-1.5 pt-1 border-t border-line">
        <button
          onClick={onDetail}
          className="btn-ghost !px-2.5 !py-1.5 text-xs flex-1 justify-center"
        >
          <Eye className="w-3.5 h-3.5" /> Detalhes
        </button>
        {editable && (
          <button onClick={onEdit} className="btn-ghost !px-2.5 !py-1.5" title="Editar">
            <Pencil className="w-3.5 h-3.5" />
          </button>
        )}
        {deletable && (
          <button
            onClick={onDelete}
            className="btn-ghost !px-2.5 !py-1.5 text-status-failed hover:bg-status-failed/10"
            title="Excluir"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  )
}
