
import {
  LayoutDashboard,
  Building2,
  ClipboardList,
  Package,
  Sparkles,
  Bot,
  Users,
  Truck,
  History,
  Settings,
  type LucideIcon,
} from 'lucide-react'

import type { PageKey } from '../../types'

export interface NavItem {
  key: PageKey
  label: string
  icon: LucideIcon
}

export const navSections: { title: string; items: NavItem[] }[] = [
  {
    title: 'Main',
    items: [
      { key: 'overview', label: 'Overview', icon: LayoutDashboard },
      { key: 'shelters', label: 'Shelters', icon: Building2 },
      { key: 'requests', label: 'Requests', icon: ClipboardList },
      { key: 'inventory', label: 'Donations & Inventory', icon: Package },
    ],
  },
  {
    title: 'Operations',
    items: [
      { key: 'allocation', label: 'AI Allocation Centre', icon: Sparkles },
      { key: 'assistant', label: 'AI Assistant', icon: Bot },
      { key: 'volunteers', label: 'Volunteers', icon: Users },
      { key: 'deliveries', label: 'Deliveries', icon: Truck },
    ],
  },
  {
    title: 'Other',
    items: [
      { key: 'activity', label: 'Activity Log', icon: History },
      { key: 'settings', label: 'Settings', icon: Settings },
    ],
  },
]

export const pageLabel = (key: PageKey) =>
  navSections
    .flatMap((section) => section.items)
    .find((item) => item.key === key)?.label ?? ''
