import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Layers, ArrowRight, ChevronDown } from 'lucide-react'
import { LoadingState, ErrorState, EmptyState } from '../../components/States'
import { useAsync } from '../../hooks/useAsync'
import { listFunnels, listStages, loadKanban } from '../../lib/crm'

export default function DashboardFunil() {
  const funnels = useAsync(() => listFunnels(), [])
  const [selectedId, setSelectedId] = useState(null)

  // Auto-select first funnel
  useEffect(() => {
    if (funnels.data?.length && !selectedId) {
      setSelectedId(funnels.data[0].id)
    }
  }, [funnels.data, selectedId])

  if (funnels.loading) return <LoadingState />
  if (funnels.error) return <ErrorState error={funnels.error} onRetry={funnels.refetch} />
  if (!funnels.data?.length) {
    return (
      <div className="card">
        <EmptyState icon={Layers} title="Sem funis" message="Crie um funil no CRM para ver a conversão." />
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Funnel selector */}
      <div className="flex items-center gap-3">
        <label className="text-sm text-ink-faint">Funil:</label>
        <div className="relative">
          <select
            value={selectedId || ''}
            onChange={(e) => setSelectedId(e.target.value)}
            className="input pr-8 text-sm appearance-none"
          >
            {funnels.data.map(f => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
          <ChevronDown className="w-4 h-4 text-ink-ghost absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
        {selectedId && (
          <Link
            to={`/crm/funnels/${selectedId}`}
            className="text-xs text-ink-faint hover:text-accent transition inline-flex items-center gap-1"
          >
            Abrir funil <ArrowRight className="w-3 h-3" />
          </Link>
        )}
      </div>

      {selectedId && <FunnelBars funnelId={selectedId} />}
    </div>
  )
}

function FunnelBars({ funnelId }) {
  const stages = useAsync(() => listStages(funnelId), [funnelId])
  const kanban = useAsync(() => loadKanban(funnelId), [funnelId])

  const bars = useMemo(() => {
    if (!stages.data || !kanban.data) return []
    const leads = kanban.data
    return stages.data.map(stage => ({
      id: stage.id,
      name: stage.name,
      color: stage.color || '#3b82f6',
      count: leads.filter(l => l.stage_id === stage.id).length,
    }))
  }, [stages.data, kanban.data])

  const maxCount = useMemo(() => Math.max(...bars.map(b => b.count), 1), [bars])

  if (stages.loading || kanban.loading) return <LoadingState />
  if (stages.error) return <ErrorState error={stages.error} onRetry={stages.refetch} />
  if (kanban.error) return <ErrorState error={kanban.error} onRetry={kanban.refetch} />

  if (!bars.length) {
    return (
      <div className="card">
        <EmptyState icon={Layers} title="Sem etapas" message="Adicione etapas ao funil para visualizar." />
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {bars.map((bar, i) => {
        const pctWidth = Math.max((bar.count / maxCount) * 100, 4)
        const prevCount = i > 0 ? bars[i - 1].count : null
        const convPct = prevCount && prevCount > 0
          ? Math.round((bar.count / prevCount) * 100)
          : null

        return (
          <div key={bar.id}>
            {convPct !== null && (
              <div className="flex items-center gap-2 mb-1.5 ml-1">
                <div className="w-px h-3 bg-line" />
                <span className="text-[11px] text-ink-ghost">{convPct}% conversão</span>
              </div>
            )}
            <div className="card p-3">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: bar.color }} />
                  <span className="text-sm font-medium text-ink">{bar.name}</span>
                </div>
                <span className="text-sm font-semibold text-ink tabular-nums">{bar.count}</span>
              </div>
              <div className="w-full h-2.5 bg-surface-raised rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${pctWidth}%`, backgroundColor: bar.color }}
                />
              </div>
            </div>
          </div>
        )
      })}

      {/* Total leads */}
      <div className="flex items-center justify-between px-1 pt-1">
        <span className="text-xs text-ink-ghost">Total de leads no funil</span>
        <span className="text-sm font-semibold text-ink tabular-nums">
          {bars.reduce((s, b) => s + b.count, 0)}
        </span>
      </div>
    </div>
  )
}
