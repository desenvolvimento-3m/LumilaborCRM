import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  MessageCircle,
  UserPlus,
  MessagesSquare,
  AlertCircle,
  ArrowRight,
} from 'lucide-react'
import { LoadingState, ErrorState, EmptyState } from '../../components/States'
import { useAsync } from '../../hooks/useAsync'
import { getDailyConversationStats } from '../../lib/aiAgents'
import { fmtTime } from '../../lib/format'
import StatCard from './StatCard'

const CONV_STATUS = {
  active: { label: 'Ativo', cls: 'text-accent bg-accent-soft' },
  waiting: { label: 'Aguardando', cls: 'text-status-pending bg-status-pending/10' },
  escalated: { label: 'Escalado', cls: 'text-status-failed bg-status-failed/10' },
  closed: { label: 'Encerrado', cls: 'text-ink-faint bg-surface-raised' },
}

export default function DashboardAtendimentos() {
  const data = useAsync(() => getDailyConversationStats(), [])

  const stats = useMemo(() => {
    if (!data.data) return { convs: 0, newContacts: 0, messages: 0, escalated: 0 }
    return {
      convs: data.data.conversations.length,
      newContacts: data.data.newContacts,
      messages: data.data.totalMessages,
      escalated: data.data.escalated,
    }
  }, [data.data])

  if (data.loading) return <LoadingState />
  if (data.error) return <ErrorState error={data.error} onRetry={data.refetch} />

  const conversations = data.data?.conversations || []
  const recent = conversations.slice(0, 10)

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon={MessageCircle} label="Conversas hoje" value={stats.convs} tone="accent" to="/ai-agents" />
        <StatCard icon={UserPlus} label="Novos contatos" value={stats.newContacts} tone="sending" />
        <StatCard icon={MessagesSquare} label="Mensagens trocadas" value={stats.messages} tone="pending" />
        <StatCard icon={AlertCircle} label="Escalados" value={stats.escalated} tone="failed" />
      </div>

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-ink">Conversas de hoje</h2>
          <Link to="/ai-agents" className="text-xs text-ink-faint hover:text-accent transition inline-flex items-center gap-1">
            Ver agentes <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {!recent.length ? (
          <div className="card">
            <EmptyState icon={MessageCircle} title="Sem conversas hoje" message="Nenhuma conversa registrada hoje." />
          </div>
        ) : (
          <div className="space-y-2">
            {recent.map(c => (
              <Link
                key={c.id}
                to={`/ai-agents/${c.agent_id}`}
                className="card p-3.5 hover:border-line transition flex items-center gap-3"
              >
                <div className="w-9 h-9 rounded-full bg-accent-soft flex items-center justify-center shrink-0">
                  <MessageCircle className="w-4 h-4 text-accent" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-ink truncate">
                      {c.contact_name || c.phone || '—'}
                    </span>
                    {c.status && CONV_STATUS[c.status] && (
                      <span className={`chip px-1.5 py-0.5 text-[10px] ${CONV_STATUS[c.status].cls}`}>
                        {CONV_STATUS[c.status].label}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-ink-ghost truncate">
                    {c.agent_name} · {c.message_count || 0} msgs
                    {c.last_message_at && ` · ${fmtTime(c.last_message_at)}`}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
