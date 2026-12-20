import { useVolunteer } from '../VolunteerContext'

export default function AvailabilityToggle() {
  const { me, setAvailability, busy } = useVolunteer()
  if (!me) return null
  const locked = me.availability === 'Assigned'
  return (
    <div>
      <div className="vp-seg" role="group" aria-label="Availability">
        {(['Available', 'Unavailable'] as const).map((a) => (
          <button key={a} aria-pressed={me.availability === a} disabled={busy || locked}
            className={me.availability === a ? `is-on ${a === 'Available' ? 'is-green' : 'is-grey'}` : ''}
            onClick={() => setAvailability(a)}>{a}</button>
        ))}
      </div>
      {locked && <p className="vp-hint">Your status is Assigned while you have an active delivery.</p>}
    </div>
  )
}
