import { useState } from 'react'
import { History as HistoryIcon } from 'lucide-react'
import { useVolunteer } from './VolunteerContext'
import { formatDate, itemsText } from './utils'
import { StatusBadge } from './components/DeliveryStatus'
import { EmptyState } from './components/EmptyState'
import { Search } from 'lucide-react'

export default function History() {
  const { myDeliveries, shelterOf, openDelivery } = useVolunteer()
  const [q, setQ] = useState('')
  const done = myDeliveries.filter((d) => d.status === 'Completed').sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate))
  const t = q.trim().toLowerCase()
  const rows = done.filter((d) => !t || d.id.toLowerCase().includes(t) || (shelterOf(d.shelterId)?.name ?? '').toLowerCase().includes(t) || itemsText(d.items).toLowerCase().includes(t))

  return (
    <div className="vp-stack">
      <div><h1 className="vp-h1">History</h1><p className="vp-sub">Deliveries you have completed.</p></div>
      <div className="vp-search"><Search size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by ID, shelter or item" aria-label="Search history" /></div>
      {rows.length === 0 ? (
        <div className="vp-card"><EmptyState icon={HistoryIcon} title={done.length === 0 ? 'No completed deliveries yet' : 'No matches'}
          text={done.length === 0 ? 'Completed deliveries will be listed here.' : 'Try a different search.'} /></div>
      ) : (
        <ul className="vp-card vp-list vp-history">
          {rows.map((d) => (
            <li key={d.id}>
              <button onClick={() => openDelivery(d.id)}>
                <span><strong>{d.id} · {shelterOf(d.shelterId)?.name ?? d.shelterId}</strong><small>{formatDate(d.scheduledDate)}</small><small>{itemsText(d.items)}</small></span>
                <StatusBadge status={d.status} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
