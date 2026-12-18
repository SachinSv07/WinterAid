const tones = {
  red: 'bg-red-50 text-red-700 border-red-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  green: 'bg-green-50 text-green-700 border-green-200',
  blue: 'bg-sky-50 text-sky-700 border-sky-200',
  grey: 'bg-gray-100 text-gray-600 border-gray-200',
} as const
type Tone = keyof typeof tones

// Single source of truth for every status / priority / stock colour in the app.
export const statusTone: Record<string, Tone> = {
  // priority
  Critical: 'red', High: 'amber', Medium: 'blue', Low: 'grey',
  // shelter
  Active: 'green', 'At Capacity': 'amber', Closed: 'grey',
  // request
  Pending: 'amber', 'Under Review': 'blue', Approved: 'blue', 'Partially Fulfilled': 'amber', Fulfilled: 'green', Rejected: 'red',
  // verification / recommendation
  Verified: 'green', Modified: 'blue',
  // volunteers
  Available: 'green', Assigned: 'blue', Unavailable: 'grey',
  // deliveries
  'Awaiting Assignment': 'amber', 'In Progress': 'blue', Completed: 'green', Delayed: 'red',
}
// Stock "Low" shares the word with priority "Low"; stock badges pass kind="stock".
const stockTone: Record<string, Tone> = { Critical: 'red', Low: 'amber', Healthy: 'green' }

interface Props { status: string; kind?: 'stock'; className?: string }

export default function StatusBadge({ status, kind, className = '' }: Props) {
  const tone = (kind === 'stock' ? stockTone[status] : statusTone[status]) ?? 'grey'
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${tones[tone]} ${className}`}>
      {status}
    </span>
  )
}
