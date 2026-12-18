import type { InventoryItem } from '../../types'
import ProgressBar from '../ui/ProgressBar'

export const stockColors = { delivered: 'bg-green-500', allocated: 'bg-sky-400', available: 'bg-amber-400' }

export function StockBar({ inv, height }: { inv: InventoryItem; height?: string }) {
  return (
    <ProgressBar total={inv.totalCollected} height={height} segments={[
      { value: inv.delivered, className: stockColors.delivered, label: `Delivered ${inv.delivered}` },
      { value: inv.allocated, className: stockColors.allocated, label: `Allocated ${inv.allocated}` },
      { value: inv.available, className: stockColors.available, label: `Available ${inv.available}` },
    ]} />
  )
}

export function StockLegend() {
  const items = [['Delivered', stockColors.delivered], ['Allocated', stockColors.allocated], ['Available', stockColors.available]]
  return (
    <div className="flex flex-wrap gap-4 text-xs text-gray-500">
      {items.map(([l, c]) => <span key={l} className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${c}`} />{l}</span>)}
    </div>
  )
}
