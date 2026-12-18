interface Props { value: string; onChange: (v: string) => void; options: string[]; allLabel: string; className?: string }

export default function FilterSelect({ value, onChange, options, allLabel, className = '' }: Props) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={allLabel}
      className={`rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 outline-none transition-colors focus:border-gray-400 ${className}`}>
      <option value="">{allLabel}</option>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  )
}
