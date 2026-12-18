
import { Sparkles, Boxes, AlertTriangle } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { isPending } from '../context/selectors'
import PageHeader from '../components/ui/PageHeader'
import StatCard from '../components/ui/StatCard'
import EmptyState from '../components/ui/EmptyState'
import RecommendationCard from './Allocation/RecommendationCard'
import HowAIDecides from './Allocation/HowAIDecides'

export default function Allocation() {
  const { state, generateRecommendations } = useApp()

  const pendingRecs = state.recommendations.filter(
    (r) => r.status === 'Pending'
  ).length

  const available = state.inventory.reduce(
    (n, i) => n + i.available,
    0
  )

  const shortages = new Set(
    state.requests
      .filter(
        (r) =>
          isPending(r.status) &&
          (r.priority === 'Critical' || r.priority === 'High')
      )
      .map((r) => r.shelterId)
  ).size

  const recs = [...state.recommendations].sort(
    (a, b) =>
      Number(b.status === 'Pending') -
      Number(a.status === 'Pending')
  )

  return (
    <>
      <PageHeader
        title="AI Resource Allocation"
        description="Intelligent recommendations to distribute available relief supplies where they are needed most."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Pending Recommendations"
          value={pendingRecs}
          icon={Sparkles}
          tone="amber"
        />

        <StatCard
          label="Resources Available"
          value={available}
          icon={Boxes}
          hint="items in stock"
        />

        <StatCard
          label="Urgent Shelter Shortages"
          value={shortages}
          icon={AlertTriangle}
          tone="red"
          hint="shelters with high-priority requests"
        />
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Allocation Recommendations
          </h2>
          <p className="text-sm text-slate-500">
            Generate suggestions based on current requests and stock.
          </p>
        </div>

        <button
          onClick={generateRecommendations}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
        >
          <Sparkles size={17} />
          Generate Recommendations
        </button>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4">
          {recs.length === 0 ? (
            <EmptyState title="No recommendations yet" />
          ) : (
            recs.map((r) => (
              <RecommendationCard key={r.id} rec={r} />
            ))
          )}
        </div>

        <HowAIDecides />
      </div>
    </>
  )
}
