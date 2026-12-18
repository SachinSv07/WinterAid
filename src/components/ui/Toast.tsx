import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react'

type Kind = 'success' | 'error' | 'info'
interface ToastItem { id: number; message: string; kind: Kind }
type Push = (message: string, kind?: Kind) => void

const ToastCtx = createContext<Push>(() => {})
export const useToast = () => useContext(ToastCtx)

const icons = { success: CheckCircle2, error: AlertCircle, info: Info }
const tone = { success: 'text-green-600', error: 'text-red-600', info: 'text-gray-500' }

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const dismiss = (id: number) => setItems((t) => t.filter((x) => x.id !== id))
  const push = useCallback<Push>((message, kind = 'success') => {
    const id = Date.now() + Math.random()
    setItems((t) => [...t, { id, message, kind }])
    setTimeout(() => setItems((t) => t.filter((x) => x.id !== id)), 4000)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-[70] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2">
        {items.map((t) => {
          const Icon = icons[t.kind]
          return (
            <div key={t.id} className="flex items-start gap-3 rounded-lg border border-gray-200 bg-white p-3 shadow-lg">
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${tone[t.kind]}`} />
              <p className="flex-1 text-sm text-gray-800">{t.message}</p>
              <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="text-gray-400 transition-colors hover:text-gray-700">
                <X className="h-4 w-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastCtx.Provider>
  )
}
