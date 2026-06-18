import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react'
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  addDays,
  addMonths,
  format,
  isSameMonth,
  isToday,
} from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { PageHeader } from '../components/PageHeader'
import { LoadingState, ErrorState, EmptyState } from '../components/States'
import { StatusBadge, MessageTypeBadge } from '../components/Badges'
import { useAsync } from '../hooks/useAsync'
import { listTasks } from '../lib/queries'
import { dayKey, fmtTime } from '../lib/format'
import { TASK_STATUS } from '../lib/constants'

const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

export default function Calendar() {
  const { data: tasks, loading, error, refetch } = useAsync(() => listTasks(), [])
  const [cursor, setCursor] = useState(new Date())
  const [selected, setSelected] = useState(format(new Date(), 'yyyy-MM-dd'))

  // Agrupa tasks por dia
  const byDay = useMemo(() => {
    const map = {}
    ;(tasks || []).forEach((t) => {
      const k = dayKey(t.scheduled_at)
      ;(map[k] ||= []).push(t)
    })
    return map
  }, [tasks])

  const monthStart = startOfMonth(cursor)
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 })
  const gridEnd = endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 })
  const days = []
  let d = gridStart
  while (d <= gridEnd) {
    days.push(d)
    d = addDays(d, 1)
  }

  const selectedTasks = (byDay[selected] || []).sort(
    (a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at)
  )

  return (
    <>
      <PageHeader title="Calendário" subtitle="Visão mensal dos disparos agendados" />

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <div className="grid lg:grid-cols-3 gap-6 animate-fade-in">
          {/* Grade do mês */}
          <div className="lg:col-span-2 card p-4">
            <div className="flex items-center justify-between mb-4">
              <span className="text-base font-medium text-ink capitalize">
                {format(cursor, 'MMMM yyyy', { locale: ptBR })}
              </span>
              <div className="flex items-center gap-1">
                <button className="btn-ghost !p-2" onClick={() => setCursor(addMonths(cursor, -1))}>
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  className="btn-secondary !py-1.5 text-xs"
                  onClick={() => setCursor(new Date())}
                >
                  Hoje
                </button>
                <button className="btn-ghost !p-2" onClick={() => setCursor(addMonths(cursor, 1))}>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 mb-1">
              {WEEKDAYS.map((w) => (
                <span
                  key={w}
                  className="text-[10px] font-medium text-ink-ghost uppercase text-center py-1"
                >
                  {w}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {days.map((day) => {
                const key = format(day, 'yyyy-MM-dd')
                const dayTasks = byDay[key] || []
                const inMonth = isSameMonth(day, cursor)
                const today = isToday(day)
                const isSel = selected === key
                // até 4 bolinhas coloridas por status
                const statuses = dayTasks.slice(0, 4)
                return (
                  <button
                    key={key}
                    onClick={() => setSelected(key)}
                    className={`min-h-[60px] sm:min-h-[76px] rounded-lg border p-1.5 text-left flex flex-col transition
                      ${
                        isSel
                          ? 'border-accent/60 bg-accent-soft'
                          : 'border-line-soft hover:border-line hover:bg-surface-hover'
                      }
                      ${!inMonth ? 'opacity-40' : ''}`}
                  >
                    <span
                      className={`text-xs ${
                        today ? 'text-accent font-semibold' : 'text-ink-muted'
                      }`}
                    >
                      {format(day, 'd')}
                    </span>
                    {dayTasks.length > 0 && (
                      <div className="mt-auto flex flex-wrap gap-1">
                        {statuses.map((t, i) => (
                          <span
                            key={i}
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: TASK_STATUS[t.status]?.color }}
                          />
                        ))}
                        {dayTasks.length > 4 && (
                          <span className="text-[9px] text-ink-ghost leading-none">
                            +{dayTasks.length - 4}
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                )
              })}
            </div>

            {/* Legenda */}
            <div className="flex flex-wrap gap-3 mt-4 pt-3 border-t border-line-soft">
              {Object.values(TASK_STATUS).map((s) => (
                <span key={s.value} className="flex items-center gap-1.5 text-[11px] text-ink-faint">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
                  {s.label}
                </span>
              ))}
            </div>
          </div>

          {/* Painel do dia selecionado */}
          <div>
            <h2 className="text-sm font-semibold text-ink mb-3 capitalize">
              {format(new Date(selected + 'T12:00:00'), "EEEE, dd 'de' MMMM", { locale: ptBR })}
            </h2>
            {selectedTasks.length === 0 ? (
              <div className="card">
                <EmptyState
                  icon={CalendarDays}
                  title="Nenhum disparo"
                  message="Não há disparos agendados para este dia."
                />
              </div>
            ) : (
              <div className="space-y-2">
                {selectedTasks.map((t) => (
                  <div key={t.id} className="card p-3">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-sm font-medium text-ink tabular-nums">
                        {fmtTime(t.scheduled_at)}
                      </span>
                      <StatusBadge status={t.status} />
                    </div>
                    <div className="mb-1.5">
                      <MessageTypeBadge type={t.message_type} />
                    </div>
                    <p className="text-sm text-ink-muted truncate">
                      {t.message_type === 'poll'
                        ? t.poll_question
                        : t.content || <span className="text-ink-ghost italic">sem texto</span>}
                    </p>
                    {t.group_names?.length > 0 && (
                      <p className="text-[11px] text-ink-ghost mt-1.5 truncate">
                        → {t.group_names.join(', ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
