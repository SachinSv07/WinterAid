
import { useState } from 'react'
import { Sparkles, ArrowRight } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { availableOf, shelterName } from '../../context/selectors'
import StatusBadge from '../../components/ui/StatusBadge'
import Button from '../../components/ui/Button'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import ModifyModal from './ModifyModal'
import type { Recommendation } from '../../types'

type Dialog = null | 'approve' | 'reject' | 'modify'

export default function RecommendationCard({
  rec,
}: {
  rec: Recommendation
}) {
  const {
    state,
    setPage,
    approveRecommendation,
    rejectRecommendation,
  } = useApp()

  const [dialog, setDialog] = useState<Dialog>(null)
  const [busy, setBusy] = useState(false)

  const pending = rec.status === 'Pending'

  const shelter = state.shelters.find(
    (s) => s.id === rec.shelterId
  )

  const handleApprove = async () => {
    setBusy(true)

    try {
      const result = await approveRecommendation(rec.id)

      if (result.ok) {
        setDialog(null)
      }
    } finally {
      setBusy(false)
    }
  }

  const handleReject = () => {
    const result = rejectRecommendation(rec.id)

    if (result.ok) {
      setDialog(null)
    }
  }

  return (
    <article className="rounded-lg border border-gray-200 bg-white">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 p-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-gray-900">
              {rec.id}
            </h3>

            <StatusBadge status={rec.priority} />

            {!pending && (
              <StatusBadge status={rec.status} />
            )}
          </div>

          <p className="mt-1 text-sm text-gray-700">
            {shelterName(state, rec.shelterId)}

            {shelter && (
              <span className="text-gray-400">
                {' '}· {shelter.peopleSupported} people
              </span>
            )}
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-lg bg-gray-50 px-2.5 py-1 text-xs font-medium text-gray-600">
          <Sparkles className="h-3.5 w-3.5 text-amber-500" />
          AI suggests · Coordinator decides
        </span>
      </header>

      <div className="overflow-x-auto p-4">
        <table className="w-full min-w-[420px] text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-gray-500">
            <tr>
              <th className="pb-2 font-medium">Item</th>
              <th className="pb-2 text-right font-medium">Needed</th>
              <th className="pb-2 text-right font-medium">In stock</th>
              <th className="pb-2 text-right font-medium">
                {pending ? 'Recommended' : 'Allocated'}
              </th>

              {pending && (
                <th className="pb-2 text-right font-medium">
                  Remaining
                </th>
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100">
            {rec.recommended.map((item) => {
              const need = rec.needs
                .filter((n) => n.item === item.item)
                .reduce((sum, n) => sum + n.qty, 0)

              const available = availableOf(state, item.item)
              const remaining = available - item.qty

              return (
                <tr key={item.item}>
                  <td className="py-2 text-gray-800">
                    {item.item}
                  </td>

                  <td className="py-2 text-right text-gray-600">
                    {need}
                  </td>

                  <td className="py-2 text-right text-gray-600">
                    {available}
                  </td>

                  <td className="py-2 text-right font-medium text-gray-900">
                    {item.qty}
                  </td>

                  {pending && (
                    <td
                      className={`py-2 text-right ${
                        remaining < 0
                          ? 'font-medium text-red-600'
                          : 'text-gray-600'
                      }`}
                    >
                      {remaining}
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>

        <p className="mt-3 text-sm text-gray-600">
          {rec.reason}
        </p>
      </div>

      <footer className="flex flex-wrap items-center gap-2 border-t border-gray-100 p-4">
        {pending ? (
          <>
            <Button
              variant="success"
              onClick={() => setDialog('approve')}
            >
              Approve
            </Button>

            <Button
              onClick={() => setDialog('modify')}
            >
              Modify
            </Button>

            <Button
              variant="danger"
              onClick={() => setDialog('reject')}
            >
              Reject
            </Button>
          </>
        ) : rec.deliveryId ? (
          <button
            onClick={() => setPage('deliveries')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-900 hover:underline"
          >
            View delivery {rec.deliveryId}
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <p className="text-sm text-gray-500">
            No delivery was created.
          </p>
        )}
      </footer>

      <ConfirmDialog
        open={dialog === 'approve'}
        title={`Approve ${rec.id}?`}
        confirmLabel={busy ? 'Approving...' : 'Approve'}
        onCancel={() => !busy && setDialog(null)}
        onConfirm={handleApprove}
      >
        Stock will move from available to allocated and a delivery
        will be created for {shelterName(state, rec.shelterId)}.
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog === 'reject'}
        title={`Reject ${rec.id}?`}
        confirmLabel="Reject"
        danger
        onCancel={() => setDialog(null)}
        onConfirm={handleReject}
      >
        No stock will be allocated. The linked requests stay open.
      </ConfirmDialog>

      {dialog === 'modify' && (
        <ModifyModal
          rec={rec}
          onClose={() => setDialog(null)}
        />
      )}
    </article>
  )
}
