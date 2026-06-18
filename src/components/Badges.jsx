import {
  Clock,
  Loader,
  CheckCircle2,
  XCircle,
  Ban,
  MessageSquare,
  Image,
  Video,
  Mic,
  FileText,
  BarChart3,
} from 'lucide-react'
import { TASK_STATUS, MESSAGE_TYPES } from '../lib/constants'

const STATUS_ICONS = {
  pending: Clock,
  sending: Loader,
  sent: CheckCircle2,
  failed: XCircle,
  cancelled: Ban,
}

export function StatusBadge({ status, size = 'sm' }) {
  const cfg = TASK_STATUS[status]
  if (!cfg) return null
  const Icon = STATUS_ICONS[status]
  const pad = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm'
  return (
    <span
      className={`chip ${pad}`}
      style={{
        color: cfg.color,
        backgroundColor: `${cfg.color}1a`,
        boxShadow: `inset 0 0 0 1px ${cfg.color}33`,
      }}
    >
      <Icon className={`w-3 h-3 ${status === 'sending' ? 'animate-spin' : ''}`} />
      {cfg.label}
    </span>
  )
}

const TYPE_ICONS = {
  MessageSquare,
  Image,
  Video,
  Mic,
  FileText,
  BarChart3,
}

export function MessageTypeIcon({ type, className = 'w-4 h-4' }) {
  const cfg = MESSAGE_TYPES[type]
  const Icon = TYPE_ICONS[cfg?.icon] || MessageSquare
  return <Icon className={className} />
}

export function MessageTypeBadge({ type }) {
  const cfg = MESSAGE_TYPES[type]
  if (!cfg) return null
  return (
    <span className="chip px-2 py-0.5 text-xs bg-surface-raised text-ink-muted border border-line">
      <MessageTypeIcon type={type} className="w-3 h-3" />
      {cfg.label}
    </span>
  )
}
