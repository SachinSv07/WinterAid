import { useState } from 'react'
import { Truck } from 'lucide-react'
import { useVolunteer } from './VolunteerContext'
import { byUrgency } from './utils'
import DeliveryCard from './components/DeliveryCard'
import { EmptyState } from './components/EmptyState'
import type { DeliveryStatus } from '../../types'

const FILTERS: ('All' | DeliveryStatus)[] = ['All', 'Assigned', 'In Progress', 'Delayed', 'Completed']

export default function Deliveries() {
  const { myDeliveries } = useVolunteer()
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All')
  const count = (f: (typeof FILTERS)[number]) => (f === 'All' ? myDeliveries.length : myDeliveries.filter((d) => d.status === f).length)
  const rows = myDeliveries
    .filter((d) => filter === 'All' || d.status === filter)
    .sort((a, b) => (a.status === 'Completed' ? 1 : 0) - (b.status === 'Completed' ? 1 : 0) || byUrgency(a, b))

  return (
    <div className="vp-stack">
      <div><h1 className="vp-h1">My deliveries</h1><p className="vp-sub">Deliveries assigned to you by the coordination team.</p></div>
      <div className="vp-filters" role="tablist" aria-label="Filter deliveries">
        {FILTERS.map((f) => (
          <button key={f} role="tab" aria-selected={filter === f} className={filter === f ? 'is-on' : ''} onClick={() => setFilter(f)}>{f}<span>{count(f)}</span></button>
        ))}
      </div>
      {rows.length === 0 ? (
        <div className="vp-card"><EmptyState icon={Truck}
          title={filter === 'All' ? "You're all caught up" : `No ${filter.toLowerCase()} deliveries`}
          text={filter === 'All' ? 'New delivery assignments will appear here.' : 'Try a different filter.'} /></div>
      ) : <div className="vp-grid">{rows.map((d) => <DeliveryCard key={d.id} delivery={d} />)}</div>}
    </div>
  )
}
