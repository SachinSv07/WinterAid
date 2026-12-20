import './styles/volunteer.css'
import { VolunteerProvider, useVolunteer } from './VolunteerContext'
import VolunteerLayout from './VolunteerLayout'
import Home from './Home'
import Deliveries from './Deliveries'
import DeliveryDetails from './DeliveryDetails'
import History from './History'
import Profile from './Profile'
import { EmptyState, ErrorBlock, LoadingBlock } from './components/EmptyState'

function Screen() {
  const { loadState, error, reload, me, tab, openId } = useVolunteer()
  if (loadState === 'loading') return <LoadingBlock label="Loading your deliveries…" />
  if (loadState === 'error') return <ErrorBlock message={error} onRetry={() => void reload()} />
  if (!me) return <div className="vp-card"><EmptyState title="No volunteers found" text="Add a volunteer in the coordinator dashboard to preview this portal." /></div>
  if (openId) return <DeliveryDetails id={openId} />
  return tab === 'home' ? <Home /> : tab === 'deliveries' ? <Deliveries /> : tab === 'history' ? <History /> : <Profile />
}

export default function VolunteerApp() {
  return (
    <VolunteerProvider>
      <VolunteerLayout><Screen /></VolunteerLayout>
    </VolunteerProvider>
  )
}
