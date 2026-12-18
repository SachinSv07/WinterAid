import { useState } from 'react'
import { ChevronDown, Info } from 'lucide-react'

const steps = [
  'Checks shelter requirements',
  'Compares available inventory',
  'Considers priority and urgency',
  'Suggests an allocation',
  'Waits for coordinator approval',
]

export default function HowAIDecides() {
  const [open, setOpen] = useState(true)
  return (
    <aside className="rounded-lg border border-gray-200 bg-white">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between px-4 py-3 text-left">
        <span className="flex items-center gap-2 text-sm font-semibold text-gray-900"><Info className="h-4 w-4 text-gray-500" />How AI decides</span>
        <ChevronDown className={`h-4 w-4 text-gray-400 transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ol className="space-y-3 border-t border-gray-100 p-4">
          {steps.map((s, i) => (
            <li key={s} className="flex items-start gap-3 text-sm text-gray-700">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-medium text-gray-600">{i + 1}</span>{s}
            </li>
          ))}
        </ol>
      )}
    </aside>
  )
}
