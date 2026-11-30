import { useState } from 'react'
import { CheckCircle2, Filter } from 'lucide-react'
import {
  DataTable,
  ErrorState,
  PageHeader,
  StatusBadge,
  buttonClass,
  dangerButtonClass,
  inputClass,
  secondaryButtonClass,
} from '@/components/ui'
import type { DataTableColumn } from '@/components/ui'
import { useArena, useEntityLookups } from '@/hooks/useArena'
import { formatDate, formatRelative } from '@/lib/utils'
import type { Registration, RegistrationStatus } from '@/types/domain'

const statusFilters: ('all' | RegistrationStatus)[] = [
  'all',
  'pending',
  'approved',
  'rejected',
  'cancelled',
]

export function AdminRegistrationsPage() {
  const { snapshot, adapter, refresh } = useArena()
  const lookups = useEntityLookups()
  const [tournamentFilter, setTournamentFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | RegistrationStatus>('all')
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const rows = snapshot.registrations
    .filter(
      (registration) =>
        (tournamentFilter === 'all' || registration.tournamentId === tournamentFilter) &&
        (statusFilter === 'all' || registration.status === statusFilter),
    )
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())

  function entrantName(registration: Registration): string {
    return (
      lookups.team(registration.teamId)?.name ??
      lookups.player(registration.playerId)?.displayName ??
      'Unknown entrant'
    )
  }

  async function decide(registration: Registration, status: RegistrationStatus) {
    setBusyId(registration.id)
    setError('')
    setSuccess('')
    try {
      await adapter.updateRegistration(registration.id, status)
      await refresh()
      setSuccess(`${entrantName(registration)} was ${status}.`)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to update this registration.')
    } finally {
      setBusyId('')
    }
  }

  const columns: DataTableColumn<Registration>[] = [
    {
      key: 'tournament',
      header: 'Tournament',
      render: (registration) => (
        <span className="text-white">
          {lookups.tournament(registration.tournamentId)?.name ?? 'Unknown tournament'}
        </span>
      ),
    },
    {
      key: 'entrant',
      header: 'Team / player',
      render: (registration) => (
        <div>
          <p className="font-semibold text-white">{entrantName(registration)}</p>
          <p className="text-xs text-arena-muted">
            {registration.teamId ? 'Team entry' : 'Individual entry'}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (registration) => <StatusBadge status={registration.status} />,
    },
    {
      key: 'submitted',
      header: 'Submitted',
      render: (registration) => (
        <div>
          <p className="text-xs text-slate-200">{formatDate(registration.submittedAt)}</p>
          <p className="text-xs text-arena-muted">{formatRelative(registration.submittedAt)}</p>
        </div>
      ),
    },
    {
      key: 'decided',
      header: 'Decided by',
      render: (registration) => (
        <div>
          <p className="text-xs text-slate-200">
            {lookups.user(registration.decidedBy)?.displayName ?? registration.decidedBy ?? '—'}
          </p>
          {registration.decidedAt ? (
            <p className="text-xs text-arena-muted">{formatDate(registration.decidedAt)}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'notes',
      header: 'Notes',
      render: (registration) => (
        <span className="text-xs text-arena-muted">{registration.notes ?? '—'}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Decision',
      render: (registration) => (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busyId === registration.id || registration.status === 'approved'}
            onClick={() => {
              void decide(registration, 'approved')
            }}
            className={`${buttonClass} px-3 py-1.5 text-xs`}
          >
            Approve
          </button>
          <button
            type="button"
            disabled={busyId === registration.id || registration.status === 'rejected'}
            onClick={() => {
              void decide(registration, 'rejected')
            }}
            className={`${dangerButtonClass} px-3 py-1.5 text-xs`}
          >
            Reject
          </button>
          <button
            type="button"
            disabled={busyId === registration.id || registration.status === 'cancelled'}
            onClick={() => {
              void decide(registration, 'cancelled')
            }}
            className={`${secondaryButtonClass} px-3 py-1.5 text-xs`}
          >
            Cancel
          </button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Entries"
        title="Registrations"
        description="Review submissions, record decisions, and keep the approved field ready for fixture generation."
      />

      {error ? <ErrorState message={error} /> : null}
      {success ? (
        <div className="flex items-center gap-2 rounded-xl border border-arena-lime/30 bg-arena-lime/10 p-4 text-sm text-arena-lime">
          <CheckCircle2 size={16} /> {success}
        </div>
      ) : null}

      <section className="flex flex-col gap-4 rounded-2xl border border-arena-line bg-arena-panel p-5 sm:flex-row sm:items-end">
        <div className="flex items-center gap-2 text-sm text-arena-muted">
          <Filter size={16} className="text-arena-cyan" /> Filters
        </div>
        <label className="w-full sm:w-72">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-arena-muted">
            Tournament
          </span>
          <select
            value={tournamentFilter}
            onChange={(event) => setTournamentFilter(event.target.value)}
            className={inputClass}
          >
            <option value="all">All tournaments</option>
            {snapshot.tournaments.map((tournament) => (
              <option key={tournament.id} value={tournament.id}>
                {tournament.name}
              </option>
            ))}
          </select>
        </label>
        <label className="w-full sm:w-48">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-arena-muted">
            Status
          </span>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as 'all' | RegistrationStatus)}
            className={inputClass}
          >
            {statusFilters.map((status) => (
              <option key={status} value={status}>
                {status === 'all' ? 'All statuses' : status}
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-arena-muted sm:ml-auto">
          {rows.length} {rows.length === 1 ? 'entry' : 'entries'} shown
        </p>
      </section>

      <DataTable
        rows={rows}
        columns={columns}
        emptyMessage="No registrations match these filters."
      />
    </div>
  )
}
