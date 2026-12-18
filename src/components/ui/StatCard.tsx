import type { LucideIcon } from 'lucide-react'
import { TrendingUp, TrendingDown, Minus } from 'lucide-react'

const iconTone = { default: 'bg-gray-100 text-gray-600', amber: 'bg-amber-50 text-amber-600', green: 'bg-green-50 text-green-600', red: 'bg-red-50 text-red-600' }
interface Props {
  label: string
  value: string | number
  icon: LucideIcon
  hint?: string
  trend?: { dir: 'up' | 'down' | 'flat'; label: string; good?: boolean }
  tone?: keyof typeof iconTone
}

export default function StatCard({ label, value, icon: Icon, hint, trend, tone = 'default' }: Props) {
  const TrendIcon = trend?.dir === 'up' ? TrendingUp : trend?.dir === 'down' ? TrendingDown : Minus
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">{label}</p>
        <span className={`rounded-lg p-2 ${iconTone[tone]}`}><Icon className="h-4 w-4" /></span>
      </div>
      <p className="mt-2 text-2xl font-semibold text-gray-900">{typeof value === 'number' ? value.toLocaleString() : value}</p>
      <div className="mt-1 flex items-center gap-2 text-xs text-gray-500">
        {trend && (
          <span className={`inline-flex items-center gap-1 font-medium ${trend.good === false ? 'text-red-600' : trend.good ? 'text-green-600' : 'text-gray-500'}`}>
            <TrendIcon className="h-3 w-3" />{trend.label}
          </span>
        )}
        {hint && <span>{hint}</span>}
      </div>
    </div>
  )
}
