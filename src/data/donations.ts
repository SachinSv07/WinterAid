import type { Donation } from '../types'
import { daysAgo } from './time'

export const donations: Donation[] = [
  { id: 'D-2001', volunteerId: 'V-01', item: 'Blankets', qty: 120, location: 'Anna Nagar Drop Point', date: daysAgo(0), verification: 'Verified', notes: '' },
  { id: 'D-2002', volunteerId: 'V-02', item: 'Winter Jackets', qty: 45, location: 'T. Nagar Collection Camp', date: daysAgo(0), verification: 'Pending', notes: 'Awaiting size check.' },
  { id: 'D-2003', volunteerId: 'V-04', item: 'Food Kits', qty: 200, location: 'Adyar Community Kitchen', date: daysAgo(1), verification: 'Verified', notes: '' },
  { id: 'D-2004', volunteerId: 'V-08', item: 'Medical Kits', qty: 30, location: 'Velachery Clinic', date: daysAgo(1), verification: 'Verified', notes: '' },
  { id: 'D-2005', volunteerId: 'V-09', item: 'Sleeping Bags', qty: 60, location: 'Mylapore Temple Hall', date: daysAgo(2), verification: 'Verified', notes: '' },
  { id: 'D-2006', volunteerId: 'V-10', item: 'Blankets', qty: 80, location: 'Guindy Corporate Drive', date: daysAgo(2), verification: 'Verified', notes: '' },
  { id: 'D-2007', volunteerId: 'V-01', item: 'Winter Jackets', qty: 25, location: 'Anna Nagar Drop Point', date: daysAgo(3), verification: 'Verified', notes: '' },
  { id: 'D-2008', volunteerId: 'V-05', item: 'Food Kits', qty: 150, location: 'Egmore Relief Hub', date: daysAgo(3), verification: 'Pending', notes: 'Expiry dates being checked.' },
  { id: 'D-2009', volunteerId: 'V-03', item: 'Sleeping Bags', qty: 40, location: 'Porur School Campus', date: daysAgo(4), verification: 'Verified', notes: '' },
  { id: 'D-2010', volunteerId: 'V-07', item: 'Medical Kits', qty: 20, location: 'Tambaram Health Centre', date: daysAgo(5), verification: 'Verified', notes: '' },
  { id: 'D-2011', volunteerId: 'V-02', item: 'Blankets', qty: 90, location: 'T. Nagar Collection Camp', date: daysAgo(5), verification: 'Verified', notes: '' },
]
