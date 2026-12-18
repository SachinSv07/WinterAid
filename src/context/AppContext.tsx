
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import type {
  ActionResult,
  AppState,
  Availability,
  DeliveryStatus,
  ItemType,
  LineItem,
  PageKey,
  Priority,
  RequestStatus,
  Shelter,
} from '../types'

import { initialState } from '../data'
import { useToast } from '../components/ui/Toast'
import {
  createShelter,
  getShelters,
  createRequest as createRequestApi,
  getRequests,
} from '../lib/api'
import * as rules from './rules'

interface CreateRequestInput {
  shelterId: string
  item: ItemType
  qty: number
  priority: Priority
  notes: string
}

interface Actions {
  addShelter: (
    input: Omit<Shelter, 'id' | 'lastUpdated'>
  ) => Promise<ActionResult>

  createRequest: (
    input: CreateRequestInput
  ) => Promise<ActionResult>

  updateRequestStatus: (
    id: string,
    status: RequestStatus
  ) => ActionResult

  recordDonation: (input: {
    volunteerId: string
    item: ItemType
    qty: number
    location: string
    notes: string
  }) => ActionResult

  approveRecommendation: (
    id: string,
    qtys?: LineItem[]
  ) => ActionResult

  rejectRecommendation: (id: string) => ActionResult

  assignVolunteer: (
    deliveryId: string,
    volunteerId: string
  ) => ActionResult

  updateDeliveryStatus: (
    id: string,
    status: DeliveryStatus
  ) => ActionResult

  setVolunteerAvailability: (
    id: string,
    availability: Availability
  ) => ActionResult
}

interface Ctx extends Actions {
  state: AppState
  page: PageKey
  setPage: (page: PageKey) => void
}

const AppCtx = createContext<Ctx | null>(null)

export const useApp = () => {
  const context = useContext(AppCtx)

  if (!context) {
    throw new Error('useApp must be used inside AppProvider')
  }

  return context
}

interface Action {
  rule: rules.Rule
  at: number
}

const reducer = (state: AppState, action: Action) =>
  action.rule(state, action.at).state

export function AppProvider({
  children,
}: {
  children: ReactNode
}) {
  const [state, dispatch] = useReducer(reducer, initialState)
  const [page, setPage] = useState<PageKey>('overview')

  const toast = useToast()

  const ref = useRef(state)
  ref.current = state

  // Load shelters and requests independently from AWS.
  useEffect(() => {
    let cancelled = false

    const loadShelters = async () => {
      try {
        const shelters = await getShelters()

        if (cancelled) return

        const loadRule: rules.Rule = (currentState) => ({
          state: {
            ...currentState,
            shelters,
          },
          result: {
            ok: true,
            message: 'Shelters loaded from AWS',
          },
        })

        const at = Date.now()
        ref.current = loadRule(ref.current, at).state
        dispatch({ rule: loadRule, at })
      } catch (error) {
        console.error('Failed to load shelters from AWS:', error)

        if (!cancelled) {
          toast('Could not load shelters from AWS', 'error')
        }
      }
    }

    const loadRequests = async () => {
      try {
        const requests = await getRequests()

        if (cancelled) return

        const loadRule: rules.Rule = (currentState) => ({
          state: {
            ...currentState,
            requests,
          },
          result: {
            ok: true,
            message: 'Requests loaded from AWS',
          },
        })

        const at = Date.now()
        ref.current = loadRule(ref.current, at).state
        dispatch({ rule: loadRule, at })
      } catch (error) {
        console.error('Failed to load requests from AWS:', error)

        if (!cancelled) {
          toast('Could not load requests from AWS', 'error')
        }
      }
    }

    loadShelters()
    loadRequests()

    return () => {
      cancelled = true
    }
  }, [toast])

  const value = useMemo<Ctx>(() => {
    const exec = (rule: rules.Rule): ActionResult => {
      const at = Date.now()
      const output = rule(ref.current, at)

      if (output.result.ok) {
        ref.current = output.state
        dispatch({ rule, at })
      }

      toast(
        output.result.message,
        output.result.ok ? 'success' : 'error'
      )

      return output.result
    }

    // Save shelter to AWS before updating dashboard state.
    const addShelter = async (
      input: Omit<Shelter, 'id' | 'lastUpdated'>
    ): Promise<ActionResult> => {
      try {
        const shelter = await createShelter(input)

        const at = Date.now()

        const addRule: rules.Rule = (currentState) => {
          const nextState: AppState = {
            ...currentState,

            shelters: [
              shelter,
              ...currentState.shelters.filter(
                (item) => item.id !== shelter.id
              ),
            ],

            activity: [
              {
                id: `A-${at}-${currentState.activity.length}`,
                timestamp: new Date(at).toISOString(),
                type: 'System',
                actor: 'Coordinator',
                description: `Added shelter ${shelter.name}`,
              },
              ...currentState.activity,
            ],
          }

          return {
            state: nextState,
            result: {
              ok: true,
              message: `${shelter.name} added successfully`,
              id: shelter.id,
            },
          }
        }

        const output = addRule(ref.current, at)

        ref.current = output.state
        dispatch({ rule: addRule, at })

        toast(output.result.message, 'success')

        return output.result
      } catch (error) {
        console.error('Failed to create shelter:', error)

        const message =
          error instanceof Error
            ? error.message
            : 'Failed to create shelter'

        toast(message, 'error')

        return {
          ok: false,
          message,
        }
      }
    }

    // Save request to AWS before updating dashboard state.
    const addRequest = async (
      input: CreateRequestInput
    ): Promise<ActionResult> => {
      try {
        const request = await createRequestApi({
          shelterId: input.shelterId,
          item: input.item,
          qtyRequested: input.qty,
          priority: input.priority,
          notes: input.notes,
        })

        const at = Date.now()

        const addRule: rules.Rule = (currentState) => ({
          state: {
            ...currentState,

            requests: [
              request,
              ...currentState.requests.filter(
                (item) => item.id !== request.id
              ),
            ],

            activity: [
              {
                id: `A-${at}-${currentState.activity.length}`,
                timestamp: new Date(at).toISOString(),
                type: 'System',
                actor: 'Coordinator',
                description: `Created ${request.item} request for shelter ${request.shelterId}`,
              },
              ...currentState.activity,
            ],
          },

          result: {
            ok: true,
            message: 'Request created successfully',
            id: request.id,
          },
        })

        const output = addRule(ref.current, at)

        ref.current = output.state
        dispatch({ rule: addRule, at })

        toast(output.result.message, 'success')

        return output.result
      } catch (error) {
        console.error('Failed to create request:', error)

        const message =
          error instanceof Error
            ? error.message
            : 'Failed to create request'

        toast(message, 'error')

        return {
          ok: false,
          message,
        }
      }
    }

    return {
      state,
      page,
      setPage,

      addShelter,
      createRequest: addRequest,

      updateRequestStatus: (id, status) =>
        exec(rules.updateRequestStatus(id, status)),

      recordDonation: (input) =>
        exec(rules.recordDonation(input)),

      approveRecommendation: (id, quantities) =>
        exec(rules.approveRecommendation(id, quantities)),

      rejectRecommendation: (id) =>
        exec(rules.rejectRecommendation(id)),

      assignVolunteer: (deliveryId, volunteerId) =>
        exec(rules.assignVolunteer(deliveryId, volunteerId)),

      updateDeliveryStatus: (id, status) =>
        exec(rules.updateDeliveryStatus(id, status)),

      setVolunteerAvailability: (id, availability) =>
        exec(rules.setVolunteerAvailability(id, availability)),
    }
  }, [state, page, toast])

  return (
    <AppCtx.Provider value={value}>
      {children}
    </AppCtx.Provider>
  )
}
