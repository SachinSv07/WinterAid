import type { ReactNode } from 'react'
import { Home, Truck, History, User, Snowflake, FlaskConical } from 'lucide-react'
import { useVolunteer, type Tab } from './VolunteerContext'
import { initials, isActive } from './utils'

const NAV: { key: Tab; label: string; icon: typeof Home }[] = [
  { key: 'home', label: 'Home', icon: Home },
  { key: 'deliveries', label: 'My Deliveries', icon: Truck },
  { key: 'history', label: 'History', icon: History },
  { key: 'profile', label: 'Profile', icon: User },
]

const pillTone = (a: string) => (a === 'Available' ? 'green' : a === 'Assigned' ? 'blue' : 'grey')

export default function VolunteerLayout({ children }: { children: ReactNode }) {
  const { me, volunteers, selectVolunteer, tab, setTab, myDeliveries } = useVolunteer()
  const active = myDeliveries.filter(isActive).length

  const nav = (cls: string) => NAV.map(({ key, label, icon: Icon }) => (
    <button key={cls + key} className={`${cls} ${tab === key ? 'is-on' : ''}`} aria-current={tab === key ? 'page' : undefined} onClick={() => setTab(key)}>
      <Icon size={20} /><span>{label}</span>{key === 'deliveries' && active > 0 && <em>{active}</em>}
    </button>
  ))

  return (
    <div className="vp-root">
      <div className="vp-dev">
        <FlaskConical size={14} />
        <span>Development mode: acting as</span>
        <select aria-label="Development volunteer" value={me?.id ?? ''} onChange={(e) => selectVolunteer(e.target.value)}>
          {volunteers.map((v) => <option key={v.id} value={v.id}>{v.name} ({v.id})</option>)}
        </select>
        <span className="vp-dev-note">Not authentication.</span>
        <a href="/">Coordinator dashboard</a>
      </div>
      <div className="vp-shell">
        <aside className="vp-sidebar">
          <div className="vp-brand"><span><Snowflake size={18} /></span><div><strong>WinterAid</strong><small>Volunteer Portal</small></div></div>
          <nav aria-label="Volunteer navigation">{nav('vp-nav-item')}</nav>
        </aside>
        <div className="vp-main">
          <header className="vp-topbar">
            <div className="vp-brand vp-brand-mobile"><span><Snowflake size={16} /></span><strong>WinterAid</strong></div>
            <div className="vp-top-right">
              {me && <span className={`vp-badge vp-badge-${pillTone(me.availability)}`}>{me.availability}</span>}
              {me && <><span className="vp-top-name">{me.name}</span><span className="vp-avatar">{initials(me.name)}</span></>}
            </div>
          </header>
          <main className="vp-content">{children}</main>
        </div>
      </div>
      <nav className="vp-bottomnav" aria-label="Volunteer navigation">{nav('vp-bn-item')}</nav>
    </div>
  )
}
