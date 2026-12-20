import type { Delivery, DeliveryStatus, LineItem } from '../../types'

/** Statuses that count as "active" for a volunteer. All values come from the existing DeliveryStatus type. */
export const ACTIVE: DeliveryStatus[] = ['Assigned', 'In Progress', 'Delayed']

/** The only transitions a volunteer may trigger from this portal. */
export const NEXT: Partial<Record<DeliveryStatus, { to: DeliveryStatus; label: string }>> = {
  Assigned: { to: 'In Progress', label: 'Start delivery' },
  'In Progress': { to: 'Completed', label: 'Mark as completed' },
  Delayed: { to: 'In Progress', label: 'Resume delivery' },
}

export const isActive = (d: Delivery) => ACTIVE.includes(d.status)

export const formatDate = (s: string) => {
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? s : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export const isOverdue = (d: Delivery) => {
  if (d.status === 'Completed') return false
  const t = new Date(d.scheduledDate)
  if (Number.isNaN(t.getTime())) return false
  if (d.scheduledDate.length <= 10) t.setHours(23, 59, 59, 999)
  return t.getTime() < Date.now()
}

export const itemsText = (items: LineItem[]) => items.map((i) => `${i.qty} ${i.item}`).join(', ')
export const totalQty = (items: LineItem[]) => items.reduce((n, i) => n + i.qty, 0)

const rank: Record<string, number> = { 'In Progress': 0, Delayed: 1, Assigned: 2 }
/** Active deliveries first (in progress, delayed, assigned), then earliest date. */
export const byUrgency = (a: Delivery, b: Delivery) =>
  (rank[a.status] ?? 9) - (rank[b.status] ?? 9) || a.scheduledDate.localeCompare(b.scheduledDate)

export const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

export const initials = (name: string) => name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase()
