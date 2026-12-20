
import type { ComponentType } from 'react'
import type { PageKey } from './types'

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

function CoordinatorApp() {
  const { page } = useApp()
  const Page = pages[page]

  return (
    <DashboardLayout>
      <Page />
    </DashboardLayout>
  )
}

export default function App() {
  const isVolunteerPortal =
    window.location.pathname.startsWith('/volunteer')

  return isVolunteerPortal
    ? <VolunteerApp />
    : <CoordinatorApp />
}
