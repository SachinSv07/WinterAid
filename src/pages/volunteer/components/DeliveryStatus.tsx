import { Check } from 'lucide-react'
import type { DeliveryStatus } from '../../../types'

const tone: Record<DeliveryStatus, string> = {
  'Awaiting Assignment': 'grey', Assigned: 'blue', 'In Progress': 'amber', Delayed: 'red', Completed: 'green',
}

export function StatusBadge({ status }: { status: DeliveryStatus }) {
  return <span className={`vp-badge vp-badge-${tone[status]}`}>{status}</span>
}

const STEPS: DeliveryStatus[] = ['Assigned', 'In Progress', 'Completed']

/** Progress tracker built only from existing backend statuses. Delayed is shown as a warning on the In Progress step. */
export function Tracker({ status }: { status: DeliveryStatus }) {
  const idx = status === 'Completed' ? 2 : status === 'In Progress' || status === 'Delayed' ? 1 : status === 'Assigned' ? 0 : -1
  return (
    <ol className="vp-tracker" aria-label="Delivery progress">
      {STEPS.map((s, i) => {
        const done = i < idx || status === 'Completed'
        const current = i === idx && status !== 'Completed'
        const warn = current && status === 'Delayed'
        return (
          <li key={s} className={`${done ? 'is-done' : ''} ${current ? 'is-current' : ''} ${warn ? 'is-warn' : ''}`}>
            <span className="vp-dot">{done ? <Check size={14} /> : i + 1}</span>
            <span className="vp-step-label">{warn ? 'Delayed' : s}</span>
          </li>
        )
      })}
    </ol>
  )
}
