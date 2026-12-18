import { Snowflake, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { navSections } from './nav'

interface Props { collapsed: boolean; onToggle: () => void; mobileOpen: boolean; onMobileClose: () => void }

export default function Sidebar({ collapsed, onToggle, mobileOpen, onMobileClose }: Props) {
  const { page, setPage } = useApp()
  const slim = collapsed && !mobileOpen

  const body = (
    <div className="flex h-full flex-col bg-white">
      <div className={`flex h-16 items-center border-b border-gray-100 ${slim ? 'justify-center' : 'justify-between px-4'}`}>
        <div className="flex items-center gap-2.5">
          <span className="rounded-lg bg-gray-900 p-1.5 text-white"><Snowflake className="h-5 w-5" /></span>
          {!slim && (
            <div className="leading-tight">
              <p className="text-sm font-semibold text-gray-900">WinterAid</p>
              <p className="text-xs text-gray-500">Relief Operations</p>
            </div>
          )}
        </div>
        {mobileOpen && <button onClick={onMobileClose} aria-label="Close menu" className="p-1 text-gray-400 md:hidden"><X className="h-5 w-5" /></button>}
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto p-3">
        {navSections.map((sec) => (
          <div key={sec.title}>
            {!slim && <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-gray-400">{sec.title}</p>}
            <ul className="space-y-0.5">
              {sec.items.map(({ key, label, icon: Icon }) => (
                <li key={key}>
                  <button onClick={() => { setPage(key); onMobileClose() }} title={slim ? label : undefined}
                    className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors ${slim ? 'justify-center' : ''} ${page === key ? 'bg-gray-900 font-medium text-white' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'}`}>
                    <Icon className="h-4 w-4 shrink-0" />
                    {!slim && <span className="truncate">{label}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-gray-100 p-3">
        <div className={`flex items-center gap-2.5 rounded-lg bg-gray-50 p-2 ${slim ? 'justify-center' : ''}`}>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-xs font-semibold text-amber-700">WA</span>
          {!slim && (
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-medium text-gray-900">WinterAid Relief Network</p>
              <p className="text-xs text-gray-500">Organisation</p>
            </div>
          )}
        </div>
        <button onClick={onToggle} className="mt-2 hidden w-full items-center justify-center gap-2 rounded-lg py-1.5 text-xs text-gray-500 transition-colors hover:bg-gray-100 md:flex">
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <><PanelLeftClose className="h-4 w-4" />Collapse</>}
        </button>
      </div>
    </div>
  )

  return (
    <>
      <aside className={`hidden shrink-0 border-r border-gray-200 transition-[width] duration-150 md:block ${collapsed ? 'w-[68px]' : 'w-64'}`}>{body}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={onMobileClose} />
          <aside className="absolute left-0 top-0 h-full w-72 border-r border-gray-200 shadow-xl">{body}</aside>
        </div>
      )}
    </>
  )
}
