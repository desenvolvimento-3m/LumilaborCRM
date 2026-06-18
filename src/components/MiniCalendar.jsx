import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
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

const WEEKDAYS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']

// scheduledDays: { 'yyyy-MM-dd': count }
// onSelectDay(dateObj) opcional
export default function MiniCalendar({ scheduledDays = {}, onSelectDay, selectedKey }) {
  const [cursor, setCursor] = useState(new Date())

  const monthStart = startOfMonth(cursor)
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 })
  const gridEnd = endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 })

  const days = []
  let d = gridStart
  while (d <= gridEnd) {
    days.push(d)
    d = addDays(d, 1)
  }

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium text-ink capitalize">
          {format(cursor, 'MMMM yyyy', { locale: ptBR })}
        </span>
        <div className="flex items-center gap-1">
          <button
            className="btn-ghost !p-1.5"
            onClick={() => setCursor(addMonths(cursor, -1))}
            aria-label="Mês anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            className="btn-ghost !p-1.5"
            onClick={() => setCursor(addMonths(cursor, 1))}
            aria-label="Próximo mês"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center mb-1">
        {WEEKDAYS.map((w, i) => (
          <span key={i} className="text-[10px] font-medium text-ink-ghost uppercase">
            {w}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {days.map((day) => {
          const key = format(day, 'yyyy-MM-dd')
          const count = scheduledDays[key] || 0
          const inMonth = isSameMonth(day, cursor)
          const today = isToday(day)
          const selected = selectedKey === key
          return (
            <button
              key={key}
              onClick={() => onSelectDay?.(day)}
              disabled={!onSelectDay}
              className={`relative aspect-square rounded-md text-xs flex items-center justify-center transition
                ${inMonth ? 'text-ink-muted' : 'text-ink-ghost/40'}
                ${onSelectDay ? 'hover:bg-surface-hover cursor-pointer' : 'cursor-default'}
                ${today ? 'ring-1 ring-accent/50 text-accent font-semibold' : ''}
                ${selected ? 'bg-accent-soft text-accent' : ''}`}
            >
              {format(day, 'd')}
              {count > 0 && (
                <span
                  className="absolute bottom-1 w-1 h-1 rounded-full bg-accent"
                  title={`${count} disparo(s)`}
                />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
