import type { ButtonHTMLAttributes } from 'react'

const variants = {
  primary: 'bg-gray-900 text-white hover:bg-gray-800 border-gray-900',
  secondary: 'bg-white text-gray-800 hover:bg-gray-50 border-gray-200',
  danger: 'bg-white text-red-600 hover:bg-red-50 border-red-200',
  success: 'bg-green-600 text-white hover:bg-green-700 border-green-600',
}
interface Props extends ButtonHTMLAttributes<HTMLButtonElement> { variant?: keyof typeof variants; small?: boolean }

export default function Button({ variant = 'secondary', small, className = '', ...rest }: Props) {
  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${small ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-2 text-sm'} ${variants[variant]} ${className}`}
    />
  )
}
