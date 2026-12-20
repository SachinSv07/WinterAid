
import {
  createContext,
  useContext,
  useCallback,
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
  createDonation,
  getDonations,
  getInventory,
  getDeliveries,
  getVolunteers,
  updateVolunteerAvailability,
  createDelivery as createDeliveryApi,
  updateDelivery as updateDeliveryApi,
  verifyDonation as verifyDonationApi,
} from '../lib/api'

import * as rules from './rules'

interface CreateRequestInput {
  shelterId: string
  item: ItemType
  qty: number
  priority: Priority
  notes: string
}

interface RecordDonationInput {
  volunteerId: string
  item: ItemType
  qty: number
  location: string
  notes: string
}

interface CreateDeliveryInput {
  shelterId: string
  volunteerId?: string
  items: LineItem[]
  scheduledDate: string
  requestIds: string[]
  allocationId?: string
  deliveryId?: string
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

  recordDonation: (
    input: RecordDonationInput
  ) => Promise<ActionResult>

  verifyDonation: (id: string) => Promise<ActionResult>

  generateRecommendations: () => ActionResult

  approveRecommendation: (
    id: string,
    qtys?: LineItem[]
  ) => Promise<ActionResult>

  rejectRecommendation: (id: string) => ActionResult

  createDelivery: (
    input: CreateDeliveryInput
  ) => Promise<ActionResult>

  assignVolunteer: (
    deliveryId: string,
    volunteerId: string
  ) => Promise<ActionResult>

  updateDeliveryStatus: (
    id: string,
    status: DeliveryStatus
  ) => Promise<ActionResult>

  setVolunteerAvailability: (
    id: string,
    availability: Availability
  ) => Promise<ActionResult>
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

const getPageFromUrl = (): PageKey => {
  const path = window.location.pathname.replace(/^\/+|\/+$/g, '')

  const validPages: PageKey[] = [
    'overview',
    'shelters',
    'requests',
    'inventory',
    'allocation',
    'assistant',
    'volunteers',
    'deliveries',
    'activity',
    'settings',
  ]

  if (!path) return 'overview'

  return validPages.includes(path as PageKey)
    ? (path as PageKey)
    : 'overview'
}

export function AppProvider({
  children,
}: {
  children: ReactNode
}) {
  const [state, dispatch] = useReducer(reducer, initialState)
  const [page, setPageState] = useState<PageKey>(getPageFromUrl)
  const toast = useToast()

  const setPage = useCallback((nextPage: PageKey) => {
    const nextUrl = nextPage === 'overview'
      ? '/'
      : `/${nextPage}`

    if (window.location.pathname !== nextUrl) {
      window.history.pushState({}, '', nextUrl)
    }

    setPageState(nextPage)
  }, [])

  useEffect(() => {
    const handlePopState = () => {
      setPageState(getPageFromUrl())
    }

    window.addEventListener('popstate', handlePopState)

    return () => {
      window.removeEventListener('popstate', handlePopState)
    }
  }, [])

  const ref = useRef(state)
  ref.current = state

  // Load the latest data from AWS, including volunteers.
  useEffect(() => {
    let cancelled = false

    const loadData = async function <T>(
      fetchData: () => Promise<T>,
      updateState: (current: AppState, data: T) => AppState,
      errorMessage: string
    ) {
      try {
        const data = await fetchData()

        if (cancelled) return

        const loadRule: rules.Rule = (currentState) => ({
          state: updateState(currentState, data),
          result: {
            ok: true,
            message: 'AWS data loaded',
          },
        })

        const at = Date.now()
        ref.current = loadRule(ref.current, at).state
        dispatch({ rule: loadRule, at })
      } catch (error) {
        console.error(errorMessage, error)

        if (!cancelled) {
          toast(errorMessage, 'error')
        }
      }
    }

    loadData(
      getShelters,
      (current, shelters) => ({ ...current, shelters }),
      'Could not load shelters from AWS'
    )

    loadData(
      getRequests,
      (current, requests) => ({ ...current, requests }),
      'Could not load requests from AWS'
    )

    loadData(
      getDonations,
      (current, donations) => ({ ...current, donations }),
      'Could not load donations from AWS'
    )

    loadData(
      getInventory,
      (current, inventory) => ({ ...current, inventory }),
      'Could not load inventory from AWS'
    )

    loadData(
      getDeliveries,
      (current, deliveries) => ({ ...current, deliveries }),
      'Could not load deliveries from AWS'
    )

    loadData(
      getVolunteers,
      (current, volunteers) => ({ ...current, volunteers }),
      'Could not load volunteers from AWS'
    )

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

    // Refresh volunteer records without making a successful
    // backend operation appear to have failed if GET fails.
    const refreshVolunteers = async () => {
      try {
        const volunteers = await getVolunteers()
        return volunteers
      } catch (error) {
        console.error('Could not refresh volunteers:', error)
        return null
      }
    }

    const addShelter = async (
      input: Omit<Shelter, 'id' | 'lastUpdated'>
    ): Promise<ActionResult> => {
      try {
        const shelter = await createShelter(input)
        const at = Date.now()

        const addRule: rules.Rule = (current) => ({
          state: {
            ...current,
            shelters: [
              shelter,
              ...current.shelters.filter(
                (item) => item.id !== shelter.id
              ),
            ],
            activity: [
              {
                id: `A-${at}-${current.activity.length}`,
                timestamp: new Date(at).toISOString(),
                type: 'System',
                actor: 'Coordinator',
                description: `Added shelter ${shelter.name}`,
              },
              ...current.activity,
            ],
          },
          result: {
            ok: true,
            message: `${shelter.name} added successfully`,
            id: shelter.id,
          },
        })

        const output = addRule(ref.current, at)
        ref.current = output.state
        dispatch({ rule: addRule, at })
        toast(output.result.message, 'success')

        return output.result
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Failed to create shelter'

        toast(message, 'error')
        return { ok: false, message }
      }
    }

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

        const addRule: rules.Rule = (current) => ({
          state: {
            ...current,
            requests: [
              request,
              ...current.requests.filter(
                (item) => item.id !== request.id
              ),
            ],
            activity: [
              {
                id: `A-${at}-${current.activity.length}`,
                timestamp: new Date(at).toISOString(),
                type: 'System',
                actor: 'Coordinator',
                description: `Created ${request.item} request for shelter ${request.shelterId}`,
              },
              ...current.activity,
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
        const message =
          error instanceof Error
            ? error.message
            : 'Failed to create request'

        toast(message, 'error')
        return { ok: false, message }
      }
    }

    const addDonation = async (
      input: RecordDonationInput
    ): Promise<ActionResult> => {
      try {
        const donation = await createDonation({
          ...input,
          date: new Date().toISOString().slice(0, 10),
        })

        const at = Date.now()

        const addRule: rules.Rule = (current) => ({
          state: {
            ...current,
            donations: [
              donation,
              ...current.donations.filter(
                (item) => item.id !== donation.id
              ),
            ],
            activity: [
              {
                id: `A-${at}-${current.activity.length}`,
                timestamp: new Date(at).toISOString(),
                type: 'Donation',
                actor: 'Coordinator',
                description: `Recorded ${donation.qty} ${donation.item} donation from volunteer ${donation.volunteerId}. Awaiting verification.`,
              },
              ...current.activity,
            ],
          },
          result: {
            ok: true,
            message: 'Donation recorded and awaiting verification',
            id: donation.id,
          },
        })

        const output = addRule(ref.current, at)
        ref.current = output.state
        dispatch({ rule: addRule, at })
        toast(output.result.message, 'success')

        return output.result
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Failed to record donation'

        toast(message, 'error')
        return { ok: false, message }
      }
    }

    const confirmDonation = async (
      id: string
    ): Promise<ActionResult> => {
      try {
        const donation = await verifyDonationApi(id)
        const inventory = await getInventory()
        const at = Date.now()

        const verifyRule: rules.Rule = (current) => ({
          state: {
            ...current,
            donations: current.donations.map((item) =>
              item.id === donation.id ? donation : item
            ),
            inventory,
            activity: [
              {
                id: `A-${at}-${current.activity.length}`,
                timestamp: new Date(at).toISOString(),
                type: 'Donation',
                actor: 'Coordinator',
                description: `Verified donation ${donation.id}: ${donation.qty} ${donation.item}`,
              },
              ...current.activity,
            ],
          },
          result: {
            ok: true,
            message: 'Donation verified successfully',
            id: donation.id,
          },
        })

        const output = verifyRule(ref.current, at)
        ref.current = output.state
        dispatch({ rule: verifyRule, at })
        toast(output.result.message, 'success')

        return output.result
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Failed to verify donation'

        toast(message, 'error')
        return { ok: false, message }
      }
    }

    // Generate fresh recommendations using current inventory and requests.
    const generateRecommendations = (): ActionResult => {
      const recommendations = rules.generateRecommendations(
        ref.current,
        Date.now()
      )

      if (recommendations.length === 0) {
        const message =
          'No eligible pending requests or available stock found.'

        toast(message, 'error')
        return { ok: false, message }
      }

      const at = Date.now()

      const generateRule: rules.Rule = (current) => ({
        state: {
          ...current,
          recommendations: [
            ...current.recommendations.filter(
              (item) => item.status !== 'Pending'
            ),
            ...recommendations,
          ],
          activity: [
            {
              id: `A-${at}-${current.activity.length}`,
              timestamp: new Date(at).toISOString(),
              type: 'Allocation',
              actor: 'AI Allocation Engine',
              description: `Generated ${recommendations.length} allocation recommendation(s)`,
            },
            ...current.activity,
          ],
        },
        result: {
          ok: true,
          message: `${recommendations.length} recommendation(s) generated`,
        },
      })

      const output = generateRule(ref.current, at)
      ref.current = output.state
      dispatch({ rule: generateRule, at })
      toast(output.result.message, 'success')

      return output.result
    }

    // Approve a recommendation by creating a real AWS delivery.
    const approveRecommendation = async (
      id: string,
      quantities?: LineItem[]
    ): Promise<ActionResult> => {
      const current = ref.current
      const recommendation = current.recommendations.find(
        (item) => item.id === id
      )

      if (!recommendation || recommendation.status !== 'Pending') {
        const message = 'This recommendation is no longer pending.'
        toast(message, 'error')
        return { ok: false, message }
      }

      const selectedItems = quantities ?? recommendation.recommended

      const items = selectedItems
        .filter((item) => item.qty > 0)
        .map((item) => ({
          item: item.item,
          qty: item.qty,
        }))

      if (items.length === 0) {
        const message = 'Allocate at least one item.'
        toast(message, 'error')
        return { ok: false, message }
      }

      const requestIds = [
        ...new Set(recommendation.needs.map((need) => need.requestId)),
      ]

      if (requestIds.length === 0) {
        const message = 'No linked requests were found for this recommendation.'
        toast(message, 'error')
        return { ok: false, message }
      }

      const safeId = recommendation.id.replace(/[^A-Za-z0-9-]/g, '')
      const deliveryId = `DEL-${safeId}`
      const allocationId = `AL-${safeId}`

      try {
        const delivery = await createDeliveryApi({
          shelterId: recommendation.shelterId,
          items,
          scheduledDate: new Date().toISOString().slice(0, 10),
          requestIds,
          deliveryId,
          allocationId,
        })

        const [inventoryResult, requestsResult, deliveriesResult] =
          await Promise.all([
            getInventory(),
            getRequests(),
            getDeliveries(),
          ])

        const at = Date.now()

        const modified = items.some((item) => {
          const original = recommendation.recommended.find(
            (originalItem) => originalItem.item === item.item
          )

          return !original || original.qty !== item.qty
        }) || recommendation.recommended.some(
          (original) => !items.some((item) => item.item === original.item)
        )

        const updateRule: rules.Rule = (currentState) => ({
          state: {
            ...currentState,
            inventory: inventoryResult,
            requests: requestsResult,
            deliveries: [
              delivery,
              ...deliveriesResult.filter(
                (item) => item.id !== delivery.id
              ),
              ...currentState.deliveries.filter(
                (item) =>
                  item.id !== delivery.id &&
                  !deliveriesResult.some(
                    (fresh) => fresh.id === item.id
                  )
              ),
            ],
            recommendations: currentState.recommendations.map((item) =>
              item.id === id
                ? {
                    ...item,
                    status: modified ? 'Modified' : 'Approved',
                    recommended: items,
                    deliveryId: delivery.id,
                  }
                : item
            ),
            allocations: [
              {
                id: allocationId,
                recommendationId: id,
                shelterId: recommendation.shelterId,
                items,
                deliveryId: delivery.id,
                date: new Date(at).toISOString(),
              },
              ...currentState.allocations.filter(
                (item) => item.recommendationId !== id
              ),
            ],
            activity: [
              {
                id: `A-${at}-${currentState.activity.length}`,
                timestamp: new Date(at).toISOString(),
                type: 'Allocation',
                actor: 'Coordinator',
                description: `${modified ? 'Modified and approved' : 'Approved'} recommendation ${id}; created delivery ${delivery.id}`,
              },
              ...currentState.activity,
            ],
          },
          result: {
            ok: true,
            message: `Recommendation ${modified ? 'modified and approved' : 'approved'}; delivery ${delivery.id} created.`,
            id: delivery.id,
          },
        })

        const output = updateRule(ref.current, at)
        ref.current = output.state
        dispatch({ rule: updateRule, at })
        toast(output.result.message, 'success')

        return output.result
      } catch (error) {
        console.error('Recommendation approval failed:', error)

        const message =
          error instanceof Error
            ? error.message
            : 'Failed to approve recommendation'

        toast(message, 'error')
        return { ok: false, message }
      }
    }

    const assignVolunteer = async (
      deliveryId: string,
      volunteerId: string
    ): Promise<ActionResult> => {
      const rule = rules.assignVolunteer(deliveryId, volunteerId)
      const at = Date.now()
      const validation = rule(ref.current, at)

      if (!validation.result.ok) {
        toast(validation.result.message, 'error')
        return validation.result
      }

      try {
        const updatedDelivery = await updateDeliveryApi({
          deliveryId,
          volunteerId,
        })

        const freshVolunteers = await refreshVolunteers()
        const output = rule(ref.current, at)

        if (!output.result.ok) {
          return output.result
        }

        const updatedState = {
          ...output.state,
          deliveries: output.state.deliveries.map((item) =>
            item.id === deliveryId ? updatedDelivery : item
          ),
          volunteers: freshVolunteers ?? output.state.volunteers,
        }

        ref.current = updatedState
        dispatch({
          rule: () => ({
            state: updatedState,
            result: output.result,
          }),
          at,
        })

        toast(output.result.message, 'success')
        return output.result
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Failed to assign volunteer'

        toast(message, 'error')
        return { ok: false, message }
      }
    }

    const updateDeliveryStatus = async (
      id: string,
      status: DeliveryStatus
    ): Promise<ActionResult> => {
      const rule = rules.updateDeliveryStatus(id, status)
      const at = Date.now()
      const validation = rule(ref.current, at)

      if (!validation.result.ok) {
        toast(validation.result.message, 'error')
        return validation.result
      }

      try {
        const updatedDelivery = await updateDeliveryApi({
          deliveryId: id,
          status,
        })

        const freshVolunteers = await refreshVolunteers()
        const output = rule(ref.current, at)

        if (!output.result.ok) {
          return output.result
        }

        const updatedState = {
          ...output.state,
          deliveries: output.state.deliveries.map((item) =>
            item.id === id ? updatedDelivery : item
          ),
          volunteers: freshVolunteers ?? output.state.volunteers,
        }

        ref.current = updatedState
        dispatch({
          rule: () => ({
            state: updatedState,
            result: output.result,
          }),
          at,
        })

        toast(output.result.message, 'success')
        return output.result
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Failed to update delivery'

        toast(message, 'error')
        return { ok: false, message }
      }
    }

    const setVolunteerAvailability = async (
      id: string,
      availability: Availability
    ): Promise<ActionResult> => {
      try {
        // The backend only allows manual Available / Unavailable.
        // Assigned is controlled by delivery operations.
        if (availability === 'Assigned') {
          const message =
            'Volunteer availability is changed to Assigned through delivery assignment.'

          toast(message, 'error')
          return { ok: false, message }
        }

        const updatedVolunteer = await updateVolunteerAvailability(
          id,
          availability
        )

        const at = Date.now()

        const updateRule: rules.Rule = (current) => ({
          state: {
            ...current,
            volunteers: current.volunteers.map((volunteer) =>
              volunteer.id === id
                ? updatedVolunteer
                : volunteer
            ),
            activity: [
              {
                id: `A-${at}-${current.activity.length}`,
                timestamp: new Date(at).toISOString(),
                type: 'Volunteer',
                actor: 'Coordinator',
                description: `Changed volunteer ${id} availability to ${availability}`,
              },
              ...current.activity,
            ],
          },
          result: {
            ok: true,
            message: `Volunteer availability changed to ${availability}`,
            id,
          },
        })

        const output = updateRule(ref.current, at)
        ref.current = output.state
        dispatch({ rule: updateRule, at })
        toast(output.result.message, 'success')

        return output.result
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Failed to update volunteer availability'

        toast(message, 'error')
        return { ok: false, message }
      }
    }

    const createDelivery = async (
      input: CreateDeliveryInput
    ): Promise<ActionResult> => {
      try {
        const delivery = await createDeliveryApi(input)
        const freshVolunteers = await refreshVolunteers()
        const at = Date.now()

        const addRule: rules.Rule = (current) => ({
          state: {
            ...current,
            deliveries: [
              delivery,
              ...current.deliveries.filter(
                (item) => item.id !== delivery.id
              ),
            ],
            volunteers: freshVolunteers ?? current.volunteers,
            activity: [
              {
                id: `A-${at}-${current.activity.length}`,
                timestamp: new Date(at).toISOString(),
                type: 'Delivery',
                actor: 'Coordinator',
                description: `Created delivery ${delivery.id} for shelter ${delivery.shelterId}`,
              },
              ...current.activity,
            ],
          },
          result: {
            ok: true,
            message: 'Delivery created successfully',
            id: delivery.id,
          },
        })

        const output = addRule(ref.current, at)
        ref.current = output.state
        dispatch({ rule: addRule, at })
        toast(output.result.message, 'success')

        return output.result
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Failed to create delivery'

        toast(message, 'error')
        return { ok: false, message }
      }
    }

    return {
      state,
      page,
      setPage,

      addShelter,
      createRequest: addRequest,
      recordDonation: addDonation,
      verifyDonation: confirmDonation,
      createDelivery,

      generateRecommendations,
      approveRecommendation,

      updateRequestStatus: (id, status) =>
        exec(rules.updateRequestStatus(id, status)),

      rejectRecommendation: (id) =>
        exec(rules.rejectRecommendation(id)),

      assignVolunteer,
      updateDeliveryStatus,
      setVolunteerAvailability,
    }
  }, [state, page, toast, setPage])

  return (
    <AppCtx.Provider value={value}>
      {children}
    </AppCtx.Provider>
  )
}
