import { useState, type FormEvent } from 'react'
import { ArrowLeft, Info, Snowflake } from 'lucide-react'
import { COORDINATOR_PASSWORD, COORDINATOR_USERNAME, checkCoordinatorCredentials } from './coordinatorSession'

interface Props { onSuccess: (username: string) => void; onBack: () => void }

const input =
  'w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none transition-colors duration-150 focus:border-gray-400'

export default function CoordinatorLogin({ onSuccess, onBack }: Props) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password) return setError('Enter your username and password.')
    if (!checkCoordinatorCredentials(username, password)) return setError('Incorrect username or password.')
    onSuccess(COORDINATOR_USERNAME)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] px-4 py-10 text-gray-900">
      <main className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <span className="rounded-lg bg-gray-900 p-2 text-white"><Snowflake className="h-5 w-5" /></span>
          <div className="leading-tight"><p className="text-sm font-semibold">WinterAid</p><p className="text-xs text-gray-500">Relief Operations</p></div>
        </div>

        <form onSubmit={submit} noValidate className="space-y-4 rounded-lg border border-gray-200 bg-white p-6">
          <div>
            <h1 className="text-xl font-semibold">Coordinator sign in</h1>
            <p className="mt-1 text-sm text-gray-500">Enter your credentials to open the dashboard.</p>
          </div>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-gray-700">Username</span>
            <input className={input} value={username} autoFocus autoComplete="username" onChange={(e) => { setUsername(e.target.value); setError('') }} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-gray-700">Password</span>
            <input className={input} type="password" value={password} autoComplete="current-password" onChange={(e) => { setPassword(e.target.value); setError('') }} />
          </label>
          {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
          <button type="submit" className="w-full rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-gray-800">Sign In</button>
          <button type="button" onClick={onBack} className="flex w-full items-center justify-center gap-1.5 text-sm text-gray-500 transition-colors duration-150 hover:text-gray-900">
            <ArrowLeft className="h-4 w-4" />Back
          </button>
        </form>

        <div className="mt-5 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>Hackathon demo credentials: <strong>{COORDINATOR_USERNAME}</strong> / <strong>{COORDINATOR_PASSWORD}</strong>. Not production authentication.</p>
        </div>
      </main>
    </div>
  )
}
