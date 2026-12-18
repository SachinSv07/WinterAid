import { useState, type ReactNode } from 'react'
import PageHeader from '../components/ui/PageHeader'
import FormField from '../components/ui/FormField'
import Toggle from '../components/ui/Toggle'
import Button from '../components/ui/Button'
import { useToast } from '../components/ui/Toast'

const Card = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="rounded-lg border border-gray-200 bg-white">
    <h3 className="border-b border-gray-100 px-4 py-3 text-sm font-semibold text-gray-900">{title}</h3>
    <div className="p-4">{children}</div>
  </section>
)

export default function Settings() {
  const toast = useToast()
  const [org, setOrg] = useState({ name: 'WinterAid Relief Network', region: 'Chennai Metropolitan Region', email: 'ops@winteraid.org', phone: '+91 44 5550 0100' })
  const [me, setMe] = useState({ name: 'Ananya Krishnan', role: 'Relief Coordinator', email: 'ananya@winteraid.org' })
  const [notif, setNotif] = useState({ urgent: true, delayed: true, lowStock: true, digest: false })
  const [prefs, setPrefs] = useState({ compact: false, landing: 'Overview', autoRefresh: true })
  const [errors, setErrors] = useState<Record<string, string>>({})

  const save = () => {
    const e: Record<string, string> = {}
    if (!org.name.trim()) e.orgName = 'Organisation name is required'
    if (!me.name.trim()) e.meName = 'Name is required'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(me.email)) e.meEmail = 'Enter a valid email address'
    setErrors(e)
    if (Object.keys(e).length) return toast('Fix the highlighted fields before saving', 'error')
    toast('Settings saved')
  }

  return (
    <>
      <PageHeader title="Settings" description="Organisation details, your profile and dashboard preferences."
        action={<Button variant="primary" onClick={save}>Save changes</Button>} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Organisation">
          <div className="space-y-4">
            <FormField label="Organisation name" value={org.name} error={errors.orgName} onChange={(v) => setOrg({ ...org, name: v })} />
            <FormField label="Operating region" value={org.region} onChange={(v) => setOrg({ ...org, region: v })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Contact email" value={org.email} onChange={(v) => setOrg({ ...org, email: v })} />
              <FormField label="Contact phone" value={org.phone} onChange={(v) => setOrg({ ...org, phone: v })} />
            </div>
          </div>
        </Card>
        <Card title="Coordinator profile">
          <div className="space-y-4">
            <FormField label="Full name" value={me.name} error={errors.meName} onChange={(v) => setMe({ ...me, name: v })} />
            <FormField label="Role" value={me.role} onChange={(v) => setMe({ ...me, role: v })} />
            <FormField label="Email" type="email" value={me.email} error={errors.meEmail} onChange={(v) => setMe({ ...me, email: v })} />
          </div>
        </Card>
        <Card title="Notifications">
          <div className="divide-y divide-gray-100">
            <Toggle label="Urgent requests" description="Critical or high-priority shelter requests" checked={notif.urgent} onChange={(v) => setNotif({ ...notif, urgent: v })} />
            <Toggle label="Delayed deliveries" description="When a delivery is marked delayed" checked={notif.delayed} onChange={(v) => setNotif({ ...notif, delayed: v })} />
            <Toggle label="Low stock alerts" description="When an item drops below its threshold" checked={notif.lowStock} onChange={(v) => setNotif({ ...notif, lowStock: v })} />
            <Toggle label="Daily digest" description="A summary email each morning" checked={notif.digest} onChange={(v) => setNotif({ ...notif, digest: v })} />
          </div>
        </Card>
        <Card title="Dashboard preferences">
          <div className="space-y-4">
            <FormField label="Default landing page" as="select" value={prefs.landing} onChange={(v) => setPrefs({ ...prefs, landing: v })}
              options={['Overview', 'Requests', 'AI Allocation Centre', 'Deliveries']} />
            <div className="divide-y divide-gray-100">
              <Toggle label="Compact mode" description="Tighter spacing in tables and lists" checked={prefs.compact} onChange={(v) => setPrefs({ ...prefs, compact: v })} />
              <Toggle label="Auto-refresh data" description="Keep dashboards live while open" checked={prefs.autoRefresh} onChange={(v) => setPrefs({ ...prefs, autoRefresh: v })} />
            </div>
          </div>
        </Card>
      </div>
    </>
  )
}
