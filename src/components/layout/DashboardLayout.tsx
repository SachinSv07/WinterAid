import { useState, type ReactNode } from 'react'
import Sidebar from './Sidebar'
import Topbar from './Topbar'

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobile, setMobile] = useState(false)
  return (
    <div className="flex h-full bg-[#FAF8F5]">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} mobileOpen={mobile} onMobileClose={() => setMobile(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenu={() => setMobile(true)} />
        <main className="flex-1 overflow-y-auto p-4 md:p-6"><div className="mx-auto max-w-7xl">{children}</div></main>
      </div>
    </div>
  )
}
