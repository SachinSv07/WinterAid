import Drawer, { DrawerSection } from '../../components/ui/Drawer'
import StatusBadge from '../../components/ui/StatusBadge'
import { useApp } from '../../context/AppContext'
import { formatDate, itemsSummary, shelterName } from '../../context/selectors'
import type { Delivery } from '../../types'

export default function VolunteerDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { state } = useApp()
  const v = state.volunteers.find((x) => x.id === id)
  if (!v) return null
  const mine = state.deliveries.filter((d) => d.volunteerId === v.id)
  const active = mine.filter((d) => d.status !== 'Completed')
  const history = mine.filter((d) => d.status === 'Completed')

  const list = (rows: Delivery[], empty: string) => rows.length === 0 ? <p className="text-sm text-gray-500">{empty}</p> : (
    <ul className="space-y-2">
      {rows.map((d) => (
        <li key={d.id} className="rounded-lg border border-gray-200 p-3 text-sm">
          <div className="flex items-center justify-between"><span className="font-medium text-gray-900">{d.id} · {shelterName(state, d.shelterId)}</span><StatusBadge status={d.status} /></div>
          <p className="mt-1 text-gray-600">{itemsSummary(d.items)}</p>
          <p className="text-xs text-gray-400">{formatDate(d.scheduledDate)}</p>
        </li>
      ))}
    </ul>
  )

  return (
    <Drawer open onClose={onClose} title={v.name} subtitle={`${v.id} · ${v.contact}`}>
      <DrawerSection title="Status">
        <StatusBadge status={v.availability} />
        <p className="mt-2 text-sm text-gray-600">{v.completedDeliveries} deliveries completed</p>
      </DrawerSection>
      <DrawerSection title="Active assignments">{list(active, 'No active assignments.')}</DrawerSection>
      <DrawerSection title="Delivery history">{list(history, 'No completed deliveries on record here.')}</DrawerSection>
    </Drawer>
  )
}
