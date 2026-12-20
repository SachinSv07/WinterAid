
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import {
  getDeliveries,
  getShelters,
  getVolunteers,
  updateDelivery,
  updateVolunteerAvailability,
} from '../../lib/api'

import type {
  Availability,
  Delivery,
  DeliveryStatus,
  Shelter,
  Volunteer,
} from '../../types'

import { NEXT } from './utils'

export type Tab = 'home' | 'deliveries' | 'history' | 'profile'
export type LoadState = 'loading' | 'ready' | 'error'

export interface DemoIssue {
  id: string
  deliveryId: string
  category: string
  description: string
  details: string
  createdAt: string
}

interface Toast {
  id: number
  kind: 'success' | 'error'
  message: string
}

interface Ctx {
  loadState: LoadState
  error: string
  volunteers: Volunteer[]
  me: Volunteer | undefined
  selectVolunteer: (id: string) => void
  logout: () => void
  myDeliveries: Delivery[]
  shelterOf: (id: string) => Shelter | undefined
  reload: () => Promise<void>
  busy: boolean
  setAvailability: (a: Availability) => Promise<void>
  updateStatus: (deliveryId: string, to: DeliveryStatus) => Promise<boolean>
  tab: Tab
  setTab: (t: Tab) => void
  openId: string | null
  openDelivery: (id: string | null) => void
  issues: DemoIssue[]
  submitDemoIssue: (i: Omit<DemoIssue, 'id' | 'createdAt'>) => Promise<void>
  notify: (message: string, kind?: Toast['kind']) => void
}

const VolunteerCtx = createContext<Ctx | null>(null)

export const useVolunteer = () => {
  const c = useContext(VolunteerCtx)

  if (!c) {
    throw new Error('useVolunteer must be used inside VolunteerProvider')
  }

  return c
}

const DEV_KEY = 'winteraid.dev.volunteerId'

const errMsg = (e: unknown) =>
  e instanceof Error ? e.message : 'Something went wrong'

const readDevId = () => {
  try {
    return localStorage.getItem(DEV_KEY)
  } catch {
    return null
  }
}

const getNavigationFromUrl = (): { tab: Tab; openId: string | null } => {
  const parts = window.location.pathname.split('/').filter(Boolean)

  if (parts[0] !== 'volunteer') {
    return { tab: 'home', openId: null }
  }

  if (parts[1] === 'deliveries' && parts[2]) {
    return {
      tab: 'deliveries',
      openId: decodeURIComponent(parts.slice(2).join('/')),
    }
  }

  const validTabs: Tab[] = ['home', 'deliveries', 'history', 'profile']
  const tab = parts[1] as Tab

  return {
    tab: validTabs.includes(tab) ? tab : 'home',
    openId: null,
  }
}

export function VolunteerProvider({
  children,
}: {
  children: ReactNode
}) {
  const initialNavigation = getNavigationFromUrl()

  const [loadState, setLoadState] = useState<LoadState>('loading')
  const [error, setError] = useState('')
  const [volunteers, setVolunteers] = useState<Volunteer[]>([])
  const [deliveries, setDeliveries] = useState<Delivery[]>([])
  const [shelters, setShelters] = useState<Shelter[]>([])
  const [meId, setMeId] = useState<string | null>(readDevId)
  const [busy, setBusy] = useState(false)

  const [tab, setTabState] = useState<Tab>(initialNavigation.tab)
  const [openId, setOpenId] = useState<string | null>(initialNavigation.openId)

  const [issues, setIssues] = useState<DemoIssue[]>([])
  const [toasts, setToasts] = useState<Toast[]>([])

  const notify = useCallback(
    (message: string, kind: Toast['kind'] = 'success') => {
      const id = Date.now() + Math.random()

      setToasts((t) => [...t, { id, kind, message }])

      setTimeout(
        () => setToasts((t) => t.filter((x) => x.id !== id)),
        4500
      )
    },
    []
  )

  const load = useCallback(
    async (silent: boolean) => {
      if (!silent) setLoadState('loading')

      try {
        const [v, d, s] = await Promise.all([
          getVolunteers(),
          getDeliveries(),
          getShelters().catch(() => [] as Shelter[]),
        ])

        setVolunteers(v)
        setDeliveries(d)
        setShelters(s)
        setError('')
        setLoadState('ready')
      } catch (e) {
        if (silent) {
          notify(`Could not refresh: ${errMsg(e)}`, 'error')
        } else {
          setError(errMsg(e))
          setLoadState('error')
        }
      }
    },
    [notify]
  )

  useEffect(() => {
    void load(false)
  }, [load])

  // Handle browser Back and Forward.
  useEffect(() => {
    const handlePopState = () => {
      const navigation = getNavigationFromUrl()

      setTabState(navigation.tab)
      setOpenId(navigation.openId)
    }

    window.addEventListener('popstate', handlePopState)

    return () => {
      window.removeEventListener('popstate', handlePopState)
    }
  }, [])

  // Only select an explicitly logged-in volunteer.
  const me = useMemo(
    () => volunteers.find((v) => v.id === meId),
    [volunteers, meId]
  )

  const myDeliveries = useMemo(
    () => (me ? deliveries.filter((d) => d.volunteerId === me.id) : []),
    [deliveries, me]
  )

  const shelterOf = useCallback(
    (id: string) => shelters.find((s) => s.id === id),
    [shelters]
  )

  // Navigate to a volunteer tab.
  const setTab = useCallback((t: Tab) => {
    const nextUrl = t === 'home'
      ? '/volunteer'
      : `/volunteer/${t}`

    if (window.location.pathname !== nextUrl) {
      window.history.pushState({}, '', nextUrl)
    }

    setTabState(t)
    setOpenId(null)
  }, [])

  // Open or close delivery details.
  const openDelivery = useCallback((id: string | null) => {
    const nextUrl = id
      ? `/volunteer/deliveries/${encodeURIComponent(id)}`
      : '/volunteer/deliveries'

    if (window.location.pathname !== nextUrl) {
      window.history.pushState({}, '', nextUrl)
    }

    setTabState('deliveries')
    setOpenId(id)
  }, [])

  // Login using a validated volunteer ID.
  const selectVolunteer = useCallback((id: string) => {
    setMeId(id)
    setOpenId(null)
    setTabState('home')

    if (window.location.pathname !== '/volunteer') {
      window.history.pushState({}, '', '/volunteer')
    }

    try {
      localStorage.setItem(DEV_KEY, id)
    } catch {
      // Ignore unavailable local storage.
    }
  }, [])

  // Logout and clear the saved volunteer session.
  const logout = useCallback(() => {
    setMeId(null)
    setOpenId(null)
    setTabState('home')

    try {
      localStorage.removeItem(DEV_KEY)
    } catch {
      // Ignore unavailable local storage.
    }

    window.history.pushState({}, '', '/volunteer')
  }, [])

  // Update volunteer availability.
  const setAvailability = async (a: Availability) => {
    if (!me || busy || me.availability === 'Assigned' || me.availability === a) {
      return
    }

    setBusy(true)

    try {
      const v = await updateVolunteerAvailability(me.id, a)

      setVolunteers((p) =>
        p.map((x) => (x.id === v.id ? v : x))
      )

      notify(`You are now marked ${a.toLowerCase()}`)
    } catch (e) {
      notify(errMsg(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  // Update delivery status.
  const updateStatus = async (
    deliveryId: string,
    to: DeliveryStatus
  ) => {
    const d = myDeliveries.find((x) => x.id === deliveryId)

    if (!d || busy || NEXT[d.status]?.to !== to) {
      notify('That status change is not allowed', 'error')
      return false
    }

    setBusy(true)

    try {
      const updated = await updateDelivery({
        deliveryId,
        status: to,
      })

      setDeliveries((p) =>
        p.map((x) => (x.id === updated.id ? updated : x))
      )

      notify(`Delivery ${deliveryId} is now ${updated.status}`)

      void load(true)

      return true
    } catch (e) {
      notify(errMsg(e), 'error')
      return false
    } finally {
      setBusy(false)
    }
  }

  // Demo-only issue reporting.
  const submitDemoIssue = async (
    i: Omit<DemoIssue, 'id' | 'createdAt'>
  ) => {
    await new Promise((r) => setTimeout(r, 600))

    setIssues((p) => [
      {
        ...i,
        id: `DEMO-${p.length + 1}`,
        createdAt: new Date().toISOString(),
      },
      ...p,
    ])
  }

  const value: Ctx = {
    loadState,
    error,
    volunteers,
    me,
    selectVolunteer,
    logout,
    myDeliveries,
    shelterOf,
    reload: () => load(false),
    busy,
    setAvailability,
    updateStatus,
    tab,
    setTab,
    openId,
    openDelivery,
    issues,
    submitDemoIssue,
    notify,
  }

  return (
    <VolunteerCtx.Provider value={value}>
      {children}

      <div className="vp-toasts" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`vp-toast vp-toast-${t.kind}`}
            role="status"
          >
            {t.message}
          </div>
        ))}
      </div>
    </VolunteerCtx.Provider>
  )
}
