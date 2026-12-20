  import { Building2, Users, ClipboardList, Package } from 'lucide-react'
  import { useApp } from '../context/AppContext'
  import { kpis } from '../context/selectors'
  import StatCard from '../components/ui/StatCard'
  import UrgentAttention from './Overview/UrgentAttention'
  import { ResourceOverview, RecentActivity, DeliveryOverview } from './Overview/Panels'

  const greeting = () => {
    const h = new Date().getHours()
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
  }

  export default function Overview() {
    const { state } = useApp()
    const k = kpis(state)
    const attention = state.deliveries.some((d) => d.status === 'Delayed') || state.recommendations.some((r) => r.status === 'Pending')
    const date = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

    return (
      <>
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold text-gray-900">{greeting()}, Coordinator</h1>
            <p className="mt-1 text-sm text-gray-500">Here's what's happening across your relief operations today.</p>
          </div>
          <div className="flex items-center gap-3 text-sm text-gray-500">
            <span>{date}</span>
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${attention ? 'border-amber-200 bg-amber-50 text-amber-700' : 'border-green-200 bg-green-50 text-green-700'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${attention ? 'bg-amber-500' : 'bg-green-500'}`} />
              {attention ? 'Action needed' : 'Operations stable'}
            </span>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Active Shelters" value={k.activeShelters} icon={Building2} hint="open across the network" trend={{ dir: 'up', label: '+2 this week', good: true }} />
          <StatCard label="Active Volunteers" value={k.activeVolunteers} icon={Users} hint="available or on duty" trend={{ dir: 'up', label: '+6 this week', good: true }} tone="green" />
          <StatCard label="Pending Requests" value={k.pendingRequests} icon={ClipboardList} hint="awaiting action" trend={{ dir: 'up', label: '+3 today', good: false }} tone="amber" />
          <StatCard label="Available Donations" value={k.availableItems} icon={Package} hint="items in stock" trend={{ dir: 'down', label: '-4% vs last week', good: false }} />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="space-y-6"><UrgentAttention /><DeliveryOverview /></div>
          <div className="space-y-6"><ResourceOverview /><RecentActivity /></div>
        </div>
      </>
    )
  }
