import { createContext, useContext, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import type { ActionResult, AppState, Availability, DeliveryStatus, ItemType, LineItem, PageKey, Priority, RequestStatus, Shelter } from '../types'
import { initialState } from '../data'
import { useToast } from '../components/ui/Toast'
import * as rules from './rules'

interface Actions {
  addShelter: (input: Omit<Shelter, 'id' | 'lastUpdated'>) => ActionResult
  createRequest: (input: { shelterId: string; item: ItemType; qty: number; priority: Priority; notes: string }) => ActionResult
  updateRequestStatus: (id: string, status: RequestStatus) => ActionResult
  recordDonation: (input: { volunteerId: string; item: ItemType; qty: number; location: string; notes: string }) => ActionResult
  approveRecommendation: (id: string, qtys?: LineItem[]) => ActionResult
  rejectRecommendation: (id: string) => ActionResult
  assignVolunteer: (deliveryId: string, volunteerId: string) => ActionResult
  updateDeliveryStatus: (id: string, status: DeliveryStatus) => ActionResult
  setVolunteerAvailability: (id: string, a: Availability) => ActionResult
}

interface Ctx extends Actions {
  state: AppState
  page: PageKey
  setPage: (p: PageKey) => void
}

const AppCtx = createContext<Ctx | null>(null)
export const useApp = () => {
  const c = useContext(AppCtx)
  if (!c) throw new Error('useApp must be used inside AppProvider')
  return c
}

interface Action { rule: rules.Rule; at: number }
const reducer = (s: AppState, a: Action) => a.rule(s, a.at).state

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState)
  const [page, setPage] = useState<PageKey>('overview')
  const toast = useToast()
  const ref = useRef(state)
  ref.current = state

  const value = useMemo<Ctx>(() => {
    const exec = (rule: rules.Rule): ActionResult => {
      const at = Date.now()
      const out = rule(ref.current, at)
      if (out.result.ok) {
        ref.current = out.state
        dispatch({ rule, at })
      }
      toast(out.result.message, out.result.ok ? 'success' : 'error')
      return out.result
    }
    return {
      state, page, setPage,
      addShelter: (i) => exec(rules.addShelter(i)),
      createRequest: (i) => exec(rules.createRequest(i)),
      updateRequestStatus: (id, st) => exec(rules.updateRequestStatus(id, st)),
      recordDonation: (i) => exec(rules.recordDonation(i)),
      approveRecommendation: (id, q) => exec(rules.approveRecommendation(id, q)),
      rejectRecommendation: (id) => exec(rules.rejectRecommendation(id)),
      assignVolunteer: (d, v) => exec(rules.assignVolunteer(d, v)),
      updateDeliveryStatus: (id, st) => exec(rules.updateDeliveryStatus(id, st)),
      setVolunteerAvailability: (id, a) => exec(rules.setVolunteerAvailability(id, a)),
    }
  }, [state, page, toast])

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>
}
