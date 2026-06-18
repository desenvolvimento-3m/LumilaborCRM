import { Loader2, Inbox, AlertCircle } from 'lucide-react'

export function LoadingState({ label = 'Carregando…' }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-ink-faint gap-3">
      <Loader2 className="w-6 h-6 animate-spin text-accent" />
      <span className="text-sm">{label}</span>
    </div>
  )
}

export function EmptyState({ icon: Icon = Inbox, title, message, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center animate-fade-in">
      <div className="w-12 h-12 rounded-xl bg-surface-raised border border-line flex items-center justify-center mb-4">
        <Icon className="w-5 h-5 text-ink-faint" />
      </div>
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {message && <p className="text-sm text-ink-faint mt-1 max-w-sm">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry }) {
  const msg = error?.message || 'Ocorreu um erro ao carregar os dados.'
  const hint = /Failed to fetch|NetworkError/i.test(msg)
    ? 'Verifique sua conexão e se a VITE_SUPABASE_ANON_KEY no .env está correta.'
    : null
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center animate-fade-in">
      <div className="w-12 h-12 rounded-xl bg-status-failed/10 flex items-center justify-center mb-4">
        <AlertCircle className="w-5 h-5 text-status-failed" />
      </div>
      <h3 className="text-sm font-semibold text-ink">Não foi possível carregar</h3>
      <p className="text-sm text-ink-faint mt-1 max-w-md break-words">{msg}</p>
      {hint && <p className="text-xs text-ink-ghost mt-2 max-w-md">{hint}</p>}
      {onRetry && (
        <button className="btn-secondary mt-4" onClick={onRetry}>
          Tentar novamente
        </button>
      )}
    </div>
  )
}
