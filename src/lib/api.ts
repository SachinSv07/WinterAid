
import type { Shelter, Request } from '../types'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

// -----------------------------
// SHELTER TYPES
// -----------------------------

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

// -----------------------------
// REQUEST TYPES
// -----------------------------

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

// -----------------------------
// COMMON HELPERS
// -----------------------------

function getApiUrl() {
  if (!API_BASE_URL) {
    throw new Error('VITE_API_BASE_URL is not configured')
  }

  return API_BASE_URL.replace(/\/$/, '')
}

// -----------------------------
// SHELTER API
// -----------------------------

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
  const data: SheltersResponse = await response.json()

  if (!response.ok || !data.success || !Array.isArray(data.shelters)) {
    throw new Error('Failed to retrieve shelters from AWS')
  }

  return data.shelters.map(normalizeShelter)
}

export async function createShelter(
  input: ShelterInput
): Promise<Shelter> {
  const response = await fetch(`${getApiUrl()}/shelters`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  })

  const data: ShelterResponse = await response.json()

  if (!response.ok || !data.success || !data.shelter) {
    throw new Error(
      (data as { error?: string }).error ?? 'Failed to create shelter'
    )
  }

  return normalizeShelter(data.shelter)
}

// -----------------------------
// REQUEST API
// -----------------------------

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
  const data: RequestsResponse = await response.json()

  if (!response.ok || !data.success || !Array.isArray(data.requests)) {
    throw new Error('Failed to retrieve requests from AWS')
  }

  return data.requests.map(normalizeRequest)
}

export async function createRequest(
  input: RequestInput
): Promise<Request> {
  const response = await fetch(`${getApiUrl()}/requests`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  })

  const data: RequestResponse = await response.json()

  if (!response.ok || !data.success || !data.request) {
    throw new Error(
      (data as { error?: string }).error ?? 'Failed to create request'
    )
  }

  return normalizeRequest(data.request)
}
