
import type { Shelter } from '../types'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

type ShelterInput = Omit<Shelter, 'id' | 'lastUpdated'>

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

function getApiUrl() {
  if (!API_BASE_URL) {
    throw new Error('VITE_API_BASE_URL is not configured')
  }

  return API_BASE_URL.replace(/\/$/, '')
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
