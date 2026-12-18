interface Props { tabs: { key: string; label: string }[]; active: string; onChange: (k: string) => void }

export default function Tabs({ tabs, active, onChange }: Props) {
  return (
    <div className="mb-5 flex gap-1 border-b border-gray-200">
      {tabs.map((t) => (
        <button key={t.key} onClick={() => onChange(t.key)}
          className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium transition-colors ${active === t.key ? 'border-gray-900 text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>
          {t.label}
        </button>
      ))}
    </div>
  )
}
