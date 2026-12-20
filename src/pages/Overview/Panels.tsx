import { useApp } from '../../context/AppContext'
import { relativeTime, shelterName, stockStatus, volunteerName } from '../../context/selectors'
import StatusBadge from '../../components/ui/StatusBadge'
import ActivityIcon from '../../components/shared/ActivityIcon'
import { StockBar, StockLegend } from '../../components/shared/StockBar'
import { useCallback, useEffect, useState } from 'react'
import { getActivity, type WinterAidActivity } from '../../lib/api'

const Panel = ({ title, action, children }: { title: string; action?: { label: string; onClick: () => void }; children: React.ReactNode }) => (
  <section className="rounded-lg border border-gray-200 bg-white">
    <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
      <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
      {action && <button onClick={action.onClick} className="text-xs font-medium text-gray-500 transition-colors hover:text-gray-900">{action.label}</button>}
    </div>
    {children}
  </section>
)

export function ResourceOverview() {
  const { state, setPage } = useApp()
  return (
    <Panel title="Resource Overview" action={{ label: 'Open inventory', onClick: () => setPage('inventory') }}>
      <div className="space-y-4 p-4">
        {state.inventory.map((i) => (
          <div key={i.item}>
            <div className="mb-1.5 flex items-center justify-between text-sm">
              <span className="text-gray-800">{i.item}</span>
              <span className="flex items-center gap-2 text-gray-500">{i.available.toLocaleString()} of {i.totalCollected.toLocaleString()} available <StatusBadge kind="stock" status={stockStatus(i)} /></span>
            </div>
            <StockBar inv={i} />
          </div>
        ))}
        <StockLegend />
      </div>
    </Panel>
  )
}


export function RecentActivity() {
  const { setPage } = useApp()
  const [activities, setActivities] = useState<WinterAidActivity[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadActivity = useCallback(async () => {
    try {
      const data = await getActivity()

      const sorted = [...data].sort(
        (a, b) =>
          new Date(b.timestamp).getTime() -
          new Date(a.timestamp).getTime()
      )

      setActivities(sorted.slice(0, 6))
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
    loadActivity()

    const interval = window.setInterval(loadActivity, 60000)

    return () => window.clearInterval(interval)
  }, [loadActivity])

  return (
    <Panel
      title="Recent Activity"
      action={{ label: 'View all', onClick: () => setPage('activity') }}
    >
      {loading ? (
        <p className="px-4 py-8 text-center text-sm text-gray-500">
          Loading recent activity...
        </p>
      ) : error ? (
        <div className="px-4 py-6 text-center">
          <p className="text-sm text-red-600">{error}</p>
          <button
            onClick={loadActivity}
            className="mt-2 text-xs font-medium text-gray-600 underline"
          >
            Retry
          </button>
        </div>
      ) : activities.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-gray-500">
          No recent activity
        </p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {activities.map((activity) => (
            <li
              key={activity.id}
              className="flex items-start gap-3 px-4 py-3"
            >
              <ActivityIcon type={activity.type} />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-gray-800">
                  {activity.description}
                </p>
                <p className="mt-0.5 text-xs text-gray-400">
                  {activity.actor} · {relativeTime(activity.timestamp)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
  

export function DeliveryOverview() {
  const { state, setPage } = useApp()
  return (
    <Panel title="Delivery Overview" action={{ label: 'All deliveries', onClick: () => setPage('deliveries') }}>
      <ul className="divide-y divide-gray-100">
        {state.deliveries.slice(0, 6).map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-gray-900">{d.id} · {shelterName(state, d.shelterId)}</p>
              <p className="text-xs text-gray-500">{volunteerName(state, d.volunteerId)}</p>
            </div>
            <StatusBadge status={d.status} />
          </li>
        ))}
      </ul>
    </Panel>
  )
}
