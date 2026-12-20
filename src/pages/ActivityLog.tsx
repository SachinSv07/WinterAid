
import { useCallback, useEffect, useMemo, useState } from 'react'
import { getActivity, type WinterAidActivity } from '../lib/api'
import { relativeTime } from '../context/selectors'
import PageHeader from '../components/ui/PageHeader'
import SearchInput from '../components/ui/SearchInput'
import FilterSelect from '../components/ui/FilterSelect'
import DataTable, { type Column } from '../components/ui/DataTable'
import ActivityIcon from '../components/shared/ActivityIcon'

const TYPES = [
  'Donation',
  'Request',
  'Allocation',
  'Delivery',
  'Volunteer',
  'Inventory',
  'System',
]

export default function ActivityLog() {
  const [activities, setActivities] = useState<WinterAidActivity[]>([])
  const [q, setQ] = useState('')
  const [type, setType] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadActivity = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true)

    try {
      const data = await getActivity()

      setActivities(
        [...data].sort(
          (a, b) =>
            new Date(b.timestamp).getTime() -
            new Date(a.timestamp).getTime()
        )
      )

      setError('')
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load activity'
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadActivity(true)

    const interval = window.setInterval(() => {
      loadActivity()
    }, 60000)

    return () => window.clearInterval(interval)
  }, [loadActivity])

  const rows = useMemo(() => {
    const search = q.trim().toLowerCase()

    return activities.filter((activity) => {
      const matchesSearch =
        !search ||
        activity.description.toLowerCase().includes(search) ||
        activity.actor.toLowerCase().includes(search) ||
        activity.relatedRecordId?.toLowerCase().includes(search)

      const matchesType = !type || activity.type === type

      return matchesSearch && matchesType
    })
  }, [activities, q, type])

  const columns: Column<WinterAidActivity>[] = [
    {
      key: 'time',
      header: 'Time',
      className: 'whitespace-nowrap',
      render: (activity) => (
        <span
          title={new Date(activity.timestamp).toLocaleString()}
          className="text-gray-500"
        >
          {relativeTime(activity.timestamp)}
        </span>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (activity) => (
        <span className="flex items-center gap-2">
          <ActivityIcon type={activity.type} />
          {activity.type}
        </span>
      ),
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (activity) => activity.actor,
    },
    {
      key: 'desc',
      header: 'Description',
      render: (activity) => activity.description,
    },
  ]

  return (
    <>
      <PageHeader
        title="Activity Log"
        description="A chronological record of everything happening across operations."
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <SearchInput
          value={q}
          onChange={setQ}
          placeholder="Search activity…"
          className="sm:w-72"
        />

        <FilterSelect
          value={type}
          onChange={setType}
          options={TYPES}
          allLabel="All types"
        />

        <button
          type="button"
          onClick={() => loadActivity(true)}
          disabled={loading}
          className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
          <button
            type="button"
            onClick={() => loadActivity(true)}
            className="ml-2 font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {loading && activities.length === 0 ? (
        <div className="py-12 text-center text-sm text-gray-500">
          Loading activity...
        </div>
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(activity) => activity.id}
          emptyTitle={error ? 'Unable to load activity' : 'No activity found'}
        />
      )}
    </>
  )
}
