import { Inbox } from 'lucide-react'

export default function EmptyState({ title = 'Nothing here yet', description }: { title?: string; description?: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
      <span className="mb-3 rounded-lg bg-gray-100 p-2.5 text-gray-400"><Inbox className="h-5 w-5" /></span>
      <p className="text-sm font-medium text-gray-800">{title}</p>
      {description && <p className="mt-1 text-sm text-gray-500">{description}</p>}
    </div>
  )
}
