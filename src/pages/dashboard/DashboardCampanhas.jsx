import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Megaphone,
  PlayCircle,
  CheckCircle2,
  UsersRound,
  ArrowRight,
} from 'lucide-react'
import { LoadingState, ErrorState, EmptyState } from '../../components/States'
import { useAsync } from '../../hooks/useAsync'
import { listCampaigns } from '../../lib/campaigns'
import StatCard from './StatCard'

const STATUS_COLORS = {
  draft: 'text-ink-faint',
  scheduled: 'text-status-pending',
  running: 'text-status-sending',
  completed: 'text-accent',
  cancelled: 'text-ink-ghost',
  failed: 'text-status-failed',
}

const STATUS_LABELS = {
  draft: 'Rascunho',
  scheduled: 'Agendada',
  running: 'Enviando',
  completed: 'Concluída',
  cancelled: 'Cancelada',
  failed: 'Falhou',
}

export default function DashboardCampanhas() {
  const campaigns = useAsync(() => listCampaigns(), [])

  const stats = useMemo(() => {
    const all = campaigns.data || []
    return {
      total: all.length,
      running: all.filter(c => c.status === 'running').length,
      completed: all.filter(c => c.status === 'completed').length,
      reached: all.reduce((s, c) => s + (c.total_sent || 0), 0),
    }
  }, [campaigns.data])

  if (campaigns.loading) return <LoadingState />
  if (campaigns.error) return <ErrorState error={campaigns.error} onRetry={campaigns.refetch} />

  const recent = (campaigns.data || []).slice(0, 6)

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon={Megaphone} label="Total campanhas" value={stats.total} tone="accent" to="/campaigns" />
        <StatCard icon={PlayCircle} label="Em execução" value={stats.running} tone="sending" to="/campaigns" />
        <StatCard icon={CheckCircle2} label="Concluídas" value={stats.completed} tone="accent" to="/campaigns" />
        <StatCard icon={UsersRound} label="Contatos alcançados" value={stats.reached} tone="pending" to="/campaigns" />
      </div>

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-ink">Campanhas recentes</h2>
          <Link to="/campaigns" className="text-xs text-ink-faint hover:text-accent transition inline-flex items-center gap-1">
            Ver todas <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {!recent.length ? (
          <div className="card">
            <EmptyState icon={Megaphone} title="Sem campanhas" message="Crie sua primeira campanha para começar." />
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recent.map(c => <CampaignMiniCard key={c.id} campaign={c} />)}
          </div>
        )}
      </section>
    </div>
  )
}

function CampaignMiniCard({ campaign: c }) {
  const total = c.total_contacts || 0
  const sent = c.total_sent || 0
  const pct = total > 0 ? Math.round((sent / total) * 100) : 0

  return (
    <Link to="/campaigns" className="card p-4 hover:border-line transition block">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-medium text-ink truncate">{c.name}</h3>
        <span className={`text-[11px] font-medium ${STATUS_COLORS[c.status] || 'text-ink-faint'}`}>
          {STATUS_LABELS[c.status] || c.status}
        </span>
      </div>
      <div className="w-full h-1.5 bg-surface-raised rounded-full overflow-hidden">
        <div
          className="h-full bg-accent rounded-full transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="flex items-center justify-between mt-1.5">
        <span className="text-[11px] text-ink-ghost">{sent}/{total} enviados</span>
        <span className="text-[11px] text-ink-faint font-medium tabular-nums">{pct}%</span>
      </div>
    </Link>
  )
}
