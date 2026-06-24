import { useEffect, useLayoutEffect } from 'react'
import { X } from 'lucide-react'

export default function Modal({ open, onClose, title, subtitle, children, footer, size = 'md' }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  useLayoutEffect(() => {
    if (!open) return
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [open])

  if (!open) return null

  const widths = {
    sm: 'max-w-md',
    md: 'max-w-xl',
    lg: 'max-w-2xl',
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:p-8">
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
      />
      <div
        className={`relative w-full ${widths[size]} my-auto card shadow-pop animate-scale-in`}
        role="dialog"
        aria-modal="true"
      >
        <header className="flex items-start justify-between gap-4 px-5 py-4 border-b border-line">
          <div>
            <h2 className="text-base font-semibold text-ink">{title}</h2>
            {subtitle && <p className="text-xs text-ink-faint mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="btn-ghost -mr-1.5 -mt-1 !px-2 !py-1.5">
            <X className="w-4 h-4" />
          </button>
        </header>
        <div className="px-5 py-4 max-h-[60vh] sm:max-h-[70vh] overflow-y-auto">{children}</div>
        {footer && (
          <footer className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 px-5 py-3.5 border-t border-line bg-surface-raised/40 rounded-b-xl [&>*]:w-full [&>*]:sm:w-auto">
            {footer}
          </footer>
        )}
      </div>
    </div>
  )
}
