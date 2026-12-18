import type { ComponentProps } from 'react'

type Option = string | { value: string; label: string }
interface Props extends Omit<ComponentProps<'input'>, 'onChange' | 'value'> {
  label: string
  error?: string
  as?: 'input' | 'select' | 'textarea'
  options?: Option[]
  value: string | number
  onChange: (v: string) => void
}

export default function FormField({ label, error, as = 'input', options = [], value, onChange, className = '', ...rest }: Props) {
  const cls = `w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none transition-colors focus:border-gray-400 ${error ? 'border-red-300' : 'border-gray-200'} ${className}`
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-gray-700">{label}</span>
      {as === 'select' ? (
        <select value={value} onChange={(e) => onChange(e.target.value)} className={cls}>
          {options.map((o) => {
            const v = typeof o === 'string' ? o : o.value
            return <option key={v} value={v}>{typeof o === 'string' ? o : o.label}</option>
          })}
        </select>
      ) : as === 'textarea' ? (
        <textarea rows={3} value={value} onChange={(e) => onChange(e.target.value)} className={cls} placeholder={rest.placeholder} />
      ) : (
        <input {...rest} value={value} onChange={(e) => onChange(e.target.value)} className={cls} />
      )}
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  )
}
