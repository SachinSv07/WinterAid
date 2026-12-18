
export type ShelterStatus = 'Active' | 'At Capacity' | 'Closed'
export type Priority = 'Critical' | 'High' | 'Medium' | 'Low'
export type ItemType = 'Blankets' | 'Winter Jackets' | 'Food Kits' | 'Medical Kits' | 'Sleeping Bags'
export type RequestStatus = 'Pending' | 'Under Review' | 'Approved' | 'Partially Fulfilled' | 'Fulfilled' | 'Rejected'
export type Verification = 'Verified' | 'Pending'
export type Availability = 'Available' | 'Assigned' | 'Unavailable'
export type DeliveryStatus = 'Awaiting Assignment' | 'Assigned' | 'In Progress' | 'Completed' | 'Delayed'
export type RecStatus = 'Pending' | 'Approved' | 'Modified' | 'Rejected'
export type ActivityType = 'Donation' | 'Request' | 'Allocation' | 'Delivery' | 'Volunteer' | 'Inventory' | 'System'
export type StockStatus = 'Critical' | 'Low' | 'Healthy'

export type PageKey =
  | 'overview'
  | 'shelters'
  | 'requests'
  | 'inventory'
  | 'allocation'
  | 'assistant'
  | 'volunteers'
  | 'deliveries'
  | 'activity'
  | 'settings'

export interface Shelter {
  id: string
  name: string
  location: string
  peopleSupported: number
  status: ShelterStatus
  priority: Priority
  contactName: string
  contactPhone: string
  contactEmail: string
  lastUpdated: string
}

export interface Request {
  id: string
  shelterId: string
  item: ItemType
  qtyRequested: number
  qtyAllocated: number
  qtyFulfilled: number
  priority: Priority
  date: string
  status: RequestStatus
  notes: string
}

export interface InventoryItem {
  item: ItemType
  totalCollected: number
  available: number
  allocated: number
  delivered: number
  lowStockThreshold: number
}

export interface Donation {
  id: string
  volunteerId: string
  item: ItemType
  qty: number
  location: string
  date: string
  verification: Verification
  notes: string
}

export interface Volunteer {
  id: string
  name: string
  contact: string
  availability: Availability
  completedDeliveries: number
}

export interface LineItem {
  item: ItemType
  qty: number
}

export interface Delivery {
  id: string
  shelterId: string
  volunteerId: string | null
  items: LineItem[]
  scheduledDate: string
  status: DeliveryStatus
  allocationId?: string
  requestIds: string[]
}

export interface Allocation {
  id: string
  recommendationId: string
  shelterId: string
  items: LineItem[]
  deliveryId: string
  date: string
}

export interface Need {
  item: ItemType
  qty: number
  requestId: string
}

export interface Recommendation {
  id: string
  shelterId: string
  priority: Priority
  needs: Need[]
  recommended: LineItem[]
  reason: string
  status: RecStatus
  deliveryId?: string
}

export interface Activity {
  id: string
  timestamp: string
  type: ActivityType
  actor: string
  description: string
}

export interface AppState {
  shelters: Shelter[]
  requests: Request[]
  inventory: InventoryItem[]
  donations: Donation[]
  volunteers: Volunteer[]
  deliveries: Delivery[]
  recommendations: Recommendation[]
  allocations: Allocation[]
  activity: Activity[]
}

export interface ActionResult {
  ok: boolean
  message: string
  id?: string
}
