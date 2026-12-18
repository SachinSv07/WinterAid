
import { useState } from 'react'
import Modal from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import FormField from '../../components/ui/FormField'
import { useApp } from '../../context/AppContext'
import { ITEMS, PRIORITIES } from '../../data/options'
import type { ItemType, Priority } from '../../types'

export default function CreateRequestModal({ onClose }: { onClose: () => void }) {
  const { state, createRequest } = useApp()

  const [f, setF] = useState({
    shelterId: state.shelters[0]?.id ?? '',
    item: ITEMS[0] as string,
    qty: '',
    priority: 'Medium',
    notes: '',
  })

  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  const set = (k: keyof typeof f) => (v: string) =>
    setF((p) => ({ ...p, [k]: v }))

  const submit = async () => {
    if (submitting) return

    const e: Record<string, string> = {}

    if (!f.shelterId) e.shelterId = 'Select a shelter'

    if (
      !(Number(f.qty) > 0) ||
      !Number.isInteger(Number(f.qty))
    ) {
      e.qty = 'Enter a whole number greater than 0'
    }

    setErrors(e)

    if (Object.keys(e).length) return

    setSubmitting(true)

    try {
      const result = await createRequest({
        shelterId: f.shelterId,
        item: f.item as ItemType,
        qty: Number(f.qty),
        priority: f.priority as Priority,
        notes: f.notes.trim(),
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
      title="Create Request"
      description="Log a new supply request on behalf of a shelter."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            onClick={submit}
            disabled={submitting}
          >
            {submitting ? 'Saving...' : 'Create request'}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FormField
            label="Shelter"
            as="select"
            options={state.shelters.map((s) => ({
              value: s.id,
              label: s.name,
            }))}
            value={f.shelterId}
            error={errors.shelterId}
            onChange={set('shelterId')}
          />
        </div>

        <FormField
          label="Item"
          as="select"
          options={ITEMS}
          value={f.item}
          onChange={set('item')}
        />

        <FormField
          label="Quantity"
          type="number"
          min={1}
          value={f.qty}
          error={errors.qty}
          onChange={set('qty')}
        />

        <div className="sm:col-span-2">
          <FormField
            label="Priority"
            as="select"
            options={PRIORITIES}
            value={f.priority}
            onChange={set('priority')}
          />
        </div>

        <div className="sm:col-span-2">
          <FormField
            label="Notes"
            as="textarea"
            value={f.notes}
            onChange={set('notes')}
            placeholder="Optional context for this request"
          />
        </div>
      </div>
    </Modal>
  )
}
