import type { AppState } from '../types'
import { shelters } from './shelters'
import { volunteers } from './volunteers'
import { requests } from './requests'
import { donations } from './donations'
import { inventory } from './inventory'
import { deliveries, allocations } from './deliveries'
import { recommendations } from './recommendations'
import { activity } from './activity'

export const initialState: AppState = {
  shelters, volunteers, requests, donations, inventory,
  deliveries, allocations, recommendations, activity,
}

// The wider relief network is larger than the detailed mock set. Targets below are what the
// Overview KPIs should read at start; the offset is computed from the seed so KPIs stay live.
export const KPI_TARGETS = { activeShelters: 12, activeVolunteers: 48, pendingRequests: 18, availableItems: 1240 }
