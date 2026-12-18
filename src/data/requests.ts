import type { Request } from '../types'
import { daysAgo } from './time'

export const requests: Request[] = [
  { id: 'R-1001', shelterId: 'S-01', item: 'Blankets', qtyRequested: 50, qtyAllocated: 0, qtyFulfilled: 0, priority: 'High', date: daysAgo(1), status: 'Pending', notes: 'Overnight temperatures dropping below 4°C.' },
  { id: 'R-1002', shelterId: 'S-01', item: 'Winter Jackets', qtyRequested: 20, qtyAllocated: 0, qtyFulfilled: 0, priority: 'High', date: daysAgo(1), status: 'Pending', notes: 'Mostly adult sizes M and L.' },
  { id: 'R-1003', shelterId: 'S-02', item: 'Winter Jackets', qtyRequested: 30, qtyAllocated: 0, qtyFulfilled: 0, priority: 'Critical', date: daysAgo(0), status: 'Pending', notes: 'Families arrived without warm clothing.' },
  { id: 'R-1004', shelterId: 'S-02', item: 'Food Kits', qtyRequested: 50, qtyAllocated: 0, qtyFulfilled: 0, priority: 'High', date: daysAgo(0), status: 'Pending', notes: '' },
  { id: 'R-1005', shelterId: 'S-03', item: 'Medical Kits', qtyRequested: 20, qtyAllocated: 0, qtyFulfilled: 0, priority: 'Medium', date: daysAgo(2), status: 'Under Review', notes: 'Cold-related ailments reported.' },
  { id: 'R-1006', shelterId: 'S-03', item: 'Sleeping Bags', qtyRequested: 40, qtyAllocated: 0, qtyFulfilled: 0, priority: 'Medium', date: daysAgo(2), status: 'Pending', notes: '' },
  { id: 'R-1007', shelterId: 'S-04', item: 'Blankets', qtyRequested: 40, qtyAllocated: 40, qtyFulfilled: 0, priority: 'High', date: daysAgo(3), status: 'Approved', notes: '' },
  { id: 'R-1008', shelterId: 'S-04', item: 'Sleeping Bags', qtyRequested: 30, qtyAllocated: 30, qtyFulfilled: 0, priority: 'Medium', date: daysAgo(3), status: 'Approved', notes: '' },
  { id: 'R-1009', shelterId: 'S-05', item: 'Medical Kits', qtyRequested: 25, qtyAllocated: 25, qtyFulfilled: 0, priority: 'Critical', date: daysAgo(4), status: 'Approved', notes: 'Delivery delayed due to road closure.' },
  { id: 'R-1010', shelterId: 'S-05', item: 'Blankets', qtyRequested: 50, qtyAllocated: 50, qtyFulfilled: 0, priority: 'High', date: daysAgo(4), status: 'Approved', notes: '' },
  { id: 'R-1011', shelterId: 'S-06', item: 'Winter Jackets', qtyRequested: 40, qtyAllocated: 40, qtyFulfilled: 0, priority: 'High', date: daysAgo(2), status: 'Approved', notes: '' },
  { id: 'R-1012', shelterId: 'S-03', item: 'Food Kits', qtyRequested: 80, qtyAllocated: 80, qtyFulfilled: 0, priority: 'High', date: daysAgo(3), status: 'Approved', notes: '' },
  { id: 'R-1013', shelterId: 'S-02', item: 'Blankets', qtyRequested: 60, qtyAllocated: 60, qtyFulfilled: 60, priority: 'Medium', date: daysAgo(6), status: 'Fulfilled', notes: '' },
  { id: 'R-1014', shelterId: 'S-02', item: 'Winter Jackets', qtyRequested: 30, qtyAllocated: 30, qtyFulfilled: 30, priority: 'High', date: daysAgo(6), status: 'Fulfilled', notes: '' },
]
