import { useEffect, useRef, useState } from 'react'
import { MoreHorizontal } from 'lucide-react'

export interface MenuItem { label: string; onClick: () => void; disabled?: boolean }
interface Props { items: MenuItem[]; label?: string }

export default function ActionMenu({ items, label = 'Actions' }: Props) {
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null)
  const btn = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!pos) return
    const close = () => setPos(null)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    window.addEventListener('click', close)
    return () => {
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
      window.removeEventListener('click', close)
    }
  }, [pos])

  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (pos) return setPos(null)
    const r = btn.current!.getBoundingClientRect()
    setPos({ top: r.bottom + 4, right: window.innerWidth - r.right })
  }

  return (
    <>
      <button ref={btn} onClick={toggle} aria-label={label} className="rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800">
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {pos && (
        <div className="fixed z-[60] min-w-44 rounded-lg border border-gray-200 bg-white py-1 shadow-lg" style={{ top: pos.top, right: pos.right }}>
          {items.map((it) => (
            <button key={it.label} disabled={it.disabled}
              onClick={(e) => { e.stopPropagation(); setPos(null); it.onClick() }}
              className="block w-full px-3 py-1.5 text-left text-sm text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:text-gray-300">
              {it.label}
            </button>
          ))}
        </div>
      )}
    </>
  )
}
