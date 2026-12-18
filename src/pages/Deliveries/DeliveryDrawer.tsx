import Drawer, { DrawerSection } from '../../components/ui/Drawer'
import StatusBadge from '../../components/ui/StatusBadge'
import { useApp } from '../../context/AppContext'
import { formatDate, shelterName, volunteerName } from '../../context/selectors'

export default function DeliveryDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { state } = useApp()
  const d = state.deliveries.find((x) => x.id === id)
  if (!d) return null
  return (
    <Drawer open onClose={onClose} title={`Delivery ${d.id}`} subtitle={<StatusBadge status={d.status} />}>
      <DrawerSection title="Destination">
        <p className="text-sm text-gray-800">{shelterName(state, d.shelterId)}</p>
        <p className="text-xs text-gray-500">Scheduled {formatDate(d.scheduledDate)}</p>
      </DrawerSection>
      <DrawerSection title="Volunteer"><p className="text-sm text-gray-800">{volunteerName(state, d.volunteerId)}</p></DrawerSection>
      <DrawerSection title="Items">
        <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
          {d.items.map((l) => <li key={l.item} className="flex justify-between px-3 py-2 text-sm"><span className="text-gray-800">{l.item}</span><span className="font-medium text-gray-900">{l.qty}</span></li>)}
        </ul>
      </DrawerSection>
      <DrawerSection title="Linked records">
        <p className="text-sm text-gray-600">Requests: {d.requestIds.join(', ') || 'None'}</p>
        {d.allocationId && <p className="text-sm text-gray-600">Allocation: {d.allocationId}</p>}
      </DrawerSection>
    </Drawer>
  )
}
