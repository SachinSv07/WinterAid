import { useState } from 'react'
import Modal from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import FormField from '../../components/ui/FormField'
import { useApp } from '../../context/AppContext'
import type { Priority, ShelterStatus } from '../../types'

const blank = { name: '', location: '', people: '', status: 'Active', priority: 'Medium', contactName: '', contactPhone: '', contactEmail: '' }
const emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const phoneRx = /^\+?[\d\s()-]{7,15}$/

export default function AddShelterModal({ onClose }: { onClose: () => void }) {
  const { addShelter } = useApp()
  const [f, setF] = useState(blank)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = (k: keyof typeof blank) => (v: string) => setF((p) => ({ ...p, [k]: v }))

  const submit = () => {
    const e: Record<string, string> = {}
    if (!f.name.trim()) e.name = 'Name is required'
    if (!f.location.trim()) e.location = 'Location is required'
    if (!(Number(f.people) > 0)) e.people = 'Enter a number greater than 0'
    if (!emailRx.test(f.contactEmail.trim())) e.contactEmail = 'Enter a valid email address'
    if (!phoneRx.test(f.contactPhone.trim())) e.contactPhone = 'Enter a valid phone number'
    setErrors(e)
    if (Object.keys(e).length) return
    addShelter({
      name: f.name.trim(), location: f.location.trim(), peopleSupported: Number(f.people),
      status: f.status as ShelterStatus, priority: f.priority as Priority,
      contactName: f.contactName.trim() || 'Not provided', contactPhone: f.contactPhone.trim(), contactEmail: f.contactEmail.trim(),
    })
    onClose()
  }

  return (
    <Modal open onClose={onClose} title="Add Shelter" description="Register a new shelter in the relief network."
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={submit}>Add shelter</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><FormField label="Shelter name" value={f.name} error={errors.name} onChange={set('name')} /></div>
        <FormField label="Location" value={f.location} error={errors.location} onChange={set('location')} />
        <FormField label="People supported" type="number" min={1} value={f.people} error={errors.people} onChange={set('people')} />
        <FormField label="Status" as="select" options={['Active', 'At Capacity', 'Closed']} value={f.status} onChange={set('status')} />
        <FormField label="Priority" as="select" options={['Critical', 'High', 'Medium', 'Low']} value={f.priority} onChange={set('priority')} />
        <FormField label="Contact name" value={f.contactName} onChange={set('contactName')} />
        <FormField label="Contact phone" value={f.contactPhone} error={errors.contactPhone} onChange={set('contactPhone')} />
        <div className="sm:col-span-2"><FormField label="Contact email" type="email" value={f.contactEmail} error={errors.contactEmail} onChange={set('contactEmail')} /></div>
      </div>
    </Modal>
  )
}
