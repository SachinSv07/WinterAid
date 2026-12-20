import { useState } from 'react'
import { CheckCircle2, Info } from 'lucide-react'
import Modal from './components/Modal'
import { useVolunteer } from './VolunteerContext'

const CATEGORIES = ['Road blocked', 'Vehicle breakdown', 'Shelter unavailable', 'Missing items', 'Damaged items', 'Other']

/**
 * DEMO ONLY. The existing API has no issue-reporting endpoint, so nothing here is sent to AWS.
 * When an endpoint exists, replace `submitDemoIssue` in VolunteerContext with a real call.
 */
export default function ReportIssue({ deliveryId, onClose }: { deliveryId: string; onClose: () => void }) {
  const { submitDemoIssue } = useVolunteer()
  const [category, setCategory] = useState(CATEGORIES[0])
  const [description, setDescription] = useState('')
  const [details, setDetails] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)

  const submit = async () => {
    if (description.trim().length < 10) return setError('Please describe the problem in at least 10 characters.')
    setError(''); setSending(true)
    try {
      await submitDemoIssue({ deliveryId, category, description: description.trim(), details: details.trim() })
      setDone(true)
    } catch { setError('Could not record the report. Please try again.') } finally { setSending(false) }
  }

  return (
    <Modal open title={`Report an issue · ${deliveryId}`} onClose={onClose} locked={sending}
      footer={done ? <button className="vp-btn vp-btn-primary" onClick={onClose}>Close</button> : (
        <>
          <button className="vp-btn vp-btn-secondary" onClick={onClose} disabled={sending}>Cancel</button>
          <button className="vp-btn vp-btn-primary" onClick={submit} disabled={sending}>{sending ? 'Submitting…' : 'Submit report'}</button>
        </>
      )}>
      <div className="vp-notice"><Info size={16} /><p><strong>Demonstration only.</strong> Issue reporting is not connected to the WinterAid backend yet. Reports stay in this browser session and are not sent to the coordination team.</p></div>
      {done ? (
        <div className="vp-empty"><span className="vp-empty-icon vp-ok"><CheckCircle2 size={22} /></span><h3>Report recorded (demo)</h3><p>It was stored locally for this session only. Contact your coordinator directly for urgent problems.</p></div>
      ) : (
        <div className="vp-form">
          <label>Issue category
            <select value={category} onChange={(e) => setCategory(e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
          </label>
          <label>What happened?
            <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short description of the problem" aria-invalid={!!error} />
          </label>
          <label>Additional details <span className="vp-opt">(optional)</span>
            <textarea rows={3} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Location, items affected, anything the coordinator should know" />
          </label>
          {error && <p className="vp-error" role="alert">{error}</p>}
        </div>
      )}
    </Modal>
  )
}
