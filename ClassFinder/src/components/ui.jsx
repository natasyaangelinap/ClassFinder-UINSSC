import { cloneElement, createContext, isValidElement, useCallback, useContext, useEffect, useId, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, CircleHelp, Loader2, X } from 'lucide-react'
import { REPORT_STATUS } from '../lib/constants.js'

export function Spinner({ label = 'Memuat…' }) {
  return (
    <span className="spinner" role="status" aria-live="polite">
      <Loader2 className="spin" size={18} aria-hidden="true" /> {label}
    </span>
  )
}

export function FullScreenLoader({ label = 'Memuat ClassFinder…' }) {
  return (
    <div className="fullscreen-center" data-testid="fullscreen-loader">
      <Spinner label={label} />
    </div>
  )
}

export function SkeletonRows({ rows = 6 }) {
  return (
    <div className="skeleton-list" aria-busy="true" aria-label="Memuat data" role="status">
      {Array.from({ length: rows }, (_, i) => <div className="skeleton-row" key={i} />)}
    </div>
  )
}

export function Empty({ icon: Icon = CircleHelp, title, children }) {
  return (
    <div className="empty">
      <Icon aria-hidden="true" />
      <b>{title}</b>
      {children && <span>{children}</span>}
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="error-state" role="alert">
      <AlertCircle aria-hidden="true" />
      <b>Data tidak dapat dimuat</b>
      <span>{message}</span>
      {onRetry && <button type="button" className="outline" onClick={onRetry}>Coba lagi</button>}
    </div>
  )
}

export function Notice({ tone = 'info', children, onClose }) {
  const Icon = tone === 'success' ? CheckCircle2 : AlertCircle
  return (
    <div className={`notice notice-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon size={18} aria-hidden="true" />
      <span>{children}</span>
      {onClose && <button type="button" className="icon-btn" aria-label="Tutup pemberitahuan" onClick={onClose}><X size={16} /></button>}
    </div>
  )
}

export function StatusBadge({ status }) {
  const meta = REPORT_STATUS[status] || { label: status, tone: 'pending' }
  return <span className={`status ${meta.tone}`}>{meta.label}</span>
}

export function Field({ label, error, hint, children, className = '' }) {
  const id = useId()
  const control = isValidElement(children)
    ? cloneElement(children, {
        id,
        'aria-invalid': error ? 'true' : undefined,
        'aria-describedby': error ? `${id}-err` : hint ? `${id}-hint` : undefined,
      })
    : children
  return (
    <div className={`field ${error ? 'has-error' : ''} ${className}`}>
      <label htmlFor={id}>{label}</label>
      {control}
      {hint && !error && <small id={`${id}-hint`} className="field-hint">{hint}</small>}
      {error && <small id={`${id}-err`} className="field-error" role="alert">{error}</small>}
    </div>
  )
}

export function Modal({ title, onClose, children, wide = false }) {
  const ref = useRef(null)
  const titleId = useId()
  useEffect(() => {
    const prev = document.activeElement
    const first = ref.current?.querySelector('input,select,textarea,button:not(.modal-x)')
    ;(first || ref.current)?.focus()
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    document.body.classList.add('modal-open')
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.classList.remove('modal-open')
      prev?.focus?.()
    }
  }, [onClose])
  return (
    <div className="modal-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId} ref={ref} tabIndex={-1}>
        <div className="modal-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="icon-btn modal-x" aria-label="Tutup dialog" onClick={onClose}><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function ConfirmDialog({ title, children, confirmLabel = 'Hapus', busy, onConfirm, onCancel }) {
  return (
    <Modal title={title} onClose={busy ? () => {} : onCancel}>
      <div className="modal-body">{children}</div>
      <div className="modal-actions">
        <button type="button" className="outline" onClick={onCancel} disabled={busy}>Batal</button>
        <button type="button" className="danger" onClick={onConfirm} disabled={busy}>{busy ? 'Memproses…' : confirmLabel}</button>
      </div>
    </Modal>
  )
}

const ToastContext = createContext(() => {})
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const push = useCallback((message, tone = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    setToasts((t) => [...t.slice(-2), { id, message, tone }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500)
  }, [])
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.tone}`} role="status">
            {t.tone === 'success' ? <CheckCircle2 size={17} aria-hidden="true" /> : <AlertCircle size={17} aria-hidden="true" />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
