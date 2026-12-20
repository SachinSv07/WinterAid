import type { LucideIcon } from 'lucide-react'
import { AlertTriangle, Inbox, Loader2 } from 'lucide-react'
import type { ReactNode } from 'react'

export function EmptyState({ icon: Icon = Inbox, title, text, action }: { icon?: LucideIcon; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="vp-empty">
      <span className="vp-empty-icon"><Icon size={22} /></span>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  )
}

export function LoadingBlock({ label = 'Loading…' }: { label?: string }) {
  return <div className="vp-empty" role="status"><Loader2 size={22} className="vp-spin" /><p>{label}</p></div>
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <EmptyState icon={AlertTriangle} title="Something went wrong" text={message}
      action={<button className="vp-btn vp-btn-secondary" onClick={onRetry}>Try again</button>} />
  )
}
