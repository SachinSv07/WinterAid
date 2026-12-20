import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'

interface Props { open: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; locked?: boolean }

export default function Modal({ open, title, onClose, children, footer, locked }: Props) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && !locked && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, locked, onClose])
  if (!open) return null
  return (
    <div className="vp-modal-wrap">
      <div className="vp-backdrop" onClick={() => !locked && onClose()} />
      <div className="vp-modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="vp-modal-head">
          <h2>{title}</h2>
          <button className="vp-icon-btn" onClick={onClose} disabled={locked} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="vp-modal-body">{children}</div>
        {footer && <div className="vp-modal-foot">{footer}</div>}
      </div>
    </div>
  )
}
