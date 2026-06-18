import { createContext, useCallback, useContext, useState } from 'react'
import { CheckCircle2, XCircle, Info, X } from 'lucide-react'

const ToastContext = createContext(null)

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast precisa estar dentro de <ToastProvider>')
  return ctx
}

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
}
const TONE = {
  success: 'text-accent',
  error: 'text-status-failed',
  info: 'text-status-sending',
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => {
    setToasts((t) => t.filter((x) => x.id !== id))
  }, [])

  const push = useCallback(
    (message, type = 'info', ttl = 3800) => {
      const id = crypto.randomUUID()
      setToasts((t) => [...t, { id, message, type }])
      if (ttl) setTimeout(() => dismiss(id), ttl)
    },
    [dismiss]
  )

  const toast = {
    success: (m) => push(m, 'success'),
    error: (m) => push(m, 'error'),
    info: (m) => push(m, 'info'),
  }

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 w-[min(92vw,360px)]">
        {toasts.map((t) => {
          const Icon = ICONS[t.type]
          return (
            <div
              key={t.id}
              className="card shadow-pop px-4 py-3 flex items-start gap-3 animate-slide-in"
            >
              <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${TONE[t.type]}`} />
              <p className="text-sm text-ink flex-1 leading-snug">{t.message}</p>
              <button
                onClick={() => dismiss(t.id)}
                className="text-ink-faint hover:text-ink transition shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}
