import Modal from '../components/Modal'
import { useAsync } from '../hooks/useAsync'
import { listTasksForGroup } from '../lib/queries'
import { StatusBadge, MessageTypeBadge } from '../components/Badges'
import { LoadingState, EmptyState, ErrorState } from '../components/States'
import { fmtDateTime } from '../lib/format'
import { History } from 'lucide-react'

export default function GroupHistory({ open, onClose, group }) {
  const { data, loading, error, refetch } = useAsync(
    () => (group ? listTasksForGroup(group.id) : Promise.resolve([])),
    [group?.id, open]
  )

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={group?.name}
      subtitle="Histórico de disparos enviados para este grupo"
    >
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data?.length ? (
        <EmptyState
          icon={History}
          title="Nenhum disparo ainda"
          message="As tasks vinculadas a este grupo aparecerão aqui."
        />
      ) : (
        <ul className="divide-y divide-line-soft -my-1">
          {data.map((row, i) => (
            <li key={i} className="py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <MessageTypeBadge type={row.tasks?.message_type} />
                  <span className="text-xs text-ink-faint">
                    {fmtDateTime(row.tasks?.scheduled_at)}
                  </span>
                </div>
                <p className="text-sm text-ink-muted truncate">
                  {row.tasks?.content || <span className="text-ink-ghost italic">sem texto</span>}
                </p>
                {row.error_message && (
                  <p className="text-xs text-status-failed mt-1">{row.error_message}</p>
                )}
              </div>
              <StatusBadge status={row.status} />
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}
