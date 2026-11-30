import { useState } from 'react'
import { Check, CheckCircle2, Database, RotateCcw, ShieldCheck, X } from 'lucide-react'
import {
  DataTable,
  ErrorState,
  Modal,
  PageHeader,
  StatusBadge,
  dangerButtonClass,
  secondaryButtonClass,
} from '@/components/ui'
import type { DataTableColumn } from '@/components/ui'
import { useArena } from '@/hooks/useArena'
import type { UserRole } from '@/types/domain'

type PermissionRow = {
  role: UserRole
  console: boolean
  events: boolean
  operations: boolean
  audit: boolean
}

const permissionRows: PermissionRow[] = [
  { role: 'super_admin', console: true, events: true, operations: true, audit: true },
  { role: 'tournament_admin', console: true, events: true, operations: true, audit: true },
  { role: 'match_official', console: true, events: false, operations: true, audit: false },
  { role: 'team_manager', console: true, events: false, operations: false, audit: false },
  { role: 'player', console: true, events: false, operations: false, audit: false },
  { role: 'public', console: false, events: false, operations: false, audit: false },
]

const environmentNotes = [
  'Local demo mode stores the snapshot in browser localStorage under arena-league.snapshot.v1.',
  'For Supabase, copy .env.example to .env.local and set VITE_SUPABASE_URL plus VITE_SUPABASE_ANON_KEY.',
  'Apply the SQL schema and row level security policies in supabase/ before signing in with a real account.',
  'Never commit service-role keys or private credentials to the repository.',
]

export function AdminSettingsPage() {
  const { adapter, refresh } = useArena()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const permissionColumns: DataTableColumn<PermissionRow>[] = [
    {
      key: 'role',
      header: 'Role',
      render: (row) => <span className="font-mono text-xs text-arena-cyan">{row.role}</span>,
    },
    {
      key: 'console',
      header: 'Console access',
      render: (row) =>
        row.console ? (
          <Check size={16} className="text-arena-lime" />
        ) : (
          <X size={16} className="text-arena-rose" />
        ),
    },
    {
      key: 'events',
      header: 'Manage events',
      render: (row) =>
        row.events ? (
          <Check size={16} className="text-arena-lime" />
        ) : (
          <X size={16} className="text-arena-rose" />
        ),
    },
    {
      key: 'operations',
      header: 'Fixtures & results',
      render: (row) =>
        row.operations ? (
          <Check size={16} className="text-arena-lime" />
        ) : (
          <X size={16} className="text-arena-rose" />
        ),
    },
    {
      key: 'audit',
      header: 'Reports & audit',
      render: (row) =>
        row.audit ? (
          <Check size={16} className="text-arena-lime" />
        ) : (
          <X size={16} className="text-arena-rose" />
        ),
    },
  ]

  async function handleReset() {
    if (adapter.mode !== 'local') {
      setError('Demo data reset is only available in local mode.')
      return
    }
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      window.localStorage.removeItem('arena-league.snapshot.v1')
      await refresh()
      setSuccess('Local demo snapshot key cleared and arena data refreshed.')
      setConfirmOpen(false)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to reset local demo data.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="System"
        title="Settings"
        description="Inspect the active data mode, role permissions, environment requirements, and local demo controls."
      />

      {error ? <ErrorState message={error} /> : null}
      {success ? (
        <div className="flex items-center gap-2 rounded-xl border border-arena-lime/30 bg-arena-lime/10 p-4 text-sm text-arena-lime">
          <CheckCircle2 size={16} /> {success}
        </div>
      ) : null}

      <section className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-arena-line bg-arena-panel p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-white">
            <Database size={18} className="text-arena-cyan" /> Data mode
          </h2>
          <div className="mt-4 flex items-center gap-3">
            <StatusBadge status={adapter.mode === 'local' ? 'local demo' : 'supabase connected'} />
            <span className="text-sm text-arena-muted">
              {adapter.mode === 'local'
                ? 'Mutations persist to this browser only.'
                : 'Mutations persist to the configured Supabase project.'}
            </span>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-arena-muted">
            Switching modes requires a deployment environment change. The console never exposes
            service credentials to the browser.
          </p>
        </div>

        <div className="rounded-2xl border border-arena-line bg-arena-panel p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-white">
            <ShieldCheck size={18} className="text-arena-violet" /> Benchmark honesty
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-arena-muted">
            Published benchmark numbers are reproducible local measurements from the repository
            scripts, not guaranteed production latency or independent audit results. Run the
            benchmark commands yourself before citing any figure.
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">Role permission matrix</h2>
          <p className="mt-1 text-xs text-arena-muted">
            Super admin always bypasses role filters. Page routes enforce the same roles server-side
            through the data adapter.
          </p>
        </div>
        <DataTable
          rows={permissionRows}
          columns={permissionColumns}
          emptyMessage="No roles configured."
        />
      </section>

      <section className="rounded-2xl border border-arena-line bg-arena-panel p-6">
        <h2 className="font-display text-lg font-semibold text-white">Environment setup notes</h2>
        <ul className="mt-4 space-y-3 text-sm text-arena-muted">
          {environmentNotes.map((note) => (
            <li key={note} className="flex gap-3">
              <Check size={16} className="mt-0.5 shrink-0 text-arena-cyan" />
              <span>{note}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-4 rounded-2xl border border-arena-rose/30 bg-arena-rose/10 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">Reset local demo data</h2>
          <p className="mt-1 text-sm text-arena-rose/90">
            Clears arena-league.snapshot.v1 from localStorage, then refreshes the arena snapshot.
          </p>
        </div>
        <button
          type="button"
          disabled={adapter.mode !== 'local' || busy}
          onClick={() => {
            setError('')
            setSuccess('')
            setConfirmOpen(true)
          }}
          className={dangerButtonClass}
        >
          <RotateCcw size={16} /> Reset demo data
        </button>
      </section>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm demo data reset"
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmOpen(false)}
              className={secondaryButtonClass}
              disabled={busy}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                void handleReset()
              }}
              className={dangerButtonClass}
              disabled={busy}
            >
              <RotateCcw size={16} /> {busy ? 'Resetting…' : 'Clear and refresh'}
            </button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-arena-muted">
          This removes the local snapshot key from browser storage and calls refresh. Any local
          changes you made in this browser will be discarded.
        </p>
      </Modal>
    </div>
  )
}
