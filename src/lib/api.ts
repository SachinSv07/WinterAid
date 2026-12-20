
import type {
  Shelter,
  Request,
  InventoryItem,
  Donation,
  Delivery,
  Volunteer,
  Availability,
  Activity,
} from '../types'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

// ============================================================
// SHELTERS
// ============================================================

type ShelterInput = Omit<Shelter, 'id' | 'lastUpdated'>

interface ShelterRecord {
  shelterId?: string
  id?: string
  name: string
  location: string
  peopleSupported: number
  status: Shelter['status']
  priority: Shelter['priority']
  contactName?: string
  contactPhone?: string
  contactEmail?: string
  lastUpdated?: string
}

interface SheltersResponse {
  success: boolean
  count: number
  shelters: ShelterRecord[]
}

interface ShelterResponse {
  success: boolean
  message: string
  shelter: ShelterRecord
}

// ============================================================
// REQUESTS
// ============================================================

export type RequestInput = Pick<
  Request,
  'shelterId' | 'item' | 'qtyRequested' | 'priority' | 'notes'
>

interface RequestRecord {
  requestId?: string
  id?: string
  shelterId: string
  item: Request['item']
  qtyRequested: number
  qtyAllocated: number
  qtyFulfilled: number
  priority: Request['priority']
  date: string
  status: Request['status']
  notes: string
}

interface RequestsResponse {
  success: boolean
  count: number
  requests: RequestRecord[]
}

interface RequestResponse {
  success: boolean
  message: string
  request: RequestRecord
}

// ============================================================
// DONATIONS
// ============================================================

export type DonationInput = Pick<
  Donation,
  'volunteerId' | 'item' | 'qty' | 'location' | 'date' | 'notes'
>

interface DonationRecord {
  donationId?: string
  id?: string
  volunteerId: string
  item: Donation['item']
  qty: number
  location: string
  date: string
  verification: Donation['verification']
  notes: string
}

interface DonationsResponse {
  success: boolean
  count: number
  donations: DonationRecord[]
}

interface DonationResponse {
  success: boolean
  message: string
  donation: DonationRecord
}

// ============================================================
// INVENTORY
// ============================================================

interface InventoryResponse {
  success: boolean
  count: number
  inventory: InventoryItem[]
}

// ============================================================
// DELIVERIES
// ============================================================

export type DeliveryInput = Pick<
  Delivery,
  'shelterId' | 'items' | 'scheduledDate' | 'requestIds'
> & {
  volunteerId?: string
  allocationId?: string
  deliveryId?: string
}

export type DeliveryUpdate = {
  deliveryId: string
  volunteerId?: string
  status?: Delivery['status']
}

interface DeliveryRecord {
  deliveryId?: string
  id?: string
  shelterId: string
  volunteerId?: string | null
  items: Delivery['items']
  scheduledDate: string
  status: Delivery['status']
  allocationId?: string
  requestIds: string[]
}

interface DeliveriesResponse {
  success: boolean
  count: number
  deliveries: DeliveryRecord[]
}

interface DeliveryResponse {
  success: boolean
  message: string
  delivery: DeliveryRecord
}

// ============================================================
// VOLUNTEERS
// ============================================================

interface VolunteerRecord {
  volunteerId?: string
  id?: string
  name: string
  contact?: string
  availability: Availability
  completedDeliveries: number
}

interface VolunteersResponse {
  success: boolean
  count: number
  volunteers: VolunteerRecord[]
}

interface VolunteerResponse {
  success: boolean
  message: string
  volunteer: VolunteerRecord
}

// ============================================================
// COMMON HELPERS
// ============================================================

function getApiUrl() {
  if (!API_BASE_URL) {
    throw new Error('VITE_API_BASE_URL is not configured')
  }

  return API_BASE_URL.replace(/\/$/, '')
}

async function parseResponse<T>(response: Response): Promise<T> {
  let data: any

  try {
    data = await response.json()
  } catch {
    throw new Error(`API returned an invalid response (${response.status})`)
  }

  if (!response.ok || data.success === false) {
    throw new Error(
      data.error ?? data.message ?? `API request failed (${response.status})`
    )
  }

  return data as T
}

// ============================================================
// SHELTER API
// ============================================================

function normalizeShelter(shelter: ShelterRecord): Shelter {
  return {
    id: shelter.shelterId ?? shelter.id ?? '',
    name: shelter.name,
    location: shelter.location,
    peopleSupported: Number(shelter.peopleSupported),
    status: shelter.status,
    priority: shelter.priority,
    contactName: shelter.contactName ?? 'Not provided',
    contactPhone: shelter.contactPhone ?? '',
    contactEmail: shelter.contactEmail ?? '',
    lastUpdated: shelter.lastUpdated ?? new Date().toISOString(),
  }
}

export async function getShelters(): Promise<Shelter[]> {
  const response = await fetch(`${getApiUrl()}/shelters`)
  const data = await parseResponse<SheltersResponse>(response)

  if (!Array.isArray(data.shelters)) {
    throw new Error('Invalid shelters response from AWS')
  }

  return data.shelters.map(normalizeShelter)
}

export async function createShelter(
  input: ShelterInput
): Promise<Shelter> {
  const response = await fetch(`${getApiUrl()}/shelters`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })

  const data = await parseResponse<ShelterResponse>(response)

  if (!data.shelter) {
    throw new Error('Invalid shelter response from AWS')
  }

  return normalizeShelter(data.shelter)
}

// ============================================================
// REQUEST API
// ============================================================

function normalizeRequest(request: RequestRecord): Request {
  return {
    id: request.requestId ?? request.id ?? '',
    shelterId: request.shelterId,
    item: request.item,
    qtyRequested: Number(request.qtyRequested),
    qtyAllocated: Number(request.qtyAllocated),
    qtyFulfilled: Number(request.qtyFulfilled),
    priority: request.priority,
    date: request.date,
    status: request.status,
    notes: request.notes ?? '',
  }
}

export async function getRequests(): Promise<Request[]> {
  const response = await fetch(`${getApiUrl()}/requests`)
  const data = await parseResponse<RequestsResponse>(response)

  if (!Array.isArray(data.requests)) {
    throw new Error('Invalid requests response from AWS')
  }

  return data.requests.map(normalizeRequest)
}

export async function createRequest(
  input: RequestInput
): Promise<Request> {
  const response = await fetch(`${getApiUrl()}/requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })

  const data = await parseResponse<RequestResponse>(response)

  if (!data.request) {
    throw new Error('Invalid request response from AWS')
  }

  return normalizeRequest(data.request)
}

// ============================================================
// INVENTORY API
// ============================================================

export async function getInventory(): Promise<InventoryItem[]> {
  const response = await fetch(`${getApiUrl()}/inventory`)
  const data = await parseResponse<InventoryResponse>(response)

  if (!Array.isArray(data.inventory)) {
    throw new Error('Invalid inventory response from AWS')
  }

  return data.inventory.map((item) => ({
    item: item.item,
    totalCollected: Number(item.totalCollected),
    available: Number(item.available),
    allocated: Number(item.allocated),
    delivered: Number(item.delivered),
    lowStockThreshold: Number(item.lowStockThreshold),
  }))
}

// ============================================================
// DONATION API
// ============================================================

function normalizeDonation(donation: DonationRecord): Donation {
  return {
    id: donation.donationId ?? donation.id ?? '',
    volunteerId: donation.volunteerId,
    item: donation.item,
    qty: Number(donation.qty),
    location: donation.location,
    date: donation.date,
    verification: donation.verification,
    notes: donation.notes ?? '',
  }
}

export async function getDonations(): Promise<Donation[]> {
  const response = await fetch(`${getApiUrl()}/donations`)
  const data = await parseResponse<DonationsResponse>(response)

  if (!Array.isArray(data.donations)) {
    throw new Error('Invalid donations response from AWS')
  }

  return data.donations.map(normalizeDonation)
}

export async function createDonation(
  input: DonationInput
): Promise<Donation> {
  const response = await fetch(`${getApiUrl()}/donations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })

  const data = await parseResponse<DonationResponse>(response)

  if (!data.donation) {
    throw new Error('Invalid donation response from AWS')
  }

  return normalizeDonation(data.donation)
}

export async function verifyDonation(
  donationId: string
): Promise<Donation> {
  const response = await fetch(`${getApiUrl()}/donations`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      donationId,
      verification: 'Verified',
    }),
  })

  const data = await parseResponse<DonationResponse>(response)

  if (!data.donation) {
    throw new Error('Invalid donation verification response from AWS')
  }

  return normalizeDonation(data.donation)
}

// ============================================================
// DELIVERY API
// ============================================================

function normalizeDelivery(delivery: DeliveryRecord): Delivery {
  return {
    id: delivery.deliveryId ?? delivery.id ?? '',
    shelterId: delivery.shelterId,
    volunteerId: delivery.volunteerId ?? null,
    items: delivery.items,
    scheduledDate: delivery.scheduledDate,
    status: delivery.status,
    allocationId: delivery.allocationId,
    requestIds: delivery.requestIds ?? [],
  }
}

export async function getDeliveries(): Promise<Delivery[]> {
  const response = await fetch(`${getApiUrl()}/deliveries`)
  const data = await parseResponse<DeliveriesResponse>(response)

  if (!Array.isArray(data.deliveries)) {
    throw new Error('Invalid deliveries response from AWS')
  }

  return data.deliveries.map(normalizeDelivery)
}

export async function createDelivery(
  input: DeliveryInput
): Promise<Delivery> {
  const response = await fetch(`${getApiUrl()}/deliveries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })

  const data = await parseResponse<DeliveryResponse>(response)

  if (!data.delivery) {
    throw new Error('Invalid delivery response from AWS')
  }

  return normalizeDelivery(data.delivery)
}

export async function updateDelivery(
  input: DeliveryUpdate
): Promise<Delivery> {
  const response = await fetch(`${getApiUrl()}/deliveries`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })

  const data = await parseResponse<DeliveryResponse>(response)

  if (!data.delivery) {
    throw new Error('Invalid delivery update response from AWS')
  }

  return normalizeDelivery(data.delivery)
}

// ============================================================
// VOLUNTEER API
// ============================================================

function normalizeVolunteer(volunteer: VolunteerRecord): Volunteer {
  return {
    id: volunteer.volunteerId ?? volunteer.id ?? '',
    name: volunteer.name,
    contact: volunteer.contact ?? '',
    availability: volunteer.availability,
    completedDeliveries: Number(volunteer.completedDeliveries ?? 0),
  }
}

export async function getVolunteers(): Promise<Volunteer[]> {
  const response = await fetch(`${getApiUrl()}/volunteers`)
  const data = await parseResponse<VolunteersResponse>(response)

  if (!Array.isArray(data.volunteers)) {
    throw new Error('Invalid volunteers response from AWS')
  }

  return data.volunteers.map(normalizeVolunteer)
}

export async function updateVolunteerAvailability(
  volunteerId: string,
  availability: Availability
): Promise<Volunteer> {
  const response = await fetch(`${getApiUrl()}/volunteers`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ volunteerId, availability }),
  })

  const data = await parseResponse<VolunteerResponse>(response)

  if (!data.volunteer) {
    throw new Error('Invalid volunteer update response from AWS')
  }

  return normalizeVolunteer(data.volunteer)
}

// ============================================================
// ALERTS API
// ============================================================

export interface WinterAidAlert {
  alertId: string
  alertType: string
  severity: 'Critical' | 'High' | 'Medium' | 'Low'
  relatedRecordId?: string
  message: string
  status: 'Active' | 'Resolved'
  createdAt: string
  updatedAt?: string
  resolvedAt?: string
}

interface AlertsResponse {
  success: boolean
  count: number
  activeCount: number
  alerts: WinterAidAlert[]
}

export async function getAlerts(): Promise<WinterAidAlert[]> {
  const response = await fetch(`${getApiUrl()}/alerts`)
  const data = await parseResponse<AlertsResponse>(response)

  if (!Array.isArray(data.alerts)) {
    throw new Error('Invalid alerts response from AWS')
  }

  return data.alerts
}

// ============================================================
// ACTIVITY API
// ============================================================

export interface WinterAidActivity {
  id: string
  activityId?: string
  timestamp: string
  type: Activity['type']
  actor: string
  description: string
  relatedRecordId?: string
}

interface ActivityResponse {
  success: boolean
  count: number
  activities: WinterAidActivity[]
}

export async function getActivity(): Promise<WinterAidActivity[]> {
  const response = await fetch(`${getApiUrl()}/activity`)
  const data = await parseResponse<ActivityResponse>(response)

  if (!Array.isArray(data.activities)) {
    throw new Error('Invalid activity response from AWS')
  }

  return data.activities.map((activity) => ({
    ...activity,
    id: activity.activityId ?? activity.id,
  }))
} 