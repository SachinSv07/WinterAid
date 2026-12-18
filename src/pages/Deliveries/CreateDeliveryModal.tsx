
import { useMemo, useState } from 'react'
import Modal from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import FormField from '../../components/ui/FormField'
import { useApp } from '../../context/AppContext'
import { ITEMS } from '../../data/options'
import type { ItemType } from '../../types'

interface ItemRow {
  item: string
  qty: string
}

export default function CreateDeliveryModal({
  onClose,
}: {
  onClose: () => void
}) {
  const { state, createDelivery } = useApp()

  const [shelterId, setShelterId] = useState(
    state.shelters[0]?.id ?? ''
  )

  const [volunteerId, setVolunteerId] = useState('')

  const [scheduledDate, setScheduledDate] = useState(
    new Date().toISOString().slice(0, 10)
  )

  const [items, setItems] = useState<ItemRow[]>([
    { item: ITEMS[0], qty: '' },
  ])

  const [requestIds, setRequestIds] = useState<string[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  const availableVolunteers = state.volunteers.filter(
    (v) => v.availability === 'Available'
  )

  const shelterRequests = useMemo(
    () =>
      state.requests.filter(
        (r) =>
          r.shelterId === shelterId &&
          r.status !== 'Fulfilled' &&
          r.status !== 'Rejected'
      ),
    [state.requests, shelterId]
  )

  const updateItem = (
    index: number,
    key: keyof ItemRow,
    value: string
  ) => {
    setItems((current) =>
      current.map((row, i) =>
        i === index ? { ...row, [key]: value } : row
      )
    )
  }

  const addItem = () => {
    setItems((current) => [
      ...current,
      { item: ITEMS[0], qty: '' },
    ])
  }

  const removeItem = (index: number) => {
    setItems((current) =>
      current.filter((_, i) => i !== index)
    )
  }

  const toggleRequest = (id: string) => {
    setRequestIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    )
  }

  const submit = async () => {
    if (submitting) return

    const nextErrors: Record<string, string> = {}

    if (!shelterId) {
      nextErrors.shelterId = 'Select a shelter'
    }

    if (!scheduledDate) {
      nextErrors.scheduledDate = 'Select a delivery date'
    }

    if (items.length === 0) {
      nextErrors.items = 'Add at least one item'
    }

    items.forEach((row, index) => {
      if (
        !(Number(row.qty) > 0) ||
        !Number.isInteger(Number(row.qty))
      ) {
        nextErrors[`qty-${index}`] =
          'Enter a whole number greater than 0'
      }
    })

    const selectedItems = items.map((row) => row.item)

    if (
      new Set(selectedItems).size !== selectedItems.length
    ) {
      nextErrors.items =
        'Each item type can only be added once. Edit its quantity instead.'
    }

    setErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)

    try {
      const result = await createDelivery({
        shelterId,
        ...(volunteerId ? { volunteerId } : {}),
        items: items.map((row) => ({
          item: row.item as ItemType,
          qty: Number(row.qty),
        })),
        scheduledDate,
        requestIds,
      })

      if (result.ok) {
        onClose()
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      onClose={submitting ? () => {} : onClose}
      title="Create Delivery"
      description="Schedule supplies for a shelter and optionally assign a volunteer."
      footer={
        <>
          <Button onClick={onClose} disabled={submitting}>
            Cancel
          </Button>

          <Button
            variant="primary"
            onClick={submit}
            disabled={submitting}
          >
            {submitting ? 'Creating...' : 'Create delivery'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <FormField
          label="Shelter"
          as="select"
          options={state.shelters.map((s) => ({
            value: s.id,
            label: s.name,
          }))}
          value={shelterId}
          error={errors.shelterId}
          onChange={(value) => {
            setShelterId(value)
            setRequestIds([])
          }}
        />

        <FormField
          label="Volunteer (optional)"
          as="select"
          options={[
            { value: '', label: 'Leave unassigned' },
            ...availableVolunteers.map((v) => ({
              value: v.id,
              label: v.name,
            })),
          ]}
          value={volunteerId}
          onChange={setVolunteerId}
        />

        <FormField
          label="Scheduled date"
          type="date"
          value={scheduledDate}
          onChange={setScheduledDate}
        />

        <div>
          <div className="mb-3 flex items-center justify-between">
            <label className="text-sm font-medium text-gray-900">
              Delivery items
            </label>

            <Button onClick={addItem} disabled={submitting}>
              Add item
            </Button>
          </div>

          <div className="space-y-3">
            {items.map((row, index) => (
              <div
                key={index}
                className="grid grid-cols-[1fr_100px_auto] items-start gap-2"
              >
                <FormField
                  label={index === 0 ? 'Item' : ''}
                  as="select"
                  options={ITEMS}
                  value={row.item}
                  onChange={(value) =>
                    updateItem(index, 'item', value)
                  }
                />

                <FormField
                  label={index === 0 ? 'Quantity' : ''}
                  type="number"
                  min={1}
                  value={row.qty}
                  error={errors[`qty-${index}`]}
                  onChange={(value) =>
                    updateItem(index, 'qty', value)
                  }
                />

                <div className={index === 0 ? 'pt-6' : 'pt-1'}>
                  <Button
                    onClick={() => removeItem(index)}
                    disabled={
                      items.length === 1 || submitting
                    }
                  >
                    Remove
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {errors.items && (
            <p className="mt-2 text-xs text-red-600">
              {errors.items}
            </p>
          )}
        </div>

        {shelterRequests.length > 0 && (
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-900">
              Link shelter requests (optional)
            </label>

            <div className="space-y-2 rounded-lg border border-gray-200 p-3">
              {shelterRequests.map((request) => (
                <label
                  key={request.id}
                  className="flex cursor-pointer items-center gap-2 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={requestIds.includes(request.id)}
                    onChange={() => toggleRequest(request.id)}
                    disabled={submitting}
                  />

                  <span>
                    {request.item} — {request.qtyRequested} requested
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
