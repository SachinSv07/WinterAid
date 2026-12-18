import type { Activity } from '../types'
import { minutesAgo } from './time'

export const activity: Activity[] = [
  { id: 'A-01', timestamp: minutesAgo(8), type: 'Donation', actor: 'Aarav Sharma', description: 'Recorded donation of 120 Blankets at Anna Nagar Drop Point' },
  { id: 'A-02', timestamp: minutesAgo(22), type: 'Request', actor: 'North Haven Shelter', description: 'Requested 50 Blankets (R-1001)' },
  { id: 'A-03', timestamp: minutesAgo(35), type: 'Delivery', actor: 'System', description: 'Delivery WA-104 to Central Community Hall marked Delayed' },
  { id: 'A-04', timestamp: minutesAgo(58), type: 'Request', actor: 'Eastside Community Shelter', description: 'Requested 30 Winter Jackets (R-1003) — Critical' },
  { id: 'A-05', timestamp: minutesAgo(95), type: 'Volunteer', actor: 'Karthik Raman', description: 'Started delivery WA-102 to Riverside Relief Centre' },
  { id: 'A-06', timestamp: minutesAgo(130), type: 'Inventory', actor: 'System', description: 'Winter Jackets stock fell below critical threshold' },
  { id: 'A-07', timestamp: minutesAgo(190), type: 'Allocation', actor: 'Coordinator', description: 'Approved allocation for Hope Winter Shelter (40 Blankets, 30 Sleeping Bags)' },
  { id: 'A-08', timestamp: minutesAgo(240), type: 'Donation', actor: 'Diya Menon', description: 'Recorded donation of 45 Winter Jackets at T. Nagar Collection Camp' },
  { id: 'A-09', timestamp: minutesAgo(300), type: 'System', actor: 'System', description: '3 AI allocation recommendations generated' },
  { id: 'A-10', timestamp: minutesAgo(420), type: 'Volunteer', actor: 'Rohan Das', description: 'Assigned to delivery WA-103' },
  { id: 'A-11', timestamp: minutesAgo(560), type: 'Delivery', actor: 'Diya Menon', description: 'Delivery WA-101 to Eastside Community Shelter completed' },
  { id: 'A-12', timestamp: minutesAgo(700), type: 'Request', actor: 'Coordinator', description: 'Moved R-1005 to Under Review' },
  { id: 'A-13', timestamp: minutesAgo(900), type: 'Inventory', actor: 'System', description: 'Medical Kits stock fell below low-stock threshold' },
  { id: 'A-14', timestamp: minutesAgo(1200), type: 'Donation', actor: 'Manoj Pillai', description: 'Recorded donation of 60 Sleeping Bags at Mylapore Temple Hall' },
]
