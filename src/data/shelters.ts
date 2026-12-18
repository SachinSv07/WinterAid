import type { Shelter } from '../types'
import { minutesAgo } from './time'

export const shelters: Shelter[] = [
  { id: 'S-01', name: 'North Haven Shelter', location: 'Northgate District', peopleSupported: 120, status: 'Active', priority: 'High', contactName: 'Priya Nair', contactPhone: '+91 98400 11201', contactEmail: 'priya@northhaven.org', lastUpdated: minutesAgo(25) },
  { id: 'S-02', name: 'Eastside Community Shelter', location: 'Eastside Quarter', peopleSupported: 95, status: 'Active', priority: 'Critical', contactName: 'Arjun Mehta', contactPhone: '+91 98400 11202', contactEmail: 'arjun@eastside.org', lastUpdated: minutesAgo(70) },
  { id: 'S-03', name: 'Riverside Relief Centre', location: 'Riverside Road', peopleSupported: 80, status: 'Active', priority: 'Medium', contactName: 'Kavya Iyer', contactPhone: '+91 98400 11203', contactEmail: 'kavya@riverside.org', lastUpdated: minutesAgo(180) },
  { id: 'S-04', name: 'Hope Winter Shelter', location: 'Old Market Lane', peopleSupported: 64, status: 'At Capacity', priority: 'High', contactName: 'Rahul Verma', contactPhone: '+91 98400 11204', contactEmail: 'rahul@hopewinter.org', lastUpdated: minutesAgo(240) },
  { id: 'S-05', name: 'Central Community Hall', location: 'Central Square', peopleSupported: 110, status: 'Active', priority: 'Critical', contactName: 'Meera Joshi', contactPhone: '+91 98400 11205', contactEmail: 'meera@centralhall.org', lastUpdated: minutesAgo(45) },
  { id: 'S-06', name: 'Sunrise Emergency Shelter', location: 'Hillview Colony', peopleSupported: 40, status: 'Closed', priority: 'Low', contactName: 'Dev Patel', contactPhone: '+91 98400 11206', contactEmail: 'dev@sunrise.org', lastUpdated: minutesAgo(1500) },
]
