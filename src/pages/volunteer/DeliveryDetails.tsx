import { useState } from 'react'
import { ArrowLeft, Flag } from 'lucide-react'
import { useVolunteer } from './VolunteerContext'
import { NEXT, formatDate, isOverdue } from './utils'
import { StatusBadge, Tracker } from './components/DeliveryStatus'
import { EmptyState } from './components/EmptyState'
import Modal from './components/Modal'
import ReportIssue from './ReportIssue'

export default function DeliveryDetails({ id }: { id: string }) {
  const { me, myDeliveries, shelterOf, openDelivery, updateStatus, busy, issues } = useVolunteer()
  const [confirm, setConfirm] = useState(false)
  const [report, setReport] = useState(false)
  const d = myDeliveries.find((x) => x.id === id)

  const back = <button className="vp-link vp-back" onClick={() => openDelivery(null)}><ArrowLeft size={16} />Back</button>
  if (!d || !me) return <div className="vp-stack">{back}<div className="vp-card"><EmptyState title="Delivery not found" text="It may have been reassigned or removed." /></div></div>

  const shelter = shelterOf(d.shelterId)
  const next = NEXT[d.status]
  const mine = issues.filter((i) => i.deliveryId === d.id)
  const act = async () => { if (next?.to === 'Completed') setConfirm(true); else if (next) await updateStatus(d.id, next.to) }
  const finish = async () => { const ok = await updateStatus(d.id, 'Completed'); if (ok) setConfirm(false) }

  return (
    <div className="vp-stack">
      {back}
      <div className="vp-title-row">
        <h1 className="vp-h1">{d.id}</h1>
        <div className="vp-row-gap">{isOverdue(d) && <span className="vp-badge vp-badge-red">Overdue</span>}<StatusBadge status={d.status} /></div>
      </div>

      <section className="vp-card vp-pad"><div className="vp-section-head"><h2>Progress</h2></div><Tracker status={d.status} /></section>

      <section className="vp-card vp-pad vp-actions">
        {next && <button className="vp-btn vp-btn-primary vp-btn-block" disabled={busy} onClick={act}>{busy ? 'Updating…' : next.label}</button>}
        {d.status === 'Completed' && <p className="vp-hint">This delivery is complete. Thank you.</p>}
        {d.status !== 'Completed' && <button className="vp-btn vp-btn-secondary vp-btn-block" onClick={() => setReport(true)}><Flag size={16} />Report an issue</button>}
      </section>

      <section className="vp-card vp-pad">
        <div className="vp-section-head"><h2>Delivery information</h2></div>
        <dl className="vp-dl">
          <div><dt>Destination</dt><dd>{shelter?.name ?? d.shelterId}</dd></div>
          {shelter?.location && <div><dt>Address</dt><dd>{shelter.location}</dd></div>}
          <div><dt>Scheduled</dt><dd>{formatDate(d.scheduledDate)}</dd></div>
          <div><dt>Volunteer</dt><dd>{me.name}</dd></div>
        </dl>
      </section>

      <section className="vp-card vp-pad">
        <div className="vp-section-head"><h2>Items</h2></div>
        <ul className="vp-items">{d.items.map((i) => <li key={i.item}><span>{i.item}</span><strong>{i.qty}</strong></li>)}</ul>
      </section>

      {mine.length > 0 && (
        <section className="vp-card vp-pad">
          <div className="vp-section-head"><h2>Reported issues</h2><span className="vp-badge vp-badge-grey">Demo, not saved</span></div>
          <ul className="vp-items">{mine.map((i) => <li key={i.id}><span>{i.category}<small>{i.description}</small></span></li>)}</ul>
        </section>
      )}

      <Modal open={confirm} title="Mark delivery as completed?" onClose={() => setConfirm(false)} locked={busy}
        footer={<><button className="vp-btn vp-btn-secondary" onClick={() => setConfirm(false)} disabled={busy}>Not yet</button>
          <button className="vp-btn vp-btn-primary" onClick={finish} disabled={busy}>{busy ? 'Saving…' : 'Yes, completed'}</button></>}>
        <p className="vp-sub">Confirm that all items for {d.id} were handed over at {shelter?.name ?? d.shelterId}. This cannot be undone from the portal.</p>
      </Modal>
      {report && <ReportIssue deliveryId={d.id} onClose={() => setReport(false)} />}
    </div>
  )
}
