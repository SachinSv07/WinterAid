import { Mail, Phone, User } from 'lucide-react'
import Drawer, { DrawerSection } from '../../components/ui/Drawer'
import StatusBadge from '../../components/ui/StatusBadge'
import ProgressBar from '../../components/ui/ProgressBar'
import { useApp } from '../../context/AppContext'
import { formatDate, itemsSummary, relativeTime, volunteerName } from '../../context/selectors'
import type { Shelter } from '../../types'

export default function ShelterDrawer({ shelter, onClose }: { shelter: Shelter | null; onClose: () => void }) {
  const { state } = useApp()
  if (!shelter) return null
  const reqs = state.requests.filter((r) => r.shelterId === shelter.id)
  const open = reqs.filter((r) => r.status !== 'Fulfilled' && r.status !== 'Rejected')
  const requested = reqs.filter((r) => r.status !== 'Rejected').reduce((n, r) => n + r.qtyRequested, 0)
  const fulfilled = reqs.reduce((n, r) => n + r.qtyFulfilled, 0)
  const allocated = reqs.reduce((n, r) => n + Math.max(0, r.qtyAllocated - r.qtyFulfilled), 0)
  const deliveries = state.deliveries.filter((d) => d.shelterId === shelter.id).slice(0, 4)

  return (
    <Drawer open onClose={onClose} title={shelter.name} subtitle={shelter.location}>
      <DrawerSection title="Information">
        <div className="flex flex-wrap gap-2"><StatusBadge status={shelter.status} /><StatusBadge status={shelter.priority} /></div>
        <p className="mt-3 text-sm text-gray-700">{shelter.peopleSupported} people supported</p>
        <p className="text-xs text-gray-400">Updated {relativeTime(shelter.lastUpdated)}</p>
      </DrawerSection>

      <DrawerSection title="Current requirements">
        {open.length === 0 && <p className="text-sm text-gray-500">No open requests.</p>}
        <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
          {open.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span className="text-gray-800">{r.qtyRequested} {r.item} <span className="text-gray-400">· {r.id}</span></span>
              <StatusBadge status={r.status} />
            </li>
          ))}
        </ul>
      </DrawerSection>

      <DrawerSection title="Fulfilment progress">
        <ProgressBar total={requested} segments={[{ value: fulfilled, className: 'bg-green-500' }, { value: allocated, className: 'bg-sky-400' }]} />
        <p className="mt-2 text-xs text-gray-500">{fulfilled} delivered · {allocated} allocated · {requested} requested</p>
      </DrawerSection>

      <DrawerSection title="Recent deliveries">
        {deliveries.length === 0 && <p className="text-sm text-gray-500">No deliveries yet.</p>}
        <ul className="space-y-2">
          {deliveries.map((d) => (
            <li key={d.id} className="rounded-lg border border-gray-200 p-3 text-sm">
              <div className="flex items-center justify-between"><span className="font-medium text-gray-900">{d.id}</span><StatusBadge status={d.status} /></div>
              <p className="mt-1 text-gray-600">{itemsSummary(d.items)}</p>
              <p className="text-xs text-gray-400">{formatDate(d.scheduledDate)} · {volunteerName(state, d.volunteerId)}</p>
            </li>
          ))}
        </ul>
      </DrawerSection>

      <DrawerSection title="Contact">
        <ul className="space-y-2 text-sm text-gray-700">
          <li className="flex items-center gap-2"><User className="h-4 w-4 text-gray-400" />{shelter.contactName}</li>
          <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-gray-400" />{shelter.contactPhone}</li>
          <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-gray-400" />{shelter.contactEmail}</li>
        </ul>
      </DrawerSection>
    </Drawer>
  )
}
