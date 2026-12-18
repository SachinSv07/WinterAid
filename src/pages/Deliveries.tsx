
import { useMemo, useState } from 'react'
import {
  Truck,
  UserX,
  Navigation,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react'

import { useApp } from '../context/AppContext'
import {
  formatDate,
  itemsSummary,
  shelterName,
  volunteerName,
} from '../context/selectors'

import PageHeader from '../components/ui/PageHeader'
import StatCard from '../components/ui/StatCard'
import SearchInput from '../components/ui/SearchInput'
import FilterSelect from '../components/ui/FilterSelect'
import DataTable, { type Column } from '../components/ui/DataTable'
import StatusBadge from '../components/ui/StatusBadge'
import ActionMenu from '../components/ui/ActionMenu'
import Button from '../components/ui/Button'

import AssignModal from './Deliveries/AssignModal'
import DeliveryDrawer from './Deliveries/DeliveryDrawer'
import CreateDeliveryModal from './Deliveries/CreateDeliveryModal'

import type { Delivery, DeliveryStatus } from '../types'

const STATUSES: DeliveryStatus[] = [
  'Awaiting Assignment',
  'Assigned',
  'In Progress',
  'Completed',
  'Delayed',
]

const SETTABLE: DeliveryStatus[] = [
  'In Progress',
  'Completed',
  'Delayed',
]

export default function Deliveries() {
  const { state, updateDeliveryStatus } = useApp()

  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [assignId, setAssignId] = useState<string | null>(null)
  const [viewId, setViewId] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()

    return state.deliveries.filter(
      (d) =>
        (!t ||
          d.id.toLowerCase().includes(t) ||
          shelterName(state, d.shelterId)
            .toLowerCase()
            .includes(t) ||
          volunteerName(state, d.volunteerId)
            .toLowerCase()
            .includes(t)) &&
        (!status || d.status === status)
    )
  }, [state, q, status])

  const n = (s: DeliveryStatus) =>
    state.deliveries.filter((d) => d.status === s).length

  const columns: Column<Delivery>[] = [
    {
      key: 'id',
      header: 'ID',
      render: (d) => (
        <span className="font-medium">{d.id}</span>
      ),
    },
    {
      key: 'shelter',
      header: 'Shelter',
      render: (d) => shelterName(state, d.shelterId),
    },
    {
      key: 'vol',
      header: 'Volunteer',
      render: (d) => (
        <span className={d.volunteerId ? '' : 'text-gray-400'}>
          {volunteerName(state, d.volunteerId)}
        </span>
      ),
    },
    {
      key: 'items',
      header: 'Items',
      render: (d) => (
        <span className="text-gray-600">
          {itemsSummary(d.items)}
        </span>
      ),
    },
    {
      key: 'date',
      header: 'Scheduled',
      render: (d) => formatDate(d.scheduledDate),
    },
    {
      key: 'status',
      header: 'Status',
      render: (d) => <StatusBadge status={d.status} />,
    },
    {
      key: 'act',
      header: '',
      className: 'w-10',
      render: (d) => (
        <ActionMenu
          label={`Actions for ${d.id}`}
          items={[
            {
              label: 'View details',
              onClick: () => setViewId(d.id),
            },
            {
              label: d.volunteerId
                ? 'Reassign volunteer'
                : 'Assign volunteer',
              disabled: d.status === 'Completed',
              onClick: () => setAssignId(d.id),
            },
            ...SETTABLE.map((s) => ({
              label: `Mark ${s}`,
              disabled:
                d.status === 'Completed' || d.status === s,
              onClick: () => {
                void updateDeliveryStatus(d.id, s)
              },
            })),
          ]}
        />
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Deliveries"
        description="Assign volunteers and follow every shipment to its destination."
      />

      <div className="mb-5 flex justify-end">
        <Button
          variant="primary"
          onClick={() => setCreateOpen(true)}
        >
          + Create Delivery
        </Button>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Total"
          value={state.deliveries.length}
          icon={Truck}
        />

        <StatCard
          label="Awaiting Assignment"
          value={n('Awaiting Assignment')}
          icon={UserX}
          tone="amber"
        />

        <StatCard
          label="In Progress"
          value={n('In Progress') + n('Assigned')}
          icon={Navigation}
          hint="assigned or moving"
        />

        <StatCard
          label="Completed"
          value={n('Completed')}
          icon={CheckCircle2}
          tone="green"
        />

        <StatCard
          label="Delayed"
          value={n('Delayed')}
          icon={AlertTriangle}
          tone="red"
        />
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <SearchInput
          value={q}
          onChange={setQ}
          placeholder="Search deliveries…"
          className="sm:w-72"
        />

        <FilterSelect
          value={status}
          onChange={setStatus}
          options={STATUSES}
          allLabel="All statuses"
        />
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(d) => d.id}
        onRowClick={(d) => setViewId(d.id)}
        emptyTitle="No deliveries found"
      />

      {assignId && (
        <AssignModal
          deliveryId={assignId}
          onClose={() => setAssignId(null)}
        />
      )}

      <DeliveryDrawer
        id={viewId}
        onClose={() => setViewId(null)}
      />

      {createOpen && (
        <CreateDeliveryModal
          onClose={() => setCreateOpen(false)}
        />
      )}
    </>
  )
}
