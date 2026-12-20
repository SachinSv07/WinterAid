import { Phone, RefreshCw } from 'lucide-react'
import { useVolunteer } from './VolunteerContext'
import { initials, isActive } from './utils'
import AvailabilityToggle from './components/AvailabilityToggle'

export default function Profile() {
  const { me, myDeliveries, reload } = useVolunteer()
  if (!me) return null
  return (
    <div className="vp-stack">
      <div><h1 className="vp-h1">Profile</h1><p className="vp-sub">Your volunteer details.</p></div>
      <section className="vp-card vp-pad vp-profile">
        <span className="vp-avatar vp-avatar-lg">{initials(me.name)}</span>
        <div><h2>{me.name}</h2><p className="vp-meta">Volunteer ID: {me.id}</p></div>
      </section>
      <section className="vp-card vp-pad">
        <dl className="vp-dl">
          <div><dt>Contact</dt><dd>{me.contact ? <span className="vp-meta"><Phone size={14} />{me.contact}</span> : 'Not provided'}</dd></div>
          <div><dt>Availability</dt><dd>{me.availability}</dd></div>
          <div><dt>Completed deliveries</dt><dd>{me.completedDeliveries}</dd></div>
          <div><dt>Current assignments</dt><dd>{myDeliveries.filter(isActive).length}</dd></div>
        </dl>
      </section>
      <section className="vp-card vp-pad"><div className="vp-section-head"><h2>Update availability</h2></div><AvailabilityToggle /></section>
      <p className="vp-hint">Your ID, assignments and other administrative details are managed by the coordination team.</p>
      <button className="vp-btn vp-btn-secondary" onClick={() => void reload()}><RefreshCw size={16} />Refresh data</button>
    </div>
  )
}
