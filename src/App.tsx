import { useState } from 'react'
import type { ComponentType } from 'react'
import type { PageKey } from './types'
import { LogOut } from 'lucide-react'

import { useApp } from './context/AppContext'
import DashboardLayout from './components/layout/DashboardLayout'

import Overview from './pages/Overview'
import Shelters from './pages/Shelters'
import Requests from './pages/Requests'
import Inventory from './pages/Inventory'
import Allocation from './pages/Allocation'
import Assistant from './pages/Assistant'
import Volunteers from './pages/Volunteers'
import Deliveries from './pages/Deliveries'
import ActivityLog from './pages/ActivityLog'
import Settings from './pages/Settings'

import VolunteerApp from './pages/volunteer/VolunteerApp'
import WelcomePage from './pages/auth/WelcomePage'
import CoordinatorLogin from './pages/auth/CoordinatorLogin'
import { readCoordinatorSession, writeCoordinatorSession } from './pages/auth/coordinatorSession'

const pages: Record<PageKey, ComponentType> = {
  overview: Overview,
  shelters: Shelters,
  requests: Requests,
  inventory: Inventory,
  allocation: Allocation,
  assistant: Assistant,
  volunteers: Volunteers,
  deliveries: Deliveries,
  activity: ActivityLog,
  settings: Settings,
}

// The original dashboard rendering, unchanged, plus a small logout button.
function CoordinatorDashboard({ onLogout }: { onLogout: () => void }) {
  const { page } = useApp()
  const Page = pages[page]

  return (
    <>
      <DashboardLayout>
        <Page />
      </DashboardLayout>
      <button
        type="button"
        onClick={onLogout}
        className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm transition-colors duration-150 hover:bg-gray-50"
      >
        <LogOut className="h-3.5 w-3.5" />
        Log out
      </button>
    </>
  )
}

export default function App() {
  const [coordinator, setCoordinator] = useState<string | null>(readCoordinatorSession)
  const [view, setView] = useState<'welcome' | 'coordinator-login'>('welcome')

  // Volunteer portal keeps its own login and session handling.
  if (window.location.pathname.startsWith('/volunteer')) return <VolunteerApp />

  if (coordinator) {
    return (
      <CoordinatorDashboard
        onLogout={() => {
          writeCoordinatorSession(null)
          setCoordinator(null)
          setView('welcome')
        }}
      />
    )
  }

  if (view === 'coordinator-login') {
    return (
      <CoordinatorLogin
        onBack={() => setView('welcome')}
        onSuccess={(username) => {
          writeCoordinatorSession(username)
          setCoordinator(username)
        }}
      />
    )
  }

  return <WelcomePage onCoordinator={() => setView('coordinator-login')} />
}
