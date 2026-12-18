
import { useState } from 'react'
import Modal from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import FormField from '../../components/ui/FormField'
import { useApp } from '../../context/AppContext'
import { availableOf } from '../../context/selectors'
import type { LineItem, Recommendation } from '../../types'

interface Props {
  rec: Recommendation
  onClose: () => void
}

export default function ModifyModal({
  rec,
  onClose,
}: Props) {
  const { state, approveRecommendation } = useApp()

  const [vals, setVals] = useState<Record<string, string>>(
    () =>
      Object.fromEntries(
        rec.recommended.map((item) => [
          item.item,
          String(item.qty),
        ])
      )
  )

  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    const nextErrors: Record<string, string> = {}

    const quantities: LineItem[] = rec.recommended.map(
      (item) => {
        const raw = vals[item.item] ?? ''
        const quantity = Number(raw)
        const available = availableOf(state, item.item)

        if (
          raw.trim() === '' ||
          !Number.isInteger(quantity) ||
          quantity < 0
        ) {
          nextErrors[item.item] =
            'Enter a whole number, 0 or more'
        } else if (quantity > available) {
          nextErrors[item.item] =
            `Cannot exceed ${available} available`
        }

        return {
          item: item.item,
          qty: quantity,
        }
      }
    )

    setErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0) return

    if (!quantities.some((item) => item.qty > 0)) {
      setErrors({
        general: 'Allocate at least one item',
      })
      return
    }

    setBusy(true)

    try {
      const result = await approveRecommendation(
        rec.id,
        quantities
      )

      if (result.ok) {
        onClose()
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={() => !busy && onClose()}
      title={`Modify ${rec.id}`}
      description="Adjust quantities, then approve the modified allocation."
      footer={
        <>
          <Button
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </Button>

          <Button
            variant="primary"
            onClick={submit}
            disabled={busy}
          >
            {busy ? 'Approving...' : 'Approve modified'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {rec.recommended.map((item) => (
          <FormField
            key={item.item}
            label={`${item.item} (${availableOf(state, item.item)} available)`}
            type="number"
            min={0}
            value={vals[item.item]}
            error={errors[item.item]}
            onChange={(value) =>
              setVals((previous) => ({
                ...previous,
                [item.item]: value,
              }))
            }
          />
        ))}

        {errors.general && (
          <p className="text-sm text-red-600">
            {errors.general}
          </p>
        )}
      </div>
    </Modal>
  )
}
