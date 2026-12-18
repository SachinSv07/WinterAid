
import type { AppState } from '../types'
import { shelters } from './shelters'
import { volunteers } from './volunteers'
import { requests } from './requests'
import { donations } from './donations'
import { inventory } from './inventory'
import { deliveries, allocations } from './deliveries'
import { activity } from './activity'

export const initialState: AppState = {
  shelters,
  volunteers,
  requests,
  donations,
  inventory,
  deliveries,
  allocations,
  recommendations: [],
  activity,
}

// Targets used by the Overview KPIs.
export const KPI_TARGETS = {
  activeShelters: 12,
  activeVolunteers: 48,
  pendingRequests: 18,
  availableItems: 1240,
}
