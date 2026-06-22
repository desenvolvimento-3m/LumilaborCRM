import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Users,
  CalendarClock,
  CalendarRange,
  AlertTriangle,
  ArrowRight,
  Send,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { LoadingState, ErrorState, EmptyState } from '../components/States'
import { StatusBadge, MessageTypeBadge } from '../components/Badges'
import { useAsync } from '../hooks/useAsync'
import { listGroups, listTasks, listUpcomingTasks } from '../lib/queries'
import { fmtRelative, fmtTime, isDateToday, isDateThisWeek, dayKey } from '../lib/format'
import MiniCalendar from '../components/MiniCalendar'

export default function Dashboard() {
  const groups = useAsync(() => listGroups(), [])
  const tasks = useAsync(() => listTasks(), [])
  const upcoming = useAsync(() => listUpcomingTasks(), [])

  const loading = groups.loading || tasks.loading || upcoming.loading
  const error = groups.error || tasks.error || upcoming.error

  const stats = useMemo(() => {
    const activeGroups = (groups.data || []).filter((g) => g.active).length
    const up = upcoming.data || []
    const all = tasks.data || []
    return {
      activeGroups,
      today: up.filter((t) => isDateToday(t.scheduled_at)).length,
      week: up.filter((t) => isDateThisWeek(t.scheduled_at)).length,
      failed: all.filter((t) => t.status === 'failed').length,
    }
  }, [groups.data, tasks.data, upcoming.data])

  // Dias (yyyy-MM-dd) com disparos agendados, para o mini-calendário
  const scheduledDays = useMemo(() => {
    const map = {}
    ;(upcoming.data || []).forEach((t) => {
      const k = dayKey(t.scheduled_at)
      map[k] = (map[k] || 0) + 1
    })
    return map
  }, [upcoming.data])

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="Visão geral dos seus disparos no WhatsApp"
        action={
          <Link to="/tasks" className="btn-primary">
            <Send className="w-4 h-4" />
            Novo disparo
          </Link>
        }
      />

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState error={error} onRetry={() => { groups.refetch(); tasks.refetch(); upcoming.refetch() }} />
      ) : (
        <div className="space-y-6 animate-fade-in">
          {/* Cards de resumo */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard
              icon={Users}
              label="Grupos ativos"
              value={stats.activeGroups}
              tone="accent"
              to="/groups"
            />
            <StatCard
              icon={CalendarClock}
              label="Pendentes hoje"
              value={stats.today}
              tone="pending"
              to="/tasks"
            />
            <StatCard
              icon={CalendarRange}
              label="Próximos 7 dias"
              value={stats.week}
              tone="sending"
              to="/calendar"
            />
            <StatCard
              icon={AlertTriangle}
              label="Com falha"
              value={stats.failed}
              tone="failed"
              to="/tasks"
            />
          </div>

          <div className="grid lg:grid-cols-3 gap-4 lg:gap-6">
            {/* Timeline */}
            <section className="lg:col-span-2">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-ink">Próximos disparos</h2>
                <Link
                  to="/tasks"
                  className="text-xs text-ink-faint hover:text-accent transition inline-flex items-center gap-1"
                >
                  Ver todos <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              {!upcoming.data?.length ? (
                <div className="card">
                  <EmptyState
                    icon={CalendarClock}
                    title="Nada agendado"
                    message="Você não tem disparos pendentes futuros."
                  />
                </div>
              ) : (
                <ol className="relative border-l border-line ml-2 space-y-4">
                  {upcoming.data.slice(0, 8).map((t) => (
                    <li key={t.id} className="ml-4 sm:ml-5">
                      <span className="absolute -left-[6.5px] mt-1.5 w-3 h-3 rounded-full bg-accent ring-4 ring-base" />
                      <div className="card p-3.5 hover:border-line transition">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-2">
                            <MessageTypeBadge type={t.message_type} />
                            <span className="text-xs text-ink-faint">
                              {fmtTime(t.scheduled_at)} · {fmtRelative(t.scheduled_at)}
                            </span>
                          </div>
                          <StatusBadge status={t.status} />
                        </div>
                        <p className="text-sm text-ink-muted truncate">
                          {t.message_type === 'poll'
                            ? t.poll_question
                            : t.content || (
                                <span className="text-ink-ghost italic">sem texto</span>
                              )}
                        </p>
                        {t.group_names?.length > 0 && (
                          <p className="text-[11px] text-ink-ghost mt-1.5 truncate">
                            → {t.group_names.join(', ')}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            {/* Mini calendário */}
            <section>
              <h2 className="text-sm font-semibold text-ink mb-3">Calendário</h2>
              <MiniCalendar scheduledDays={scheduledDays} />
              <Link
                to="/calendar"
                className="btn-secondary w-full mt-3 justify-center text-xs"
              >
                Abrir calendário completo
              </Link>
            </section>
          </div>
        </div>
      )}
    </>
  )
}

const TONES = {
  accent: 'text-accent bg-accent-soft',
  pending: 'text-status-pending bg-status-pending/10',
  sending: 'text-status-sending bg-status-sending/10',
  failed: 'text-status-failed bg-status-failed/10',
}

function StatCard({ icon: Icon, label, value, tone, to }) {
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
