import { useMemo, useState } from 'react'
import { useApp } from '../context/AppContext'
import { relativeTime } from '../context/selectors'
import PageHeader from '../components/ui/PageHeader'
import SearchInput from '../components/ui/SearchInput'
import FilterSelect from '../components/ui/FilterSelect'
import DataTable, { type Column } from '../components/ui/DataTable'
import ActivityIcon from '../components/shared/ActivityIcon'
import type { Activity } from '../types'

const TYPES = ['Donation', 'Request', 'Allocation', 'Delivery', 'Volunteer', 'Inventory', 'System']

export default function ActivityLog() {
  const { state } = useApp()
  const [q, setQ] = useState('')
  const [type, setType] = useState('')

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return state.activity
      .filter((a) => (!t || a.description.toLowerCase().includes(t) || a.actor.toLowerCase().includes(t)) && (!type || a.type === type))
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
  }, [state.activity, q, type])

  const columns: Column<Activity>[] = [
    { key: 'time', header: 'Time', className: 'whitespace-nowrap', render: (a) => <span title={new Date(a.timestamp).toLocaleString()} className="text-gray-500">{relativeTime(a.timestamp)}</span> },
    { key: 'type', header: 'Type', render: (a) => <span className="flex items-center gap-2"><ActivityIcon type={a.type} />{a.type}</span> },
    { key: 'actor', header: 'Actor', render: (a) => a.actor },
    { key: 'desc', header: 'Description', render: (a) => a.description },
  ]

  return (
    <>
      <PageHeader title="Activity Log" description="A chronological record of everything happening across operations." />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <SearchInput value={q} onChange={setQ} placeholder="Search activity…" className="sm:w-72" />
        <FilterSelect value={type} onChange={setType} options={TYPES} allLabel="All types" />
      </div>
      <DataTable columns={columns} rows={rows} rowKey={(a) => a.id} emptyTitle="No activity found" />
    </>
  )
}
