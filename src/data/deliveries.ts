import type { Delivery, Allocation } from '../types'
import { daysAgo, daysAhead } from './time'

export const deliveries: Delivery[] = [
  { id: 'WA-101', shelterId: 'S-02', volunteerId: 'V-02', items: [{ item: 'Blankets', qty: 60 }, { item: 'Winter Jackets', qty: 30 }], scheduledDate: daysAgo(4), status: 'Completed', requestIds: ['R-1013', 'R-1014'] },
  { id: 'WA-102', shelterId: 'S-03', volunteerId: 'V-03', items: [{ item: 'Food Kits', qty: 80 }], scheduledDate: daysAhead(0), status: 'In Progress', allocationId: 'AL-02', requestIds: ['R-1012'] },
  { id: 'WA-103', shelterId: 'S-04', volunteerId: 'V-05', items: [{ item: 'Blankets', qty: 40 }, { item: 'Sleeping Bags', qty: 30 }], scheduledDate: daysAhead(1), status: 'Assigned', allocationId: 'AL-03', requestIds: ['R-1007', 'R-1008'] },
  { id: 'WA-104', shelterId: 'S-05', volunteerId: 'V-07', items: [{ item: 'Medical Kits', qty: 25 }, { item: 'Blankets', qty: 50 }], scheduledDate: daysAgo(1), status: 'Delayed', allocationId: 'AL-04', requestIds: ['R-1009', 'R-1010'] },
  { id: 'WA-105', shelterId: 'S-06', volunteerId: null, items: [{ item: 'Winter Jackets', qty: 40 }], scheduledDate: daysAhead(2), status: 'Awaiting Assignment', allocationId: 'AL-05', requestIds: ['R-1011'] },
]

export const allocations: Allocation[] = [
  { id: 'AL-02', recommendationId: 'WA-000', shelterId: 'S-03', items: [{ item: 'Food Kits', qty: 80 }], deliveryId: 'WA-102', date: daysAgo(3) },
  { id: 'AL-03', recommendationId: 'WA-000', shelterId: 'S-04', items: [{ item: 'Blankets', qty: 40 }, { item: 'Sleeping Bags', qty: 30 }], deliveryId: 'WA-103', date: daysAgo(3) },
  { id: 'AL-04', recommendationId: 'WA-000', shelterId: 'S-05', items: [{ item: 'Medical Kits', qty: 25 }, { item: 'Blankets', qty: 50 }], deliveryId: 'WA-104', date: daysAgo(4) },
  { id: 'AL-05', recommendationId: 'WA-000', shelterId: 'S-06', items: [{ item: 'Winter Jackets', qty: 40 }], deliveryId: 'WA-105', date: daysAgo(2) },
]
