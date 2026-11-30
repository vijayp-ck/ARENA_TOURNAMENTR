import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, LoaderCircle, LockKeyhole, LogIn, Mail, ShieldCheck } from 'lucide-react'
import {
  ErrorState,
  FormField,
  buttonClass,
  inputClass,
  secondaryButtonClass,
} from '@/components/ui'
import { useArena } from '@/hooks/useArena'
import { cn, titleCase } from '@/lib/utils'

const demoPassword = 'ArenaDemo!2026'
const demoAccounts = [
  { email: 'public@example.com', role: 'public' },
  { email: 'player@example.com', role: 'player' },
  { email: 'team@example.com', role: 'team_manager' },
  { email: 'official@example.com', role: 'match_official' },
  { email: 'admin@example.com', role: 'tournament_admin' },
  { email: 'super@example.com', role: 'super_admin' },
] as const

export function LoginPage() {
  const { signIn } = useArena()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const signedIn = await signIn(email, password)
      navigate(signedIn.role === 'public' ? '/' : '/admin', { replace: true })
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Unable to sign in with those credentials.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-arena-ink px-4 py-12 text-slate-100">
      <div className="w-full max-w-md rounded-2xl border border-arena-line bg-arena-panel p-6 shadow-glow sm:p-8">
        <div className="flex items-center justify-between gap-4">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-arena-cyan to-arena-violet text-arena-ink">
            <ShieldCheck size={22} />
          </span>
          <Link to="/" className="text-xs text-arena-muted hover:text-white">
            Back to arena
          </Link>
        </div>

        <h1 className="mt-6 font-display text-2xl font-bold text-white">Sign in to ARENA LEAGUE</h1>
        <p className="mt-2 text-sm text-arena-muted">
          Use a demo account to explore the role-based operations console.
        </p>

        {error ? (
          <div className="mt-5">
            <ErrorState message={error} />
          </div>
        ) : null}

        <form
          className="mt-6 space-y-4"
          onSubmit={(event) => {
            void handleSubmit(event)
          }}
        >
          <FormField label="Email">
            <div className="relative">
              <Mail
                size={16}
                className="pointer-events-none absolute left-3 top-3 text-arena-muted"
              />
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                className={cn(inputClass, 'pl-10')}
                required
              />
            </div>
          </FormField>
          <FormField label="Password">
            <div className="relative">
              <LockKeyhole
                size={16}
                className="pointer-events-none absolute left-3 top-3 text-arena-muted"
              />
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Demo password"
                autoComplete="current-password"
                className={cn(inputClass, 'pl-10')}
                required
              />
            </div>
          </FormField>
          <button type="submit" disabled={submitting} className={cn(buttonClass, 'w-full')}>
            {submitting ? <LoaderCircle size={16} className="animate-spin" /> : <LogIn size={16} />}
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div className="mt-7 border-t border-arena-line pt-5">
          <p className="font-mono text-xs uppercase tracking-widest text-arena-cyan">
            Demo accounts
          </p>
          <p className="mt-1 text-xs text-arena-muted">Password: {demoPassword}</p>
          <div className="mt-3 space-y-2">
            {demoAccounts.map((account) => (
              <button
                key={account.email}
                type="button"
                onClick={() => {
                  setEmail(account.email)
                  setPassword(demoPassword)
                  setError('')
                }}
                className="flex w-full items-center justify-between gap-3 rounded-lg border border-arena-line bg-arena-elevated px-3 py-2 text-left transition hover:border-arena-cyan hover:text-white"
              >
                <span>
                  <span className="block text-xs font-semibold text-white">
                    {titleCase(account.role)}
                  </span>
                  <span className="block font-mono text-[11px] text-arena-muted">
                    {account.email}
                  </span>
                </span>
                <ArrowRight size={14} className="text-arena-muted" />
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6">
          <Link to="/" className={cn(secondaryButtonClass, 'w-full')}>
            Continue as guest
          </Link>
        </div>
      </div>
    </div>
  )
}
