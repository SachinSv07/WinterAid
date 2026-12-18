import type {
  ActionResult, ActivityType, AppState, Availability, Delivery, DeliveryStatus, InventoryItem,
  ItemType, LineItem, Priority, Request, RequestStatus, Shelter, Donation,
} from '../types'

export interface Out { state: AppState; result: ActionResult }
export type Rule = (s: AppState, at: number) => Out

const iso = (at: number) => new Date(at).toISOString()
const day = (at: number, plus = 0) => new Date(at + plus * 86400000).toISOString().slice(0, 10)
const fail = (state: AppState, message: string): Out => ({ state, result: { ok: false, message } })
const nextId = (prefix: string, ids: string[], start: number, pad = 0) => {
  const max = ids.reduce((m, id) => Math.max(m, parseInt(id.replace(/\D/g, ''), 10) || 0), start - 1)
  return `${prefix}${String(max + 1).padStart(pad, '0')}`
}
const log = (s: AppState, at: number, type: ActivityType, actor: string, description: string) => ({
  ...s,
  activity: [{ id: `A-${at}-${s.activity.length}`, timestamp: iso(at), type, actor, description }, ...s.activity],
})
const shelterOf = (s: AppState, id: string) => s.shelters.find((x) => x.id === id)
const patchInv = (inv: InventoryItem[], item: ItemType, fn: (i: InventoryItem) => Partial<InventoryItem>) =>
  inv.map((i) => (i.item === item ? { ...i, ...fn(i) } : i))
const reqStatus = (r: Pick<Request, 'qtyRequested'>, qty: number, full: RequestStatus): RequestStatus =>
  qty >= r.qtyRequested ? full : 'Partially Fulfilled'

export const addShelter = (input: Omit<Shelter, 'id' | 'lastUpdated'>): Rule => (s, at) => {
  const shelter: Shelter = { ...input, id: nextId('S-', s.shelters.map((x) => x.id), 1, 2), lastUpdated: iso(at) }
  const next = log({ ...s, shelters: [shelter, ...s.shelters] }, at, 'System', 'Coordinator', `Added shelter ${shelter.name}`)
  return { state: next, result: { ok: true, message: `${shelter.name} added`, id: shelter.id } }
}

export const createRequest = (input: { shelterId: string; item: ItemType; qty: number; priority: Priority; notes: string }): Rule => (s, at) => {
  const sh = shelterOf(s, input.shelterId)
  if (!sh) return fail(s, 'Select a valid shelter')
  if (!(input.qty > 0)) return fail(s, 'Quantity must be greater than 0')
  const req: Request = {
    id: nextId('R-', s.requests.map((r) => r.id), 1001), shelterId: sh.id, item: input.item,
    qtyRequested: input.qty, qtyAllocated: 0, qtyFulfilled: 0, priority: input.priority,
    date: day(at), status: 'Pending', notes: input.notes,
  }
  const next = log({ ...s, requests: [req, ...s.requests] }, at, 'Request', sh.name, `Requested ${req.qtyRequested} ${req.item} (${req.id})`)
  return { state: next, result: { ok: true, message: `Request ${req.id} created`, id: req.id } }
}

export const updateRequestStatus = (id: string, status: RequestStatus): Rule => (s, at) => {
  const r = s.requests.find((x) => x.id === id)
  if (!r) return fail(s, 'Request not found')
  if (r.status === status) return fail(s, `Request is already ${status}`)
  const next = log({ ...s, requests: s.requests.map((x) => (x.id === id ? { ...x, status } : x)) }, at, 'Request', 'Coordinator', `${id} status changed to ${status}`)
  return { state: next, result: { ok: true, message: `${id} marked ${status}` } }
}

export const recordDonation = (input: { volunteerId: string; item: ItemType; qty: number; location: string; notes: string }): Rule => (s, at) => {
  if (!(input.qty > 0)) return fail(s, 'Quantity must be greater than 0')
  const v = s.volunteers.find((x) => x.id === input.volunteerId)
  if (!v) return fail(s, 'Select a volunteer')
  const d: Donation = {
    id: nextId('D-', s.donations.map((x) => x.id), 2001), volunteerId: v.id, item: input.item, qty: input.qty,
    location: input.location, date: day(at), verification: 'Pending', notes: input.notes,
  }
  const inventory = patchInv(s.inventory, d.item, (i) => ({ totalCollected: i.totalCollected + d.qty, available: i.available + d.qty }))
  const next = log({ ...s, donations: [d, ...s.donations], inventory }, at, 'Donation', v.name, `Recorded donation of ${d.qty} ${d.item} at ${d.location}`)
  return { state: next, result: { ok: true, message: `Donation recorded: +${d.qty} ${d.item}`, id: d.id } }
}

export const approveRecommendation = (id: string, qtys?: LineItem[]): Rule => (s, at) => {
  const rec = s.recommendations.find((r) => r.id === id)
  if (!rec) return fail(s, 'Recommendation not found')
  if (rec.status !== 'Pending') return fail(s, `${id} is already ${rec.status}`)
  const final = qtys ?? rec.recommended
  for (const l of final) {
    const avail = s.inventory.find((i) => i.item === l.item)?.available ?? 0
    if (!Number.isInteger(l.qty) || l.qty < 0) return fail(s, `${l.item}: enter a whole number of 0 or more`)
    if (l.qty > avail) return fail(s, `${l.item}: ${l.qty} exceeds ${avail} available`)
  }
  const items = final.filter((l) => l.qty > 0)
  if (!items.length) return fail(s, 'Allocate at least one item')
  const modified = final.some((l) => l.qty !== rec.recommended.find((r) => r.item === l.item)?.qty)
  const qtyFor = (item: ItemType) => items.find((l) => l.item === item)?.qty ?? 0
  const requestIds: string[] = []
  const requests = s.requests.map((r) => {
    const need = rec.needs.find((n) => n.requestId === r.id)
    const q = need ? qtyFor(need.item) : 0
    if (!need || q === 0) return r
    requestIds.push(r.id)
    const qtyAllocated = r.qtyAllocated + q
    return { ...r, qtyAllocated, status: reqStatus(r, qtyAllocated, 'Approved') }
  })
  let inventory = s.inventory
  for (const l of items) inventory = patchInv(inventory, l.item, (i) => ({ available: i.available - l.qty, allocated: i.allocated + l.qty }))
  const deliveryId = nextId('WA-', s.deliveries.map((d) => d.id), 101)
  const allocationId = nextId('AL-', s.allocations.map((a) => a.id), 1, 2)
  const delivery: Delivery = { id: deliveryId, shelterId: rec.shelterId, volunteerId: null, items, scheduledDate: day(at, 1), status: 'Awaiting Assignment', allocationId, requestIds }
  const recommendations = s.recommendations.map((r) => (r.id === id ? { ...r, status: modified ? 'Modified' as const : 'Approved' as const, recommended: final, deliveryId } : r))
  const name = shelterOf(s, rec.shelterId)?.name ?? 'shelter'
  const next = log(
    { ...s, requests, inventory, recommendations, deliveries: [delivery, ...s.deliveries], allocations: [{ id: allocationId, recommendationId: id, shelterId: rec.shelterId, items, deliveryId, date: day(at) }, ...s.allocations] },
    at, 'Allocation', 'Coordinator', `${modified ? 'Modified and approved' : 'Approved'} ${id} for ${name}; delivery ${deliveryId} created`,
  )
  return { state: next, result: { ok: true, message: `${id} approved. Delivery ${deliveryId} created`, id: deliveryId } }
}

export const rejectRecommendation = (id: string): Rule => (s, at) => {
  const rec = s.recommendations.find((r) => r.id === id)
  if (!rec) return fail(s, 'Recommendation not found')
  if (rec.status !== 'Pending') return fail(s, `${id} is already ${rec.status}`)
  const next = log({ ...s, recommendations: s.recommendations.map((r) => (r.id === id ? { ...r, status: 'Rejected' as const } : r)) }, at, 'Allocation', 'Coordinator', `Rejected recommendation ${id}`)
  return { state: next, result: { ok: true, message: `${id} rejected` } }
}

const setVol = (s: AppState, id: string | null, availability: Availability) =>
  s.volunteers.map((v) => (v.id === id ? { ...v, availability } : v))

export const assignVolunteer = (deliveryId: string, volunteerId: string): Rule => (s, at) => {
  const d = s.deliveries.find((x) => x.id === deliveryId)
  const v = s.volunteers.find((x) => x.id === volunteerId)
  if (!d || !v) return fail(s, 'Delivery or volunteer not found')
  if (d.status === 'Completed') return fail(s, 'Delivery is already completed')
  if (v.availability !== 'Available') return fail(s, `${v.name} is not available`)
  let volunteers = setVol(s, d.volunteerId, 'Available')
  volunteers = volunteers.map((x) => (x.id === volunteerId ? { ...x, availability: 'Assigned' as const } : x))
  const deliveries = s.deliveries.map((x) => (x.id === deliveryId ? { ...x, volunteerId, status: 'Assigned' as const } : x))
  const next = log({ ...s, volunteers, deliveries }, at, 'Volunteer', 'Coordinator', `Assigned ${v.name} to delivery ${deliveryId}`)
  return { state: next, result: { ok: true, message: `${v.name} assigned to ${deliveryId}` } }
}

export const updateDeliveryStatus = (id: string, status: DeliveryStatus): Rule => (s, at) => {
  const d = s.deliveries.find((x) => x.id === id)
  if (!d) return fail(s, 'Delivery not found')
  if (d.status === 'Completed') return fail(s, 'Completed deliveries cannot change status')
  if (d.status === status) return fail(s, `Delivery is already ${status}`)
  if (['Assigned', 'In Progress', 'Completed'].includes(status) && !d.volunteerId) return fail(s, 'Assign a volunteer first')
  let next: AppState = { ...s, deliveries: s.deliveries.map((x) => (x.id === id ? { ...x, status } : x)) }
  if (status === 'Completed') {
    let inventory = next.inventory
    for (const l of d.items) inventory = patchInv(inventory, l.item, (i) => ({ allocated: Math.max(0, i.allocated - l.qty), delivered: i.delivered + l.qty }))
    const requests = next.requests.map((r) => {
      if (!d.requestIds.includes(r.id)) return r
      const qty = d.items.find((l) => l.item === r.item)?.qty ?? 0
      const qtyFulfilled = r.qtyFulfilled + Math.min(qty, r.qtyAllocated - r.qtyFulfilled)
      return { ...r, qtyFulfilled, status: reqStatus(r, qtyFulfilled, 'Fulfilled') }
    })
    const others = next.deliveries.some((x) => x.id !== id && x.volunteerId === d.volunteerId && x.status !== 'Completed')
    const volunteers = next.volunteers.map((v) =>
      v.id === d.volunteerId ? { ...v, completedDeliveries: v.completedDeliveries + 1, availability: others ? v.availability : ('Available' as const) } : v)
    next = { ...next, inventory, requests, volunteers }
  }
  const name = shelterOf(s, d.shelterId)?.name ?? 'shelter'
  next = log(next, at, 'Delivery', 'Coordinator', `Delivery ${id} to ${name} marked ${status}`)
  return { state: next, result: { ok: true, message: `${id} marked ${status}` } }
}

export const setVolunteerAvailability = (id: string, availability: Availability): Rule => (s, at) => {
  const v = s.volunteers.find((x) => x.id === id)
  if (!v) return fail(s, 'Volunteer not found')
  if (v.availability === availability) return fail(s, `${v.name} is already ${availability}`)
  const next = log({ ...s, volunteers: setVol(s, id, availability) }, at, 'Volunteer', 'Coordinator', `${v.name} set to ${availability}`)
  return { state: next, result: { ok: true, message: `${v.name} is now ${availability}` } }
}

