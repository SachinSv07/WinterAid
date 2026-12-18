import type { AppState, InventoryItem, StockStatus } from '../types'
import { KPI_TARGETS, initialState } from '../data'

export function stockStatus(i: InventoryItem): StockStatus {
  if (i.available <= i.lowStockThreshold * 0.5) return 'Critical'
  if (i.available < i.lowStockThreshold) return 'Low'
  return 'Healthy'
}

export const isPending = (s: string) => s === 'Pending' || s === 'Under Review'

const countActiveShelters = (s: AppState) => s.shelters.filter((x) => x.status !== 'Closed').length
const countActiveVolunteers = (s: AppState) => s.volunteers.filter((x) => x.availability !== 'Unavailable').length
const countPending = (s: AppState) => s.requests.filter((r) => isPending(r.status)).length
const countAvailable = (s: AppState) => s.inventory.reduce((n, i) => n + i.available, 0)

// Offsets represent the wider network beyond the detailed mock records; fixed from the seed.
const base = {
  shelters: KPI_TARGETS.activeShelters - countActiveShelters(initialState),
  volunteers: KPI_TARGETS.activeVolunteers - countActiveVolunteers(initialState),
  requests: KPI_TARGETS.pendingRequests - countPending(initialState),
  items: KPI_TARGETS.availableItems - countAvailable(initialState),
}

export function kpis(s: AppState) {
  return {
    activeShelters: countActiveShelters(s) + base.shelters,
    activeVolunteers: countActiveVolunteers(s) + base.volunteers,
    pendingRequests: countPending(s) + base.requests,
    availableItems: countAvailable(s) + base.items,
  }
}

export const shelterName = (s: AppState, id: string) => s.shelters.find((x) => x.id === id)?.name ?? 'Unknown shelter'
export const volunteerName = (s: AppState, id: string | null) =>
  id ? s.volunteers.find((x) => x.id === id)?.name ?? 'Unknown' : 'Unassigned'
export const pendingForShelter = (s: AppState, id: string) =>
  s.requests.filter((r) => r.shelterId === id && isPending(r.status)).length
export const activeAssignments = (s: AppState, volunteerId: string) =>
  s.deliveries.filter((d) => d.volunteerId === volunteerId && d.status !== 'Completed')
export const availableOf = (s: AppState, item: string) => s.inventory.find((i) => i.item === item)?.available ?? 0
export const itemsSummary = (items: { item: string; qty: number }[]) => items.map((i) => `${i.qty} ${i.item}`).join(', ')

export function relativeTime(iso: string, now = Date.now()) {
  const m = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000))
  if (m < 1) return 'Just now'
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} hr ago`
  return `${Math.round(h / 24)} d ago`
}

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
