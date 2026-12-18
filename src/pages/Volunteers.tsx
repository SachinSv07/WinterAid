import { useMemo, useState } from 'react'
import { Users, UserCheck, Truck, UserMinus } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { activeAssignments } from '../context/selectors'
import PageHeader from '../components/ui/PageHeader'
import StatCard from '../components/ui/StatCard'
import SearchInput from '../components/ui/SearchInput'
import FilterSelect from '../components/ui/FilterSelect'
import DataTable, { type Column } from '../components/ui/DataTable'
import StatusBadge from '../components/ui/StatusBadge'
import ActionMenu from '../components/ui/ActionMenu'
import VolunteerDrawer from './Volunteers/VolunteerDrawer'
import type { Availability, Volunteer } from '../types'

const OPTIONS: Availability[] = ['Available', 'Assigned', 'Unavailable']

export default function Volunteers() {
  const { state, setVolunteerAvailability } = useApp()
  const [q, setQ] = useState('')
  const [av, setAv] = useState('')
  const [viewId, setViewId] = useState<string | null>(null)

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return state.volunteers.filter((v) => (!t || v.name.toLowerCase().includes(t) || v.id.toLowerCase().includes(t)) && (!av || v.availability === av))
  }, [state.volunteers, q, av])

  const n = (a: Availability) => state.volunteers.filter((v) => v.availability === a).length

  const columns: Column<Volunteer>[] = [
    { key: 'name', header: 'Name', render: (v) => <span className="font-medium">{v.name}</span> },
    { key: 'id', header: 'ID', render: (v) => v.id },
    { key: 'contact', header: 'Contact', render: (v) => v.contact },
    { key: 'av', header: 'Availability', render: (v) => (
      <div className="flex items-center gap-1">
        <StatusBadge status={v.availability} />
        <ActionMenu label={`Change availability for ${v.name}`} items={[
          { label: 'Set Available', disabled: v.availability === 'Available', onClick: () => setVolunteerAvailability(v.id, 'Available') },
          { label: 'Set Unavailable', disabled: v.availability === 'Unavailable', onClick: () => setVolunteerAvailability(v.id, 'Unavailable') },
        ]} />
      </div>
    ) },
    { key: 'active', header: 'Active assignments', render: (v) => activeAssignments(state, v.id).length },
    { key: 'done', header: 'Completed', render: (v) => v.completedDeliveries },
  ]

  return (
    <>
      <PageHeader title="Volunteers" description="See who is available, who is out on deliveries, and manage availability." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Volunteers" value={state.volunteers.length} icon={Users} />
        <StatCard label="Available" value={n('Available')} icon={UserCheck} tone="green" />
        <StatCard label="Assigned" value={n('Assigned')} icon={Truck} />
        <StatCard label="Unavailable" value={n('Unavailable')} icon={UserMinus} tone="amber" />
      </div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <SearchInput value={q} onChange={setQ} placeholder="Search volunteers…" className="sm:w-72" />
        <FilterSelect value={av} onChange={setAv} options={OPTIONS} allLabel="All availability" />
      </div>
      <DataTable columns={columns} rows={rows} rowKey={(v) => v.id} onRowClick={(v) => setViewId(v.id)} emptyTitle="No volunteers found" />
      <VolunteerDrawer id={viewId} onClose={() => setViewId(null)} />
    </>
  )
}
