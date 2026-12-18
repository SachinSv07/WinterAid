
import type {
  ActionResult, ActivityType, AppState, Availability, Delivery,
  DeliveryStatus, InventoryItem, ItemType, LineItem, Priority,
  Request, RequestStatus, Shelter, Donation, Recommendation,
} from '../types'

export interface Out {
  state: AppState
  result: ActionResult
}

export type Rule = (s: AppState, at: number) => Out

const iso = (at: number) => new Date(at).toISOString()
const day = (at: number, plus = 0) =>
  new Date(at + plus * 86400000).toISOString().slice(0, 10)

const fail = (state: AppState, message: string): Out => ({
  state,
  result: { ok: false, message },
})

const nextId = (
  prefix: string,
  ids: string[],
  start: number,
  pad = 0
) => {
  const max = ids.reduce(
    (m, id) => Math.max(m, parseInt(id.replace(/\D/g, ''), 10) || 0),
    start - 1
  )

  return `${prefix}${String(max + 1).padStart(pad, '0')}`
}

const log = (
  s: AppState,
  at: number,
  type: ActivityType,
  actor: string,
  description: string
) => ({
  ...s,
  activity: [
    {
      id: `A-${at}-${s.activity.length}`,
      timestamp: iso(at),
      type,
      actor,
      description,
    },
    ...s.activity,
  ],
})

const shelterOf = (s: AppState, id: string) =>
  s.shelters.find((x) => x.id === id)

const patchInv = (
  inv: InventoryItem[],
  item: ItemType,
  fn: (i: InventoryItem) => Partial<InventoryItem>
) =>
  inv.map((i) => (i.item === item ? { ...i, ...fn(i) } : i))

const reqStatus = (
  r: Pick<Request, 'qtyRequested'>,
  qty: number,
  full: RequestStatus
): RequestStatus =>
  qty >= r.qtyRequested ? full : 'Partially Fulfilled'

// ============================================================
// AI RECOMMENDATION GENERATION
// Uses live requests, shelters and inventory from AppState.
// ============================================================

const PRIORITY_ORDER: Record<Priority, number> = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Low: 3,
}

export const generateRecommendations = (
  state: AppState,
  at = Date.now()
): Recommendation[] => {
  // Work with a separate stock balance so the same stock
  // cannot be recommended to multiple shelters.
  const remainingStock = new Map<ItemType, number>(
    state.inventory.map((item) => [
      item.item,
      Math.max(0, item.available),
    ])
  )

  const eligibleRequests = state.requests
    .filter((request) => {
      const shelter = state.shelters.find(
        (item) => item.id === request.shelterId
      )

      const outstanding =
        request.qtyRequested - request.qtyAllocated

      return (
        shelter &&
        shelter.status !== 'Closed' &&
        ['Pending', 'Under Review'].includes(request.status) &&
        outstanding > 0
      )
    })
    .sort((a, b) => {
      const priorityDifference =
        PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]

      if (priorityDifference !== 0) return priorityDifference

      // Older requests first when priorities are equal.
      return a.date.localeCompare(b.date)
    })

  const grouped = new Map<
    string,
    {
      priority: Priority
      needs: Recommendation['needs']
      recommended: Map<ItemType, number>
    }
  >()

  // Process requests in priority order.
  for (const request of eligibleRequests) {
    const outstanding =
      request.qtyRequested - request.qtyAllocated

    const available = remainingStock.get(request.item) ?? 0

    // Allocate as much as possible without exceeding stock.
    const quantity = Math.min(outstanding, available)

    // No stock available for this request.
    if (quantity <= 0) continue

    remainingStock.set(
      request.item,
      available - quantity
    )

    let group = grouped.get(request.shelterId)

    if (!group) {
      group = {
        priority: request.priority,
        needs: [],
        recommended: new Map<ItemType, number>(),
      }

      grouped.set(request.shelterId, group)
    }

    if (
      PRIORITY_ORDER[request.priority] <
      PRIORITY_ORDER[group.priority]
    ) {
      group.priority = request.priority
    }

    group.needs.push({
      item: request.item,
      qty: outstanding,
      requestId: request.id,
    })

    group.recommended.set(
      request.item,
      (group.recommended.get(request.item) ?? 0) + quantity
    )
  }

  const recommendations: Recommendation[] = []

  let index = 0

  for (const [shelterId, group] of grouped) {
    const items: LineItem[] = Array.from(
      group.recommended,
      ([item, qty]) => ({ item, qty })
    )

    const totalNeeded = group.needs.reduce(
      (sum, need) => sum + need.qty,
      0
    )

    const totalRecommended = items.reduce(
      (sum, item) => sum + item.qty,
      0
    )

    const fullyCovered = totalNeeded === totalRecommended

    const shelter = shelterOf(state, shelterId)

    recommendations.push({
      id: `AI-${at}-${index++}`,
      shelterId,
      priority: group.priority,
      needs: group.needs,
      recommended: items,
      reason: fullyCovered
        ? `Available stock can cover all ${totalNeeded} outstanding requested items for ${shelter?.name ?? 'this shelter'}.`
        : `Stock is limited. Recommended ${totalRecommended} of ${totalNeeded} outstanding requested items, prioritizing higher-urgency requests.`,
      status: 'Pending',
    })
  }

  return recommendations
}

// ============================================================
// SHELTERS
// ============================================================

export const addShelter = (
  input: Omit<Shelter, 'id' | 'lastUpdated'>
): Rule => (s, at) => {
  const shelter: Shelter = {
    ...input,
    id: nextId('S-', s.shelters.map((x) => x.id), 1, 2),
    lastUpdated: iso(at),
  }

  const next = log(
    { ...s, shelters: [shelter, ...s.shelters] },
    at,
    'System',
    'Coordinator',
    `Added shelter ${shelter.name}`
  )

  return {
    state: next,
    result: {
      ok: true,
      message: `${shelter.name} added`,
      id: shelter.id,
    },
  }
}

// ============================================================
// REQUESTS
// ============================================================

export const createRequest = (input: {
  shelterId: string
  item: ItemType
  qty: number
  priority: Priority
  notes: string
}): Rule => (s, at) => {
  const sh = shelterOf(s, input.shelterId)

  if (!sh) return fail(s, 'Select a valid shelter')
  if (!(input.qty > 0)) return fail(s, 'Quantity must be greater than 0')

  const req: Request = {
    id: nextId('R-', s.requests.map((r) => r.id), 1001),
    shelterId: sh.id,
    item: input.item,
    qtyRequested: input.qty,
    qtyAllocated: 0,
    qtyFulfilled: 0,
    priority: input.priority,
    date: day(at),
    status: 'Pending',
    notes: input.notes,
  }

  const next = log(
    { ...s, requests: [req, ...s.requests] },
    at,
    'Request',
    sh.name,
    `Requested ${req.qtyRequested} ${req.item} (${req.id})`
  )

  return {
    state: next,
    result: {
      ok: true,
      message: `Request ${req.id} created`,
      id: req.id,
    },
  }
}

export const updateRequestStatus = (
  id: string,
  status: RequestStatus
): Rule => (s, at) => {
  const r = s.requests.find((x) => x.id === id)

  if (!r) return fail(s, 'Request not found')
  if (r.status === status) return fail(s, `Request is already ${status}`)

  const next = log(
    {
      ...s,
      requests: s.requests.map((x) =>
        x.id === id ? { ...x, status } : x
      ),
    },
    at,
    'Request',
    'Coordinator',
    `${id} status changed to ${status}`
  )

  return {
    state: next,
    result: { ok: true, message: `${id} marked ${status}` },
  }
}

// ============================================================
// DONATIONS
// ============================================================

export const recordDonation = (input: {
  volunteerId: string
  item: ItemType
  qty: number
  location: string
  notes: string
}): Rule => (s, at) => {
  if (!(input.qty > 0)) return fail(s, 'Quantity must be greater than 0')

  const v = s.volunteers.find((x) => x.id === input.volunteerId)

  if (!v) return fail(s, 'Select a volunteer')

  const d: Donation = {
    id: nextId('D-', s.donations.map((x) => x.id), 2001),
    volunteerId: v.id,
    item: input.item,
    qty: input.qty,
    location: input.location,
    date: day(at),
    verification: 'Pending',
    notes: input.notes,
  }

  const inventory = patchInv(
    s.inventory,
    d.item,
    (i) => ({
      totalCollected: i.totalCollected + d.qty,
      available: i.available + d.qty,
    })
  )

  const next = log(
    { ...s, donations: [d, ...s.donations], inventory },
    at,
    'Donation',
    v.name,
    `Recorded donation of ${d.qty} ${d.item} at ${d.location}`
  )

  return {
    state: next,
    result: {
      ok: true,
      message: `Donation recorded: +${d.qty} ${d.item}`,
      id: d.id,
    },
  }
}

// ============================================================
// APPROVE RECOMMENDATION
// Local rule retained for state updates.
// AWS persistence will be connected through AppContext.
// ============================================================

export const approveRecommendation = (
  id: string,
  qtys?: LineItem[]
): Rule => (s, at) => {
  const rec = s.recommendations.find((r) => r.id === id)

  if (!rec) return fail(s, 'Recommendation not found')
  if (rec.status !== 'Pending') {
    return fail(s, `${id} is already ${rec.status}`)
  }

  const final = qtys ?? rec.recommended

  for (const l of final) {
    const avail =
      s.inventory.find((i) => i.item === l.item)?.available ?? 0

    if (!Number.isInteger(l.qty) || l.qty < 0) {
      return fail(s, `${l.item}: enter a whole number of 0 or more`)
    }

    if (l.qty > avail) {
      return fail(s, `${l.item}: ${l.qty} exceeds ${avail} available`)
    }
  }

  const items = final.filter((l) => l.qty > 0)

  if (!items.length) return fail(s, 'Allocate at least one item')

  const modified = final.some(
    (l) =>
      l.qty !==
      (rec.recommended.find((r) => r.item === l.item)?.qty ?? 0)
  )

  // Distribute quantities across matching requests.
  // This prevents each request from receiving the full item quantity.
  const remainingByItem = new Map<ItemType, number>(
    items.map((item) => [item.item, item.qty])
  )

  const requestIds: string[] = []

  const requests = s.requests.map((r) => {
    const need = rec.needs.find((n) => n.requestId === r.id)

    if (!need) return r

    const remaining = remainingByItem.get(need.item) ?? 0

    if (remaining <= 0) return r

    const outstanding = Math.max(
      0,
      r.qtyRequested - r.qtyAllocated
    )

    const quantity = Math.min(remaining, outstanding)

    if (quantity <= 0) return r

    remainingByItem.set(need.item, remaining - quantity)
    requestIds.push(r.id)

    const qtyAllocated = r.qtyAllocated + quantity

    return {
      ...r,
      qtyAllocated,
      status: reqStatus(r, qtyAllocated, 'Approved'),
    }
  })

  let inventory = s.inventory

  for (const l of items) {
    inventory = patchInv(
      inventory,
      l.item,
      (i) => ({
        available: i.available - l.qty,
        allocated: i.allocated + l.qty,
      })
    )
  }

  const deliveryId = nextId(
    'WA-',
    s.deliveries.map((d) => d.id),
    101
  )

  const allocationId = nextId(
    'AL-',
    s.allocations.map((a) => a.id),
    1,
    2
  )

  const delivery: Delivery = {
    id: deliveryId,
    shelterId: rec.shelterId,
    volunteerId: null,
    items,
    scheduledDate: day(at, 1),
    status: 'Awaiting Assignment',
    allocationId,
    requestIds,
  }

  const recommendations = s.recommendations.map((r) =>
    r.id === id
      ? {
          ...r,
          status: modified ? 'Modified' as const : 'Approved' as const,
          recommended: final,
          deliveryId,
        }
      : r
  )

  const name = shelterOf(s, rec.shelterId)?.name ?? 'shelter'

  const next = log(
    {
      ...s,
      requests,
      inventory,
      recommendations,
      deliveries: [delivery, ...s.deliveries],
      allocations: [
        {
          id: allocationId,
          recommendationId: id,
          shelterId: rec.shelterId,
          items,
          deliveryId,
          date: day(at),
        },
        ...s.allocations,
      ],
    },
    at,
    'Allocation',
    'Coordinator',
    `${modified ? 'Modified and approved' : 'Approved'} ${id} for ${name}; delivery ${deliveryId} created`
  )

  return {
    state: next,
    result: {
      ok: true,
      message: `${id} approved. Delivery ${deliveryId} created`,
      id: deliveryId,
    },
  }
}

// ============================================================
// REJECT RECOMMENDATION
// ============================================================

export const rejectRecommendation = (id: string): Rule => (s, at) => {
  const rec = s.recommendations.find((r) => r.id === id)

  if (!rec) return fail(s, 'Recommendation not found')
  if (rec.status !== 'Pending') {
    return fail(s, `${id} is already ${rec.status}`)
  }

  const next = log(
    {
      ...s,
      recommendations: s.recommendations.map((r) =>
        r.id === id ? { ...r, status: 'Rejected' as const } : r
      ),
    },
    at,
    'Allocation',
    'Coordinator',
    `Rejected recommendation ${id}`
  )

  return {
    state: next,
    result: { ok: true, message: `${id} rejected` },
  }
}

// ============================================================
// VOLUNTEERS
// ============================================================

const setVol = (
  s: AppState,
  id: string | null,
  availability: Availability
) =>
  s.volunteers.map((v) =>
    v.id === id ? { ...v, availability } : v
  )

export const assignVolunteer = (
  deliveryId: string,
  volunteerId: string
): Rule => (s, at) => {
  const d = s.deliveries.find((x) => x.id === deliveryId)
  const v = s.volunteers.find((x) => x.id === volunteerId)

  if (!d || !v) return fail(s, 'Delivery or volunteer not found')
  if (d.status === 'Completed') return fail(s, 'Delivery is already completed')
  if (v.availability !== 'Available') {
    return fail(s, `${v.name} is not available`)
  }

  let volunteers = setVol(s, d.volunteerId, 'Available')

  volunteers = volunteers.map((x) =>
    x.id === volunteerId
      ? { ...x, availability: 'Assigned' as const }
      : x
  )

  const deliveries = s.deliveries.map((x) =>
    x.id === deliveryId
      ? { ...x, volunteerId, status: 'Assigned' as const }
      : x
  )

  const next = log(
    { ...s, volunteers, deliveries },
    at,
    'Volunteer',
    'Coordinator',
    `Assigned ${v.name} to delivery ${deliveryId}`
  )

  return {
    state: next,
    result: {
      ok: true,
      message: `${v.name} assigned to ${deliveryId}`,
    },
  }
}

// ============================================================
// DELIVERY STATUS
// ============================================================

export const updateDeliveryStatus = (
  id: string,
  status: DeliveryStatus
): Rule => (s, at) => {
  const d = s.deliveries.find((x) => x.id === id)

  if (!d) return fail(s, 'Delivery not found')
  if (d.status === 'Completed') {
    return fail(s, 'Completed deliveries cannot change status')
  }
  if (d.status === status) {
    return fail(s, `Delivery is already ${status}`)
  }
  if (
    ['Assigned', 'In Progress', 'Completed'].includes(status) &&
    !d.volunteerId
  ) {
    return fail(s, 'Assign a volunteer first')
  }

  let next: AppState = {
    ...s,
    deliveries: s.deliveries.map((x) =>
      x.id === id ? { ...x, status } : x
    ),
  }

  if (status === 'Completed') {
    let inventory = next.inventory

    for (const l of d.items) {
      inventory = patchInv(
        inventory,
        l.item,
        (i) => ({
          allocated: Math.max(0, i.allocated - l.qty),
          delivered: i.delivered + l.qty,
        })
      )
    }

    const requests = next.requests.map((r) => {
      if (!d.requestIds.includes(r.id)) return r

      const qty =
        d.items.find((l) => l.item === r.item)?.qty ?? 0

      const qtyFulfilled =
        r.qtyFulfilled +
        Math.min(qty, r.qtyAllocated - r.qtyFulfilled)

      return {
        ...r,
        qtyFulfilled,
        status: reqStatus(r, qtyFulfilled, 'Fulfilled'),
      }
    })

    const others = next.deliveries.some(
      (x) =>
        x.id !== id &&
        x.volunteerId === d.volunteerId &&
        x.status !== 'Completed'
    )

    const volunteers = next.volunteers.map((v) =>
      v.id === d.volunteerId
        ? {
            ...v,
            completedDeliveries: v.completedDeliveries + 1,
            availability: others
              ? v.availability
              : ('Available' as const),
          }
        : v
    )

    next = { ...next, inventory, requests, volunteers }
  }

  const name = shelterOf(s, d.shelterId)?.name ?? 'shelter'

  next = log(
    next,
    at,
    'Delivery',
    'Coordinator',
    `Delivery ${id} to ${name} marked ${status}`
  )

  return {
    state: next,
    result: { ok: true, message: `${id} marked ${status}` },
  }
}

// ============================================================
// VOLUNTEER AVAILABILITY
// ============================================================

export const setVolunteerAvailability = (
  id: string,
  availability: Availability
): Rule => (s, at) => {
  const v = s.volunteers.find((x) => x.id === id)

  if (!v) return fail(s, 'Volunteer not found')
  if (v.availability === availability) {
    return fail(s, `${v.name} is already ${availability}`)
  }

  const next = log(
    {
      ...s,
      volunteers: setVol(s, id, availability),
    },
    at,
    'Volunteer',
    'Coordinator',
    `${v.name} set to ${availability}`
  )

  return {
    state: next,
    result: {
      ok: true,
      message: `${v.name} is now ${availability}`,
    },
  }
}
