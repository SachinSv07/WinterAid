
import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { getAlerts, type WinterAidAlert } from '../../lib/api'
import type { PageKey } from '../../types'

const severityStyles = {
  Critical: {
    dot: 'bg-red-500',
    text: 'text-red-700',
    badge: 'bg-red-50 border-red-200',
  },
  High: {
    dot: 'bg-amber-500',
    text: 'text-amber-700',
    badge: 'bg-amber-50 border-amber-200',
  },
  Medium: {
    dot: 'bg-blue-500',
    text: 'text-blue-700',
    badge: 'bg-blue-50 border-blue-200',
  },
  Low: {
    dot: 'bg-gray-400',
    text: 'text-gray-600',
    badge: 'bg-gray-50 border-gray-200',
  },
}

const severityOrder = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Low: 3,
}

function getAlertDestination(alertType: string): PageKey {
  switch (alertType) {
    case 'LOW_STOCK':
      return 'inventory'

    case 'OVERDUE_DELIVERY':
    case 'UNASSIGNED_DELIVERY':
      return 'deliveries'

    case 'URGENT_REQUEST':
      return 'allocation'

    default:
      return 'overview'
  }
}

export default function UrgentAttention() {
  const { setPage } = useApp()

  const [alerts, setAlerts] = useState<WinterAidAlert[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadAlerts = useCallback(async () => {
    try {
      setError('')
      const data = await getAlerts()

      const activeAlerts = data
        .filter((alert) => alert.status === 'Active')
        .sort(
          (a, b) =>
            (severityOrder[a.severity] ?? 4) -
            (severityOrder[b.severity] ?? 4)
        )

      setAlerts(activeAlerts)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load monitoring alerts'
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAlerts()

    const interval = window.setInterval(loadAlerts, 60000)

    return () => window.clearInterval(interval)
  }, [loadAlerts])

  return (
    <section className="rounded-lg border border-gray-200 bg-white">
      <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          <h3 className="text-sm font-semibold text-gray-900">
            Urgent Attention
          </h3>

          {!loading && alerts.length > 0 && (
            <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">
              {alerts.length} active
            </span>
          )}
        </div>

        <button
          onClick={loadAlerts}
          disabled={loading}
          title="Refresh alerts"
          className="rounded p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
          />
        </button>
      </div>

      {loading && (
        <p className="p-4 text-sm text-gray-500">
          Loading monitoring alerts...
        </p>
      )}

      {!loading && error && (
        <div className="p-4">
          <p className="text-sm text-red-600">{error}</p>
          <button
            onClick={loadAlerts}
            className="mt-2 text-sm font-medium text-gray-900 underline underline-offset-2"
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !error && alerts.length === 0 && (
        <p className="p-4 text-sm text-gray-500">
          No active monitoring alerts. Operations look good.
        </p>
      )}

      {!loading && !error && alerts.length > 0 && (
        <ul className="divide-y divide-gray-100">
          {alerts.slice(0, 8).map((alert) => {
            const style =
              severityStyles[alert.severity] ?? severityStyles.Low

            return (
              <li
                key={alert.alertId}
                className="flex items-start gap-3 px-4 py-3"
              >
                <span
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${style.dot}`}
                />

                <div className="min-w-0 flex-1">
                  <p className="text-sm text-gray-800">
                    {alert.message}
                  </p>

                  {alert.relatedRecordId && (
                    <p className="mt-1 text-xs text-gray-400">
                      Reference: {alert.relatedRecordId}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-col items-end gap-2">
                  <span
                    className={`rounded border px-2 py-0.5 text-xs font-medium ${style.badge} ${style.text}`}
                  >
                    {alert.severity}
                  </span>

                  <button
                    onClick={() =>
                      setPage(getAlertDestination(alert.alertType))
                    }
                    className="text-xs font-medium text-gray-700 underline-offset-2 hover:underline"
                  >
                    View
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {!loading && !error && alerts.length > 8 && (
        <div className="border-t border-gray-100 px-4 py-2">
          <p className="text-xs text-gray-500">
            Showing 8 of {alerts.length} active alerts.
          </p>
        </div>
      )}
    </section>
  )
}
