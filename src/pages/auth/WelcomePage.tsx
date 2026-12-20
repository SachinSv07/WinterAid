import { Info, LayoutDashboard, Snowflake, Users, ArrowRight } from 'lucide-react'

interface Props { onCoordinator: () => void }

const card =
  'group flex w-full items-start gap-4 rounded-lg border border-gray-200 bg-white p-5 text-left transition-colors duration-150 hover:border-gray-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-900'

export default function WelcomePage({ onCoordinator }: Props) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] px-4 py-10 text-gray-900">
      <main className="w-full max-w-lg">
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="mb-4 rounded-lg bg-gray-900 p-3 text-white"><Snowflake className="h-6 w-6" /></span>
          <h1 className="text-2xl font-semibold">Welcome to WinterAid</h1>
          <p className="mt-2 text-sm text-gray-500">Winter relief coordination. Choose how you would like to continue.</p>
        </div>

        <div className="space-y-3">
          <button type="button" onClick={onCoordinator} className={card}>
            <span className="rounded-lg bg-gray-100 p-2.5 text-gray-700"><LayoutDashboard className="h-5 w-5" /></span>
            <span className="flex-1">
              <span className="block font-semibold">Coordinator</span>
              <span className="mt-0.5 block text-sm text-gray-500">Manage shelters, requests, inventory, allocations and deliveries.</span>
            </span>
            <ArrowRight className="mt-1 h-4 w-4 text-gray-400 transition-transform duration-150 group-hover:translate-x-0.5" />
          </button>

          <a href="/volunteer" className={card}>
            <span className="rounded-lg bg-gray-100 p-2.5 text-gray-700"><Users className="h-5 w-5" /></span>
            <span className="flex-1">
              <span className="block font-semibold">Volunteer</span>
              <span className="mt-0.5 block text-sm text-gray-500">See your assigned deliveries and update their progress.</span>
            </span>
            <ArrowRight className="mt-1 h-4 w-4 text-gray-400 transition-transform duration-150 group-hover:translate-x-0.5" />
          </a>
        </div>

        <p className="mt-6 flex items-start justify-center gap-1.5 text-center text-xs text-gray-500">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Demo sign-in only. This is not production authentication.
        </p>
      </main>
    </div>
  )
}
