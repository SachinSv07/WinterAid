import { useMemo, useState } from 'react'
import { Bell, Menu, Search } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { relativeTime } from '../../context/selectors'
import { navSections, pageLabel } from './nav'
import type { PageKey } from '../../types'

export default function Topbar({ onMenu }: { onMenu: () => void }) {
  const { page, setPage, state } = useApp()
  const [q, setQ] = useState('')
  const [bell, setBell] = useState(false)
  const [unread, setUnread] = useState(true)

  const results = useMemo(() => {
    const t = q.trim().toLowerCase()
    if (!t) return []
    const pages = navSections.flatMap((s) => s.items).filter((i) => i.label.toLowerCase().includes(t)).map((i) => ({ label: i.label, key: i.key as PageKey, sub: 'Page' }))
    const shelters = state.shelters.filter((s) => s.name.toLowerCase().includes(t)).map((s) => ({ label: s.name, key: 'shelters' as PageKey, sub: 'Shelter' }))
    const vols = state.volunteers.filter((v) => v.name.toLowerCase().includes(t)).map((v) => ({ label: v.name, key: 'volunteers' as PageKey, sub: 'Volunteer' }))
    return [...pages, ...shelters, ...vols].slice(0, 6)
  }, [q, state.shelters, state.volunteers])

  const go = (k: PageKey) => { setPage(k); setQ('') }

  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b border-gray-200 bg-white px-4 md:px-6">
      <button onClick={onMenu} aria-label="Open menu" className="rounded-lg p-1.5 text-gray-600 hover:bg-gray-100 md:hidden"><Menu className="h-5 w-5" /></button>
      <div className="min-w-0">
        <p className="hidden text-xs text-gray-400 sm:block">WinterAid / Coordinator</p>
        <h2 className="truncate text-sm font-semibold text-gray-900 sm:text-base">{pageLabel(page)}</h2>
      </div>

      <div className="relative ml-auto hidden w-full max-w-sm sm:block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && results[0] && go(results[0].key)}
          placeholder="Jump to a page, shelter or volunteer…"
          className="w-full rounded-lg border border-gray-200 bg-gray-50 py-2 pl-9 pr-3 text-sm outline-none transition-colors placeholder:text-gray-400 focus:border-gray-400 focus:bg-white" />
        {q.trim() && (
          <div className="absolute left-0 right-0 top-11 z-40 rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
            {results.length === 0 && <p className="px-3 py-2 text-sm text-gray-500">No matches</p>}
            {results.map((r, i) => (
              <button key={i} onClick={() => go(r.key)} className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-gray-50">
                <span className="truncate text-gray-800">{r.label}</span><span className="text-xs text-gray-400">{r.sub}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="relative ml-auto sm:ml-0">
        <button onClick={() => { setBell((b) => !b); setUnread(false) }} aria-label="Notifications" className="relative rounded-lg p-2 text-gray-600 transition-colors hover:bg-gray-100">
          <Bell className="h-5 w-5" />
          {unread && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-500" />}
        </button>
        {bell && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setBell(false)} />
            <div className="absolute right-0 top-11 z-40 w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-gray-200 bg-white shadow-lg">
              <p className="border-b border-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-900">Recent activity</p>
              <ul className="max-h-80 divide-y divide-gray-100 overflow-y-auto">
                {state.activity.slice(0, 5).map((a) => (
                  <li key={a.id} className="px-4 py-2.5">
                    <p className="text-sm text-gray-800">{a.description}</p>
                    <p className="mt-0.5 text-xs text-gray-400">{relativeTime(a.timestamp)}</p>
                  </li>
                ))}
              </ul>
              <button onClick={() => { setBell(false); setPage('activity') }} className="w-full border-t border-gray-100 px-4 py-2.5 text-left text-sm font-medium text-gray-700 hover:bg-gray-50">View all activity</button>
            </div>
          </>
        )}
      </div>

      <div className="flex items-center gap-2.5 border-l border-gray-200 pl-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gray-900 text-xs font-semibold text-white">AK</span>
        <div className="hidden leading-tight sm:block">
          <p className="text-sm font-medium text-gray-900">Ananya Krishnan</p>
          <p className="text-xs text-gray-500">Relief Coordinator</p>
        </div>
      </div>
    </header>
  )
}
