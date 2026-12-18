import { Gift, ClipboardList, Sparkles, Truck, Users, Package, Settings2, type LucideIcon } from 'lucide-react'
import type { ActivityType } from '../../types'

const map: Record<ActivityType, LucideIcon> = {
  Donation: Gift, Request: ClipboardList, Allocation: Sparkles, Delivery: Truck, Volunteer: Users, Inventory: Package, System: Settings2,
}

export default function ActivityIcon({ type }: { type: ActivityType }) {
  const Icon = map[type]
  return <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-600"><Icon className="h-4 w-4" /></span>
}
