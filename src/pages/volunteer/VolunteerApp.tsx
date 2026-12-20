
import { useState, type FormEvent } from 'react'
import './styles/volunteer.css'

import { VolunteerProvider, useVolunteer } from './VolunteerContext'
import VolunteerLayout from './VolunteerLayout'

import Home from './Home'
import Deliveries from './Deliveries'
import DeliveryDetails from './DeliveryDetails'
import History from './History'
import Profile from './Profile'

import { EmptyState, ErrorBlock, LoadingBlock } from './components/EmptyState'

function VolunteerLogin() {
  const { volunteers, selectVolunteer } = useVolunteer()
  const [volunteerId, setVolunteerId] = useState('')
  const [error, setError] = useState('')

  const handleLogin = (e: FormEvent) => {
    e.preventDefault()

    const id = volunteerId.trim().toUpperCase()
    const volunteer = volunteers.find(
      (v) => v.id.toUpperCase() === id
    )

    if (!volunteer) {
      setError('Volunteer ID not found. Please check your ID.')
      return
    }

    setError('')
    selectVolunteer(volunteer.id)
  }

  return (
    <div className="vp-root">
      <div className="vp-login-wrapper">
        <div className="vp-login-card">
          <div className="vp-login-brand">
            <span className="vp-login-icon">❄</span>
            <div>
              <h1>WinterAid</h1>
              <p>Volunteer Portal</p>
            </div>
          </div>

          <h2>Welcome back</h2>
          <p className="vp-login-description">
            Enter your Volunteer ID to access your assigned deliveries.
          </p>

          <form onSubmit={handleLogin}>
            <label htmlFor="volunteer-id">Volunteer ID</label>

            <input
              id="volunteer-id"
              type="text"
              value={volunteerId}
              onChange={(e) => {
                setVolunteerId(e.target.value)
                setError('')
              }}
              placeholder="Example: V-01"
              autoComplete="username"
              required
            />

            {error && (
              <p className="vp-login-error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" disabled={!volunteerId.trim()}>
              Continue
            </button>
          </form>

          <a className="vp-login-back" href="/">
            Back to welcome page
          </a>

          <p className="vp-login-note">
            Demo access: use the Volunteer ID provided by your coordinator.
          </p>
        </div>
      </div>
    </div>
  )
}

function Screen() {
  const {
    loadState,
    error,
    reload,
    volunteers,
    me,
    tab,
    openId,
  } = useVolunteer()

  if (loadState === 'loading') {
    return <LoadingBlock label="Loading volunteer information…" />
  }

  if (loadState === 'error') {
    return <ErrorBlock message={error} onRetry={() => void reload()} />
  }

  if (volunteers.length === 0) {
    return (
      <div className="vp-card">
        <EmptyState
          title="No volunteers found"
          text="Add volunteers in the coordinator dashboard before logging in."
        />
      </div>
    )
  }

  if (!me) return <VolunteerLogin />

  if (openId) return <DeliveryDetails id={openId} />

  return tab === 'home'
    ? <Home />
    : tab === 'deliveries'
      ? <Deliveries />
      : tab === 'history'
        ? <History />
        : <Profile />
}

function VolunteerGate() {
  const { me } = useVolunteer()

  if (!me) return <Screen />

  return (
    <VolunteerLayout>
      <Screen />
    </VolunteerLayout>
  )
}

export default function VolunteerApp() {
  return (
    <VolunteerProvider>
      <VolunteerGate />
    </VolunteerProvider>
  )
}
