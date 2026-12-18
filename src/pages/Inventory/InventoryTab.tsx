import { AlertTriangle } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { stockStatus } from '../../context/selectors'
import StatusBadge from '../../components/ui/StatusBadge'
import { StockBar, StockLegend } from '../../components/shared/StockBar'

export default function InventoryTab() {
  const { state } = useApp()
  const low = state.inventory.filter((i) => stockStatus(i) !== 'Healthy')

  return (
    <>
      {low.length > 0 && (
        <div className="mb-5 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div className="text-sm">
            <p className="font-medium text-amber-900">{low.length} item{low.length === 1 ? '' : 's'} running low</p>
            <p className="mt-0.5 text-amber-800">{low.map((i) => `${i.item} (${i.available} left)`).join(' · ')}</p>
          </div>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {state.inventory.map((i) => {
          const st = stockStatus(i)
          return (
            <div key={i.item} className={`rounded-lg border bg-white p-4 ${st === 'Critical' ? 'border-red-200' : st === 'Low' ? 'border-amber-200' : 'border-gray-200'}`}>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-900">{i.item}</h3>
                <StatusBadge kind="stock" status={st} />
              </div>
              <p className="text-2xl font-semibold text-gray-900">{i.available.toLocaleString()}<span className="ml-1 text-sm font-normal text-gray-500">available</span></p>
              <div className="my-3"><StockBar inv={i} /></div>
              <dl className="grid grid-cols-3 gap-2 text-xs">
                <div><dt className="text-gray-500">Total</dt><dd className="font-medium text-gray-900">{i.totalCollected.toLocaleString()}</dd></div>
                <div><dt className="text-gray-500">Allocated</dt><dd className="font-medium text-gray-900">{i.allocated.toLocaleString()}</dd></div>
                <div><dt className="text-gray-500">Delivered</dt><dd className="font-medium text-gray-900">{i.delivered.toLocaleString()}</dd></div>
              </dl>
              <p className="mt-3 text-xs text-gray-400">Low-stock threshold: {i.lowStockThreshold}</p>
            </div>
          )
        })}
      </div>
      <div className="mt-4"><StockLegend /></div>
    </>
  )
}
