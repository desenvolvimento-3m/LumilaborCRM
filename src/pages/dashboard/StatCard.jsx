import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'

export const TONES = {
  accent: 'text-accent bg-accent-soft',
  pending: 'text-status-pending bg-status-pending/10',
  sending: 'text-status-sending bg-status-sending/10',
  failed: 'text-status-failed bg-status-failed/10',
}

export default function StatCard({ icon: Icon, label, value, tone, to }) {
  const inner = (
    <div className="card p-3 sm:p-4 hover:border-line transition group">
      <div className="flex items-center justify-between">
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${TONES[tone]}`}>
          <Icon className="w-4 h-4" />
        </div>
        <ArrowRight className="w-4 h-4 text-ink-ghost opacity-0 group-hover:opacity-100 transition" />
      </div>
      <p className="text-xl sm:text-2xl font-semibold text-ink mt-3 tabular-nums">{value}</p>
      <p className="text-xs text-ink-faint mt-0.5">{label}</p>
    </div>
  )
  return to ? <Link to={to}>{inner}</Link> : inner
}
