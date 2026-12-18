import type { ReactNode } from 'react'
import EmptyState from './EmptyState'

export interface Column<T> { key: string; header: string; render: (row: T) => ReactNode; className?: string }
interface Props<T> {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string
  onRowClick?: (row: T) => void
  emptyTitle?: string
  emptyDescription?: string
}

export default function DataTable<T>({ columns, rows, rowKey, onRowClick, emptyTitle = 'No results', emptyDescription = 'Try adjusting your search or filters.' }: Props<T>) {
  return (
    <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
            <tr>{columns.map((c) => <th key={c.key} className={`px-4 py-3 font-medium ${c.className ?? ''}`}>{c.header}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((row) => (
              <tr key={rowKey(row)} onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`transition-colors ${onRowClick ? 'cursor-pointer hover:bg-gray-50' : ''}`}>
                {columns.map((c) => <td key={c.key} className={`px-4 py-3 text-gray-800 ${c.className ?? ''}`}>{c.render(row)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === 0 && <EmptyState title={emptyTitle} description={emptyDescription} />}
    </div>
  )
}
