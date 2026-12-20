import { CheckCircle2, CalendarClock, Truck } from 'lucide-react'
import { useVolunteer } from '../VolunteerContext'
import { isActive } from '../utils'

export default function VolunteerStats() {
  const { me, myDeliveries } = useVolunteer()
  const items = [
    { label: 'Active deliveries', value: myDeliveries.filter(isActive).length, icon: Truck },
    { label: 'Upcoming assignments', value: myDeliveries.filter((d) => d.status === 'Assigned').length, icon: CalendarClock },
    { label: 'Completed deliveries', value: me?.completedDeliveries ?? 0, icon: CheckCircle2 },
  ]
  return (
    <div className="vp-stats">
      {items.map(({ label, value, icon: Icon }) => (
        <div key={label} className="vp-stat">
          <Icon size={18} />
          <strong>{value}</strong>
          <span>{label}</span>
        </div>
      ))}
    </div>
  )
}
