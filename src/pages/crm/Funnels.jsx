import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Layers, Plus, Pencil, Trash2, Users, GitBranch, ChevronRight, Share2 } from 'lucide-react'
import { PageHeader } from '../../components/PageHeader'
import { LoadingState, ErrorState, EmptyState } from '../../components/States'
import { useAsync } from '../../hooks/useAsync'
import ConfirmDialog from '../../components/ConfirmDialog'
import { useToast } from '../../components/Toast'
import { listFunnels, deleteFunnel } from '../../lib/crm'
import FunnelForm from './FunnelForm'
import ShareModal from '../sharing/ShareModal'

export default function Funnels() {
  const toast = useToast()
  const navigate = useNavigate()
  const funnels = useAsync(() => listFunnels(), [])

  const [formOpen, setFormOpen] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [shareTarget, setShareTarget] = useState(null)

  function refresh() { funnels.refetch() }
  function openCreate() { setEditTarget(null); setFormOpen(true) }
  function openEdit(f) { setEditTarget(f); setFormOpen(true) }

  async function handleDelete() {
    try {
      await deleteFunnel(deleteTarget.id)
      toast.success('Funil excluído.')
      refresh()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setDeleteTarget(null)
    }
  }

  const data = funnels.data || []

  return (
    <>
      <PageHeader
        title="Funis"
        subtitle="Acompanhe seus leads em funis de vendas personalizados"
        action={
          <button className="btn-primary" onClick={openCreate}>
            <Plus className="w-4 h-4" /> Novo funil
          </button>
        }
      />

      {funnels.loading ? (
        <LoadingState />
      ) : funnels.error ? (
        <ErrorState error={funnels.error} onRetry={refresh} />
      ) : data.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Layers}
            title="Nenhum funil criado"
            message="Crie seu primeiro funil de vendas para organizar seus leads."
            action={
              <button className="btn-primary" onClick={openCreate}>
                <Plus className="w-4 h-4" /> Novo funil
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4 animate-fade-in">
          {data.map(f => (
            <FunnelCard
              key={f.id}
              funnel={f}
              onClick={() => navigate(`/crm/funnels/${f.id}`)}
              onEdit={e => { e.stopPropagation(); openEdit(f) }}
              onDelete={e => { e.stopPropagation(); setDeleteTarget(f) }}
              onShare={e => { e.stopPropagation(); setShareTarget(f) }}
            />
          ))}
        </div>
      )}

      <FunnelForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        funnel={editTarget}
        onSaved={refresh}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Excluir funil"
        message={`Excluir "${deleteTarget?.name}"? Todas as etapas e membros do funil serão removidos. As pessoas não serão afetadas.`}
        danger
      />

      <ShareModal
        open={Boolean(shareTarget)}
        onClose={() => setShareTarget(null)}
        resource="funnel"
        funnelId={shareTarget?.id}
        resourceName={shareTarget?.name}
      />
    </>
  )
}

function FunnelCard({ funnel: f, onClick, onEdit, onDelete, onShare }) {
  return (
    <div
      className={`card p-4 flex flex-col gap-4 cursor-pointer hover:border-line transition group ${f._shared ? 'ring-1 ring-blue-500/30 shadow-[0_0_8px_rgba(59,130,246,0.15)]' : ''}`}
      onClick={onClick}
    >
      {/* Header */}
      <div className="flex items-start gap-3">
        <span
          className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center"
          style={{ backgroundColor: `${f.color}22`, border: `1.5px solid ${f.color}44` }}
        >
          <Layers className="w-5 h-5" style={{ color: f.color }} />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-ink truncate">{f.name}</p>
          {f.description && (
            <p className="text-xs text-ink-ghost truncate mt-0.5">{f.description}</p>
          )}
        </div>
        <ChevronRight className="w-4 h-4 text-ink-ghost opacity-0 group-hover:opacity-100 transition shrink-0" />
      </div>

      {/* Stats */}
      <div className="flex gap-4">
        <div className="flex items-center gap-1.5 text-xs text-ink-muted">
          <Users className="w-3.5 h-3.5 text-ink-ghost" />
          <span><span className="font-semibold text-ink">{f.total_leads ?? 0}</span> leads</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-ink-muted">
          <GitBranch className="w-3.5 h-3.5 text-ink-ghost" />
          <span><span className="font-semibold text-ink">{f.total_stages ?? 0}</span> etapas</span>
        </div>
      </div>

      {/* Actions */}
      <div
        className="flex items-center gap-1.5 pt-3 border-t border-line"
        onClick={e => e.stopPropagation()}
      >
        <button
          className="btn-ghost !px-2.5 !py-1.5 text-xs flex-1 justify-center"
          onClick={onClick}
        >
          Abrir kanban
        </button>
        <button className="btn-ghost !px-2.5 !py-1.5" title="Compartilhar" onClick={onShare}>
          <Share2 className="w-3.5 h-3.5" />
        </button>
        <button className="btn-ghost !px-2.5 !py-1.5" title="Editar" onClick={onEdit}>
          <Pencil className="w-3.5 h-3.5" />
        </button>
        <button
          className="btn-ghost !px-2.5 !py-1.5 text-status-failed hover:bg-status-failed/10"
          title="Excluir"
          onClick={onDelete}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}
