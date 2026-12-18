
import { useState } from 'react'
import Modal from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import FormField from '../../components/ui/FormField'
import { useApp } from '../../context/AppContext'
import { ITEMS } from '../../data/options'
import type { ItemType } from '../../types'

export default function RecordDonationModal({ onClose }: { onClose: () => void }) {
  const { state, recordDonation } = useApp()

  const [f, setF] = useState({
    volunteerId: state.volunteers[0]?.id ?? '',
    item: ITEMS[0] as string,
    qty: '',
    location: '',
    notes: '',
  })

  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  const set = (k: keyof typeof f) => (v: string) =>
    setF((p) => ({ ...p, [k]: v }))

  const submit = async () => {
    const e: Record<string, string> = {}

    if (!f.volunteerId) e.volunteerId = 'Select a volunteer'
    if (!(Number(f.qty) > 0) || !Number.isInteger(Number(f.qty))) {
      e.qty = 'Enter a whole number greater than 0'
    }
    if (!f.location.trim()) e.location = 'Location is required'

    setErrors(e)
    if (Object.keys(e).length) return

    setSubmitting(true)

    try {
      const result = await recordDonation({
        volunteerId: f.volunteerId,
        item: f.item as ItemType,
        qty: Number(f.qty),
        location: f.location.trim(),
        notes: f.notes.trim(),
      })

      if (result.ok) onClose()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Record Donation"
      description="Recorded donations remain pending until verified by a coordinator."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={submit} disabled={submitting}>
            {submitting ? 'Recording...' : 'Record donation'}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FormField
            label="Volunteer"
            as="select"
            options={state.volunteers.map((v) => ({
              value: v.id,
              label: v.name,
            }))}
            value={f.volunteerId}
            error={errors.volunteerId}
            onChange={set('volunteerId')}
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
            label="Collection location"
            value={f.location}
            error={errors.location}
            onChange={set('location')}
          />
        </div>

        <div className="sm:col-span-2">
          <FormField
            label="Notes"
            as="textarea"
            value={f.notes}
            onChange={set('notes')}
          />
        </div>
      </div>
    </Modal>
  )
}
