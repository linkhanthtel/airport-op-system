import { useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { ThemeSwitch } from '../theme/ThemeProvider'

export default function LoginPage() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await login(email, password)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-gradient-to-br from-nav to-[#0c3654] p-4">
      <form onSubmit={submit} className="card animate-page-in w-full max-w-sm space-y-4 p-6 sm:p-8">
        <div className="text-center">
          <h1 className="text-xl font-semibold">Airport Ops</h1>
          <p className="text-sm text-slate-500">Sign in to the operations console</p>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="username" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete="current-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        {error && <p className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <ThemeSwitch className="w-full max-w-56" />
    </div>
  )
}
