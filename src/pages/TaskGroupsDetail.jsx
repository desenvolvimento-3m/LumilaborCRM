import { useAsync } from '../hooks/useAsync'
import { listTaskGroups } from '../lib/queries'
import { StatusBadge } from '../components/Badges'
import { fmtDateTime } from '../lib/format'
import { Loader2 } from 'lucide-react'

export default function TaskGroupsDetail({ taskId }) {
  const { data, loading, error } = useAsync(() => listTaskGroups(taskId), [taskId])

  if (loading)
    return (
      <div className="flex items-center gap-2 text-xs text-ink-faint py-2">
        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Carregando status por grupo…
      </div>
    )
  if (error) return <p className="text-xs text-status-failed py-2">{error.message}</p>
  if (!data?.length) return <p className="text-xs text-ink-ghost py-2">Sem grupos vinculados.</p>

  return (
    <ul className="space-y-1.5">
      {data.map((row) => (
        <li
          key={row.groups.id}
          className="flex items-center justify-between gap-3 bg-base/40 rounded-lg px-3 py-2 border border-line-soft"
        >
          <div className="min-w-0">
            <p className="text-sm text-ink truncate">{row.groups.name}</p>
            {row.sent_at && (
              <p className="text-[11px] text-ink-ghost">Enviado {fmtDateTime(row.sent_at)}</p>
            )}
            {row.error_message && (
              <p className="text-[11px] text-status-failed">{row.error_message}</p>
            )}
          </div>
          <StatusBadge status={row.status} />
        </li>
      ))}
    </ul>
  )
}
