import { useMemo, useState } from 'react'
import { Plus, MapPin, Users } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { pendingForShelter, relativeTime } from '../context/selectors'
import PageHeader from '../components/ui/PageHeader'
import SearchInput from '../components/ui/SearchInput'
import FilterSelect from '../components/ui/FilterSelect'
import StatusBadge from '../components/ui/StatusBadge'
import EmptyState from '../components/ui/EmptyState'
import Button from '../components/ui/Button'
import AddShelterModal from './Shelters/AddShelterModal'
import ShelterDrawer from './Shelters/ShelterDrawer'

export default function Shelters() {
  const { state } = useApp()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [priority, setPriority] = useState('')
  const [adding, setAdding] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const list = useMemo(() => {
    const t = q.trim().toLowerCase()
    return state.shelters.filter((s) =>
      (!t || s.name.toLowerCase().includes(t) || s.location.toLowerCase().includes(t)) &&
      (!status || s.status === status) && (!priority || s.priority === priority))
  }, [state.shelters, q, status, priority])

  return (
    <>
      <PageHeader title="Shelters" description="Monitor shelter status, needs and fulfilment across the network."
        action={<Button variant="primary" onClick={() => setAdding(true)}><Plus className="h-4 w-4" />Add Shelter</Button>} />
      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <SearchInput value={q} onChange={setQ} placeholder="Search shelters…" className="sm:w-72" />
        <FilterSelect value={status} onChange={setStatus} options={['Active', 'At Capacity', 'Closed']} allLabel="All statuses" />
        <FilterSelect value={priority} onChange={setPriority} options={['Critical', 'High', 'Medium', 'Low']} allLabel="All priorities" />
      </div>

      {list.length === 0 ? <div className="rounded-lg border border-gray-200 bg-white"><EmptyState title="No shelters found" description="Try adjusting your search or filters." /></div> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((s) => {
            const pending = pendingForShelter(state, s.id)
            return (
              <button key={s.id} onClick={() => setSelectedId(s.id)}
                className="rounded-lg border border-gray-200 bg-white p-4 text-left transition-colors hover:border-gray-300">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-gray-900">{s.name}</h3>
                  <StatusBadge status={s.status} />
                </div>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-gray-500"><MapPin className="h-3.5 w-3.5" />{s.location}</p>
                <div className="mt-4 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-1.5 text-gray-700"><Users className="h-4 w-4 text-gray-400" />{s.peopleSupported} people</span>
                  <StatusBadge status={s.priority} />
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-3 text-xs text-gray-500">
                  <span className={pending > 0 ? 'font-medium text-amber-700' : ''}>{pending} pending request{pending === 1 ? '' : 's'}</span>
                  <span>Updated {relativeTime(s.lastUpdated)}</span>
                </div>
              </button>
            )
          })}
        </div>
      )}

      {adding && <AddShelterModal onClose={() => setAdding(false)} />}
      <ShelterDrawer shelter={state.shelters.find((s) => s.id === selectedId) ?? null} onClose={() => setSelectedId(null)} />
    </>
  )
}
