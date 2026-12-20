import { CalendarDays, MapPin, ChevronRight } from 'lucide-react'
import type { Delivery } from '../../../types'
import { useVolunteer } from '../VolunteerContext'
import { formatDate, isOverdue } from '../utils'
import { StatusBadge } from './DeliveryStatus'

export default function DeliveryCard({ delivery: d }: { delivery: Delivery }) {
  const { shelterOf, openDelivery } = useVolunteer()
  const shelter = shelterOf(d.shelterId)
  const overdue = isOverdue(d)
  return (
    <article className={`vp-card vp-dcard ${d.status === 'Delayed' || overdue ? 'is-alert' : ''}`}>
      <header>
        <strong>{d.id}</strong>
        <div className="vp-row-gap">{overdue && <span className="vp-badge vp-badge-red">Overdue</span>}<StatusBadge status={d.status} /></div>
      </header>
      <h3>{shelter?.name ?? d.shelterId}</h3>
      {shelter?.location && <p className="vp-meta"><MapPin size={14} />{shelter.location}</p>}
      <p className="vp-meta"><CalendarDays size={14} />{formatDate(d.scheduledDate)}</p>
      <ul className="vp-chips">{d.items.map((i) => <li key={i.item}>{i.qty} {i.item}</li>)}</ul>
      <button className="vp-btn vp-btn-secondary vp-btn-block" onClick={() => openDelivery(d.id)}>View details<ChevronRight size={16} /></button>
    </article>
  )
}
