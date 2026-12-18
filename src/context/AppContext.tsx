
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
  createDonation,
  getDonations,
  getInventory,
  getDeliveries,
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

  approveRecommendation: (
    id: string,
    qtys?: LineItem[]
  ) => ActionResult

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

  // Load AWS data independently.
  useEffect(() => {
    let cancelled = false

    const loadData = async function <T>(
      fetchData: () => Promise<T>,
      updateState: (currentState: AppState, data: T) => AppState,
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

        dispatch({
          rule: loadRule,
          at,
        })
      } catch (error) {
        console.error(errorMessage, error)

        if (!cancelled) {
          toast(errorMessage, 'error')
        }
      }
    }

    loadData(
      getShelters,
      (currentState, shelters) => ({
        ...currentState,
        shelters,
      }),
      'Could not load shelters from AWS'
    )

    loadData(
      getRequests,
      (currentState, requests) => ({
        ...currentState,
        requests,
      }),
      'Could not load requests from AWS'
    )

    loadData(
      getDonations,
      (currentState, donations) => ({
        ...currentState,
        donations,
      }),
      'Could not load donations from AWS'
    )

    loadData(
      getInventory,
      (currentState, inventory) => ({
        ...currentState,
        inventory,
      }),
      'Could not load inventory from AWS'
    )

    loadData(
      getDeliveries,
      (currentState, deliveries) => ({
        ...currentState,
        deliveries,
      }),
      'Could not load deliveries from AWS'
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

    // Create delivery and save it to AWS first.
    const addDelivery = async (
      input: CreateDeliveryInput
    ): Promise<ActionResult> => {
      try {
        const delivery = await createDeliveryApi(input)
        const at = Date.now()

        const addRule: rules.Rule = (currentState) => ({
          state: {
            ...currentState,
            deliveries: [
              delivery,
              ...currentState.deliveries.filter(
                (item) => item.id !== delivery.id
              ),
            ],
            activity: [
              {
                id: `A-${at}-${currentState.activity.length}`,
                timestamp: new Date(at).toISOString(),
                type: 'Delivery',
                actor: 'Coordinator',
                description: `Created delivery ${delivery.id} for shelter ${delivery.shelterId}`,
              },
              ...currentState.activity,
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
        console.error('Failed to create delivery:', error)

        const message =
          error instanceof Error
            ? error.message
            : 'Failed to create delivery'

        toast(message, 'error')
        return { ok: false, message }
      }
    }

    // Run a local business rule only after AWS confirms the operation.
    const persistDeliveryAction = async (
      rule: rules.Rule,
      saveToAws: () => Promise<unknown>
    ): Promise<ActionResult> => {
      const at = Date.now()

      const validation = rule(ref.current, at)

      if (!validation.result.ok) {
        toast(validation.result.message, 'error')
        return validation.result
      }

      try {
        await saveToAws()

        const output = rule(ref.current, at)

        if (!output.result.ok) {
          toast(
            'AWS was updated, but local state could not be updated. Refresh the page.',
            'error'
          )
          return output.result
        }

        ref.current = output.state
        dispatch({ rule, at })

        toast(output.result.message, 'success')
        return output.result
      } catch (error) {
        console.error('Delivery update failed:', error)

        const message =
          error instanceof Error
            ? error.message
            : 'Failed to update delivery in AWS'

        toast(message, 'error')
        return { ok: false, message }
      }
    }

    const addShelter = async (
      input: Omit<Shelter, 'id' | 'lastUpdated'>
    ): Promise<ActionResult> => {
      try {
        const shelter = await createShelter(input)
        const at = Date.now()

        const addRule: rules.Rule = (currentState) => ({
          state: {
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
        console.error('Failed to create shelter:', error)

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

        const addRule: rules.Rule = (currentState) => ({
          state: {
            ...currentState,
            donations: [
              donation,
              ...currentState.donations.filter(
                (item) => item.id !== donation.id
              ),
            ],
            activity: [
              {
                id: `A-${at}-${currentState.activity.length}`,
                timestamp: new Date(at).toISOString(),
                type: 'Donation',
                actor: 'Coordinator',
                description: `Recorded ${donation.qty} ${donation.item} donation from volunteer ${donation.volunteerId}. Awaiting verification.`,
              },
              ...currentState.activity,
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
        console.error('Failed to record donation:', error)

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

        let inventory = ref.current.inventory

        try {
          inventory = await getInventory()
        } catch (error) {
          console.error(
            'Donation verified, but inventory refresh failed:',
            error
          )
        }

        const at = Date.now()

        const verifyRule: rules.Rule = (currentState) => ({
          state: {
            ...currentState,
            donations: currentState.donations.map((item) =>
              item.id === donation.id ? donation : item
            ),
            inventory,
            activity: [
              {
                id: `A-${at}-${currentState.activity.length}`,
                timestamp: new Date(at).toISOString(),
                type: 'Donation',
                actor: 'Coordinator',
                description: `Verified donation ${donation.id}: ${donation.qty} ${donation.item}`,
              },
              ...currentState.activity,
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
        console.error('Failed to verify donation:', error)

        const message =
          error instanceof Error
            ? error.message
            : 'Failed to verify donation'

        toast(message, 'error')
        return { ok: false, message }
      }
    }

    const assignVolunteer = async (
      deliveryId: string,
      volunteerId: string
    ): Promise<ActionResult> => {
      return persistDeliveryAction(
        rules.assignVolunteer(deliveryId, volunteerId),
        () =>
          updateDeliveryApi({
            deliveryId,
            volunteerId,
          })
      )
    }

    const updateDeliveryStatus = async (
      id: string,
      status: DeliveryStatus
    ): Promise<ActionResult> => {
      return persistDeliveryAction(
        rules.updateDeliveryStatus(id, status),
        () =>
          updateDeliveryApi({
            deliveryId: id,
            status,
          })
      )
    }

    return {
      state,
      page,
      setPage,

      addShelter,
      createRequest: addRequest,
      recordDonation: addDonation,
      verifyDonation: confirmDonation,
      createDelivery: addDelivery,

      updateRequestStatus: (id, status) =>
        exec(rules.updateRequestStatus(id, status)),

      approveRecommendation: (id, quantities) =>
        exec(rules.approveRecommendation(id, quantities)),

      rejectRecommendation: (id) =>
        exec(rules.rejectRecommendation(id)),

      assignVolunteer,
      updateDeliveryStatus,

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
