import { useState } from 'react'
import Modal from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import { useApp } from '../../context/AppContext'

export default function AssignModal({ deliveryId, onClose }: { deliveryId: string; onClose: () => void }) {
  const { state, assignVolunteer } = useApp()
  const available = state.volunteers.filter((v) => v.availability === 'Available')
  const [sel, setSel] = useState('')

  const submit = () => { if (sel && assignVolunteer(deliveryId, sel).ok) onClose() }

  return (
    <Modal open onClose={onClose} title={`Assign volunteer to ${deliveryId}`} description="Only available volunteers are listed."
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!sel} onClick={submit}>Assign</Button></>}>
      {available.length === 0 ? <EmptyState title="No volunteers available" description="Set a volunteer to Available on the Volunteers page." /> : (
        <ul className="space-y-2">
          {available.map((v) => (
            <li key={v.id}>
              <label className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm transition-colors ${sel === v.id ? 'border-gray-900 bg-gray-50' : 'border-gray-200 hover:bg-gray-50'}`}>
                <input type="radio" name="vol" checked={sel === v.id} onChange={() => setSel(v.id)} className="accent-gray-900" />
                <span className="flex-1 font-medium text-gray-900">{v.name}</span>
                <span className="text-xs text-gray-500">{v.completedDeliveries} deliveries</span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}
