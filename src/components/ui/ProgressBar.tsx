export interface Segment { value: number; className: string; label?: string }
interface Props { segments: Segment[]; total: number; height?: string }

export default function ProgressBar({ segments, total, height = 'h-2' }: Props) {
  return (
    <div className={`flex w-full overflow-hidden rounded-full bg-gray-100 ${height}`} role="progressbar">
      {segments.map((s, i) => (
        <div key={i} title={s.label} className={`${s.className} transition-all duration-150`} style={{ width: `${total > 0 ? Math.min(100, (s.value / total) * 100) : 0}%` }} />
      ))}
    </div>
  )
}
