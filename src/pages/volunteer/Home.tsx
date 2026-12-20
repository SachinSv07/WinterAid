import { CalendarDays, MapPin, ArrowRight, Truck } from 'lucide-react'
import { useVolunteer } from './VolunteerContext'
import { formatDate, greeting, isActive, byUrgency } from './utils'
import VolunteerStats from './components/VolunteerStats'
import AvailabilityToggle from './components/AvailabilityToggle'
import { StatusBadge } from './components/DeliveryStatus'
import { EmptyState } from './components/EmptyState'

export default function Home() {
  const { me, myDeliveries, shelterOf, openDelivery, setTab } = useVolunteer()
  if (!me) return null
  const next = myDeliveries.filter(isActive).sort(byUrgency)[0]
  const shelter = next ? shelterOf(next.shelterId) : undefined
  const recent = [...myDeliveries].sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate)).slice(0, 4)

  return (
    <div className="vp-stack">
      <div>
        <h1 className="vp-h1">{greeting()}, {me.name.split(' ')[0]}</h1>
        <p className="vp-sub">Thank you for helping your community.</p>
      </div>

      <VolunteerStats />

      <section className="vp-card vp-pad">
        <div className="vp-section-head"><h2>Your availability</h2></div>
        <AvailabilityToggle />
      </section>

      <section>
        <div className="vp-section-head"><h2>Next delivery</h2></div>
        {next ? (
          <div className="vp-hero">
            <div className="vp-hero-top"><span className="vp-hero-id">{next.id}</span><StatusBadge status={next.status} /></div>
            <h3>{shelter?.name ?? next.shelterId}</h3>
            {shelter?.location && <p className="vp-hero-meta"><MapPin size={14} />{shelter.location}</p>}
            <p className="vp-hero-meta"><CalendarDays size={14} />{formatDate(next.scheduledDate)}</p>
            <ul className="vp-hero-items">{next.items.map((i) => <li key={i.item}><span>{i.item}</span><strong>{i.qty}</strong></li>)}</ul>
            <button className="vp-btn vp-btn-light vp-btn-block" onClick={() => openDelivery(next.id)}>View details<ArrowRight size={16} /></button>
          </div>
        ) : (
          <div className="vp-card"><EmptyState icon={Truck} title="You're all caught up" text="New delivery assignments will appear here." /></div>
        )}
      </section>

      <section>
        <div className="vp-section-head"><h2>Recent deliveries</h2>{myDeliveries.length > 0 && <button className="vp-link" onClick={() => setTab('deliveries')}>View all</button>}</div>
        {recent.length === 0 ? <div className="vp-card"><EmptyState title="No delivery activity yet" /></div> : (
          <ul className="vp-card vp-list">
            {recent.map((d) => (
              <li key={d.id}>
                <button onClick={() => openDelivery(d.id)}>
                  <span><strong>{d.id}</strong><small>{shelterOf(d.shelterId)?.name ?? d.shelterId} · {formatDate(d.scheduledDate)}</small></span>
                  <StatusBadge status={d.status} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
