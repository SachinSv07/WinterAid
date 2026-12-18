import { useState } from 'react'
import Modal from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import FormField from '../../components/ui/FormField'
import { useApp } from '../../context/AppContext'
import { availableOf } from '../../context/selectors'
import type { LineItem, Recommendation } from '../../types'

interface Props { rec: Recommendation; onClose: () => void }

export default function ModifyModal({ rec, onClose }: Props) {
  const { state, approveRecommendation } = useApp()
  const [vals, setVals] = useState<Record<string, string>>(() => Object.fromEntries(rec.recommended.map((l) => [l.item, String(l.qty)])))
  const [errors, setErrors] = useState<Record<string, string>>({})

  const submit = () => {
    const errs: Record<string, string> = {}
    const qtys: LineItem[] = rec.recommended.map((l) => {
      const n = Number(vals[l.item])
      const avail = availableOf(state, l.item)
      if (vals[l.item].trim() === '' || !Number.isInteger(n) || n < 0) errs[l.item] = 'Enter a whole number, 0 or more'
      else if (n > avail) errs[l.item] = `Cannot exceed ${avail} available`
      return { item: l.item, qty: n }
    })
    setErrors(errs)
    if (Object.keys(errs).length) return
    if (approveRecommendation(rec.id, qtys).ok) onClose()
  }

  return (
    <Modal open onClose={onClose} title={`Modify ${rec.id}`} description="Adjust quantities, then approve the modified allocation."
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={submit}>Approve modified</Button></>}>
      <div className="space-y-4">
        {rec.recommended.map((l) => (
          <FormField key={l.item} label={`${l.item} (${availableOf(state, l.item)} available)`} type="number" min={0}
            value={vals[l.item]} error={errors[l.item]} onChange={(v) => setVals((p) => ({ ...p, [l.item]: v }))} />
        ))}
      </div>
    </Modal>
  )
}
