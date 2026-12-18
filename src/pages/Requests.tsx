import { useMemo, useState } from 'react'
import { Plus, ClipboardList, Clock, CheckCircle2, AlertCircle } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { formatDate, isPending, shelterName } from '../context/selectors'
import { ITEMS, PRIORITIES } from '../data/options'
import PageHeader from '../components/ui/PageHeader'
import StatCard from '../components/ui/StatCard'
import SearchInput from '../components/ui/SearchInput'
import FilterSelect from '../components/ui/FilterSelect'
import DataTable, { type Column } from '../components/ui/DataTable'
import StatusBadge from '../components/ui/StatusBadge'
import ActionMenu from '../components/ui/ActionMenu'
import Button from '../components/ui/Button'
import CreateRequestModal from './Requests/CreateRequestModal'
import type { Request, RequestStatus } from '../types'

const STATUSES: RequestStatus[] = ['Pending', 'Under Review', 'Approved', 'Partially Fulfilled', 'Fulfilled', 'Rejected']

export default function Requests() {
  const { state, updateRequestStatus } = useApp()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [priority, setPriority] = useState('')
  const [item, setItem] = useState('')
  const [creating, setCreating] = useState(false)

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return state.requests.filter((r) =>
      (!t || r.id.toLowerCase().includes(t) || shelterName(state, r.shelterId).toLowerCase().includes(t)) &&
      (!status || r.status === status) && (!priority || r.priority === priority) && (!item || r.item === item))
  }, [state, q, status, priority, item])

  const count = (fn: (r: Request) => boolean) => state.requests.filter(fn).length

  const columns: Column<Request>[] = [
    { key: 'id', header: 'ID', render: (r) => <span className="font-medium">{r.id}</span> },
    { key: 'shelter', header: 'Shelter', render: (r) => shelterName(state, r.shelterId) },
    { key: 'item', header: 'Item', render: (r) => r.item },
    { key: 'req', header: 'Requested', render: (r) => r.qtyRequested },
    { key: 'ful', header: 'Fulfilled', render: (r) => `${r.qtyFulfilled} / ${r.qtyRequested}` },
    { key: 'pri', header: 'Priority', render: (r) => <StatusBadge status={r.priority} /> },
    { key: 'date', header: 'Date', render: (r) => formatDate(r.date) },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'act', header: '', className: 'w-10', render: (r) => (
      <ActionMenu label={`Actions for ${r.id}`} items={STATUSES.map((s) => ({ label: `Mark ${s}`, disabled: s === r.status, onClick: () => updateRequestStatus(r.id, s) }))} />
    ) },
  ]

  return (
    <>
      <PageHeader title="Requests" description="Track and manage supply requests from every shelter."
        action={<Button variant="primary" onClick={() => setCreating(true)}><Plus className="h-4 w-4" />Create Request</Button>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Requests" value={state.requests.length} icon={ClipboardList} />
        <StatCard label="Pending" value={count((r) => isPending(r.status))} icon={Clock} tone="amber" />
        <StatCard label="Fulfilled" value={count((r) => r.status === 'Fulfilled')} icon={CheckCircle2} tone="green" />
        <StatCard label="Critical Open" value={count((r) => r.priority === 'Critical' && r.status !== 'Fulfilled' && r.status !== 'Rejected')} icon={AlertCircle} tone="red" />
      </div>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row">
        <SearchInput value={q} onChange={setQ} placeholder="Search by ID or shelter…" className="lg:w-72" />
        <FilterSelect value={status} onChange={setStatus} options={STATUSES} allLabel="All statuses" />
        <FilterSelect value={priority} onChange={setPriority} options={PRIORITIES} allLabel="All priorities" />
        <FilterSelect value={item} onChange={setItem} options={ITEMS} allLabel="All items" />
      </div>
      <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} emptyTitle="No requests found" />
      {creating && <CreateRequestModal onClose={() => setCreating(false)} />}
    </>
  )
}
