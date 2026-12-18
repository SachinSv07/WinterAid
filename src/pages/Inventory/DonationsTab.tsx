
import { useMemo, useState } from 'react'
import { Plus, Check } from 'lucide-react'

import { useApp } from '../../context/AppContext'
import { formatDate, volunteerName } from '../../context/selectors'
import { ITEMS } from '../../data/options'

import SearchInput from '../../components/ui/SearchInput'
import FilterSelect from '../../components/ui/FilterSelect'
import DataTable, { type Column } from '../../components/ui/DataTable'
import StatusBadge from '../../components/ui/StatusBadge'
import Button from '../../components/ui/Button'

import RecordDonationModal from './RecordDonationModal'
import type { Donation } from '../../types'

export default function DonationsTab() {
  const { state, verifyDonation } = useApp()

  const [q, setQ] = useState('')
  const [item, setItem] = useState('')
  const [ver, setVer] = useState('')
  const [open, setOpen] = useState(false)
  const [verifyingId, setVerifyingId] = useState<string | null>(null)

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()

    return state.donations.filter((d) =>
      (
        !t ||
        d.id.toLowerCase().includes(t) ||
        d.location.toLowerCase().includes(t) ||
        volunteerName(state, d.volunteerId).toLowerCase().includes(t)
      ) &&
      (!item || d.item === item) &&
      (!ver || d.verification === ver)
    )
  }, [state, q, item, ver])

  const handleVerify = async (id: string) => {
    if (verifyingId) return

    setVerifyingId(id)

    try {
      await verifyDonation(id)
    } finally {
      setVerifyingId(null)
    }
  }

  const columns: Column<Donation>[] = [
    {
      key: 'id',
      header: 'ID',
      render: (d) => (
        <span className="font-medium">{d.id}</span>
      ),
    },
    {
      key: 'vol',
      header: 'Volunteer',
      render: (d) => volunteerName(state, d.volunteerId),
    },
    {
      key: 'item',
      header: 'Item',
      render: (d) => d.item,
    },
    {
      key: 'qty',
      header: 'Qty',
      render: (d) => d.qty.toLocaleString(),
    },
    {
      key: 'loc',
      header: 'Location',
      render: (d) => d.location,
    },
    {
      key: 'date',
      header: 'Date',
      render: (d) => formatDate(d.date),
    },
    {
      key: 'ver',
      header: 'Verification',
      render: (d) => (
        <StatusBadge status={d.verification} />
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (d) =>
        d.verification === 'Pending' ? (
          <Button
            variant="primary"
            onClick={() => void handleVerify(d.id)}
            disabled={verifyingId !== null}
          >
            {verifyingId === d.id ? (
              'Verifying...'
            ) : (
              <>
                <Check className="h-4 w-4" />
                Verify
              </>
            )}
          </Button>
        ) : (
          <span className="text-sm text-gray-400">
            Verified
          </span>
        ),
    },
  ]

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row">
        <SearchInput
          value={q}
          onChange={setQ}
          placeholder="Search donations..."
          className="lg:w-72"
        />

        <FilterSelect
          value={item}
          onChange={setItem}
          options={ITEMS}
          allLabel="All items"
        />

        <FilterSelect
          value={ver}
          onChange={setVer}
          options={['Verified', 'Pending']}
          allLabel="All verification"
        />

        <Button
          variant="primary"
          className="lg:ml-auto"
          onClick={() => setOpen(true)}
        >
          <Plus className="h-4 w-4" />
          Record Donation
        </Button>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(d) => d.id}
        emptyTitle="No donations found"
      />

      {open && (
        <RecordDonationModal
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}
