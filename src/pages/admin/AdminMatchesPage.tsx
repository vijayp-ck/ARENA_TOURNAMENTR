import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { CalendarClock, CheckCircle2, Pencil } from 'lucide-react'
import {
  DataTable,
  ErrorState,
  FormField,
  Modal,
  PageHeader,
  StatusBadge,
  buttonClass,
  inputClass,
  secondaryButtonClass,
} from '@/components/ui'
import type { DataTableColumn } from '@/components/ui'
import { useArena, useEntityLookups } from '@/hooks/useArena'
import { formatDate, titleCase } from '@/lib/utils'
import type { Match, MatchStatus } from '@/types/domain'

type ScheduleForm = {
  scheduledAt: string
  status: MatchStatus
  officialId: string
  streamUrl: string
}

const statuses: MatchStatus[] = ['scheduled', 'live', 'completed', 'cancelled', 'walkover']

function toDateTimeInput(value: string): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function toIso(value: string): string {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString()
}

export function AdminMatchesPage() {
  const { snapshot, user, adapter, refresh } = useArena()
  const lookups = useEntityLookups()
  const [tournamentFilter, setTournamentFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | MatchStatus>('all')
  const [editing, setEditing] = useState<Match | null>(null)
  const [form, setForm] = useState<ScheduleForm>({
    scheduledAt: '',
    status: 'scheduled',
    officialId: '',
    streamUrl: '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const officials = snapshot.users.filter((item) =>
    ['super_admin', 'tournament_admin', 'match_official'].includes(item.role),
  )

  const rows = snapshot.matches
    .filter(
      (match) =>
        (tournamentFilter === 'all' || match.tournamentId === tournamentFilter) &&
        (statusFilter === 'all' || match.status === statusFilter),
    )
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())

  function entityName(entityId: string | null | undefined): string {
    if (!entityId) return 'TBD'
    return lookups.team(entityId)?.name ?? lookups.player(entityId)?.displayName ?? entityId
  }

  function openSchedule(match: Match) {
    setEditing(match)
    setForm({
      scheduledAt: toDateTimeInput(match.scheduledAt),
      status: match.status,
      officialId: match.officialId ?? '',
      streamUrl: match.streamUrl ?? '',
    })
    setError('')
    setSuccess('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editing) return
    const scheduledAt = form.scheduledAt ? toIso(form.scheduledAt) : ''
    if (!scheduledAt) {
      setError('Enter a valid scheduled date and time.')
      return
    }

    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await adapter.updateMatch(editing.id, {
        scheduledAt,
        status: form.status,
        officialId: form.officialId || undefined,
        streamUrl: form.streamUrl.trim() || undefined,
      })
      await refresh()
      setSuccess('Match schedule updated successfully.')
      setEditing(null)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to update this match.')
    } finally {
      setBusy(false)
    }
  }

  const columns: DataTableColumn<Match>[] = [
    {
      key: 'tournament',
      header: 'Tournament',
      render: (match) => (
        <span className="text-white">
          {lookups.tournament(match.tournamentId)?.name ?? 'Unknown tournament'}
        </span>
      ),
    },
    {
      key: 'stage',
      header: 'Stage',
      render: (match) => (
        <div>
          <p className="text-slate-200">{titleCase(match.stage)}</p>
          <p className="text-xs text-arena-muted">{match.roundLabel}</p>
        </div>
      ),
    },
    {
      key: 'matchup',
      header: 'Matchup',
      render: (match) => (
        <span className="text-slate-200">
          {entityName(match.teamAId)} <span className="text-arena-muted">vs</span>{' '}
          {entityName(match.teamBId)}
        </span>
      ),
    },
    {
      key: 'scheduled',
      header: 'Scheduled',
      render: (match) => (
        <span className="text-xs text-arena-muted">
          {formatDate(match.scheduledAt, 'MMM d, yyyy HH:mm')}
        </span>
      ),
    },
    {
      key: 'official',
      header: 'Official',
      render: (match) => (
        <span className="text-slate-200">
          {lookups.user(match.officialId)?.displayName ?? 'Unassigned'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (match) => <StatusBadge status={match.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (match) => (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openSchedule(match)}
            className={`${secondaryButtonClass} px-3 py-1.5 text-xs`}
          >
            <Pencil size={14} /> Schedule
          </button>
          <Link
            to={`/matches/${match.id}`}
            className={`${secondaryButtonClass} px-3 py-1.5 text-xs`}
          >
            View match
          </Link>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Live operations"
        title="Matches"
        description="Filter the fixture list, assign officials, update schedules, and open public match pages."
      />

      {error ? <ErrorState message={error} /> : null}
      {success ? (
        <div className="flex items-center gap-2 rounded-xl border border-arena-lime/30 bg-arena-lime/10 p-4 text-sm text-arena-lime">
          <CheckCircle2 size={16} /> {success}
        </div>
      ) : null}
      {user?.role === 'match_official' ? (
        <div className="rounded-xl border border-arena-cyan/30 bg-arena-cyan/10 p-4 text-xs text-arena-cyan">
          You can edit match schedules and assignments, but result verification remains restricted
          to administrators.
        </div>
      ) : null}

      <section className="flex flex-col gap-4 rounded-2xl border border-arena-line bg-arena-panel p-5 sm:flex-row sm:items-end">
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
            onChange={(event) => setStatusFilter(event.target.value as 'all' | MatchStatus)}
            className={inputClass}
          >
            <option value="all">All statuses</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {titleCase(status)}
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-arena-muted sm:ml-auto">{rows.length} matches shown</p>
      </section>

      <DataTable rows={rows} columns={columns} emptyMessage="No matches match these filters." />

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title="Update match schedule"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className={secondaryButtonClass}
              disabled={busy}
            >
              Cancel
            </button>
            <button type="submit" form="schedule-form" disabled={busy} className={buttonClass}>
              {busy ? 'Saving…' : 'Save schedule'}
            </button>
          </>
        }
      >
        <form
          id="schedule-form"
          onSubmit={(event) => {
            void handleSubmit(event)
          }}
          className="grid gap-5 sm:grid-cols-2"
        >
          <div className="sm:col-span-2">
            <p className="text-sm text-white">
              {entityName(editing?.teamAId)} vs {entityName(editing?.teamBId)}
            </p>
            <p className="mt-1 text-xs text-arena-muted">
              {editing ? titleCase(editing.stage) : ''} · {editing?.roundLabel ?? ''}
            </p>
          </div>
          <FormField label="Scheduled at">
            <input
              type="datetime-local"
              value={form.scheduledAt}
              onChange={(event) =>
                setForm((current) => ({ ...current, scheduledAt: event.target.value }))
              }
              className={inputClass}
              required
            />
          </FormField>
          <FormField label="Status">
            <select
              value={form.status}
              onChange={(event) =>
                setForm((current) => ({ ...current, status: event.target.value as MatchStatus }))
              }
              className={inputClass}
            >
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {titleCase(status)}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Official">
            <select
              value={form.officialId}
              onChange={(event) =>
                setForm((current) => ({ ...current, officialId: event.target.value }))
              }
              className={inputClass}
            >
              <option value="">Unassigned</option>
              {officials.map((official) => (
                <option key={official.id} value={official.id}>
                  {official.displayName} ({official.role.replaceAll('_', ' ')})
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Stream URL">
            <input
              value={form.streamUrl}
              onChange={(event) =>
                setForm((current) => ({ ...current, streamUrl: event.target.value }))
              }
              className={inputClass}
              placeholder="https://…"
            />
          </FormField>
          <div className="flex items-center gap-2 text-xs text-arena-muted sm:col-span-2">
            <CalendarClock size={14} /> Times are stored in ISO format and displayed in local time.
          </div>
        </form>
      </Modal>
    </div>
  )
}
