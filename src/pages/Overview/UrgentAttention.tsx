import { useMemo } from 'react'
import { AlertTriangle } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { isPending, shelterName, stockStatus } from '../../context/selectors'
import type { PageKey } from '../../types'

interface Item { id: string; text: string; severity: 'red' | 'amber'; label: string; to: PageKey }
const dot = { red: 'bg-red-500', amber: 'bg-amber-500' }

export default function UrgentAttention() {
  const { state, setPage } = useApp()
  const items = useMemo<Item[]>(() => {
    const out: Item[] = []
    const seen = new Set<string>()
    const urgent = state.requests
      .filter((r) => isPending(r.status) && (r.priority === 'Critical' || r.priority === 'High'))
      .sort((a, b) => (a.priority === b.priority ? 0 : a.priority === 'Critical' ? -1 : 1))
    for (const r of urgent) {
      if (seen.has(r.shelterId) || seen.size >= 2) continue
      seen.add(r.shelterId)
      out.push({ id: r.id, text: `${shelterName(state, r.shelterId)} needs ${r.qtyRequested} ${r.item}`, severity: r.priority === 'Critical' ? 'red' : 'amber', label: 'Review allocation', to: 'allocation' })
    }
    for (const i of state.inventory) {
      if (stockStatus(i) === 'Critical') out.push({ id: `inv-${i.item}`, text: `${i.item} shortage: only ${i.available} available`, severity: 'red', label: 'View inventory', to: 'inventory' })
    }
    for (const d of state.deliveries) {
      if (d.status === 'Delayed') out.push({ id: d.id, text: `Delivery ${d.id} to ${shelterName(state, d.shelterId)} is delayed`, severity: 'red', label: 'View delivery', to: 'deliveries' })
    }
    return out.slice(0, 5)
  }, [state])

  return (
    <section className="rounded-lg border border-gray-200 bg-white">
      <div className="flex items-center gap-2 border-b border-gray-100 px-4 py-3">
        <AlertTriangle className="h-4 w-4 text-amber-600" />
        <h3 className="text-sm font-semibold text-gray-900">Urgent Attention</h3>
      </div>
      {items.length === 0 && <p className="p-4 text-sm text-gray-500">Nothing urgent right now.</p>}
      <ul className="divide-y divide-gray-100">
        {items.map((it) => (
          <li key={it.id} className="flex items-center gap-3 px-4 py-3">
            <span className={`h-2 w-2 shrink-0 rounded-full ${dot[it.severity]}`} />
            <p className="flex-1 text-sm text-gray-800">{it.text}</p>
            <button onClick={() => setPage(it.to)} className="shrink-0 text-sm font-medium text-gray-900 underline-offset-2 transition-colors hover:underline">{it.label}</button>
          </li>
        ))}
      </ul>
    </section>
  )
}
