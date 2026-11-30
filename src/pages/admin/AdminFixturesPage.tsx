import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, CheckCircle2, Sparkles } from 'lucide-react'
import {
  DataTable,
  EmptyState,
  ErrorState,
  PageHeader,
  StatusBadge,
  buttonClass,
  secondaryButtonClass,
} from '@/components/ui'
import type { DataTableColumn } from '@/components/ui'
import { Link } from 'react-router-dom'
import { useArena, useEntityLookups } from '@/hooks/useArena'
import { formatDate, titleCase } from '@/lib/utils'
import type { Match } from '@/types/domain'

type MatchGroup = {
  key: string
  stage: string
  round: number
  label: string
  matches: Match[]
}

export function AdminFixturesPage() {
  const { snapshot, adapter, refresh } = useArena()
  const lookups = useEntityLookups()
  const [tournamentId, setTournamentId] = useState(snapshot.tournaments[0]?.id ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    const exists = snapshot.tournaments.some((tournament) => tournament.id === tournamentId)
    if (!exists) setTournamentId(snapshot.tournaments[0]?.id ?? '')
  }, [snapshot.tournaments, tournamentId])

  const selectedTournament = snapshot.tournaments.find(
    (tournament) => tournament.id === tournamentId,
  )

  const approvedCount = snapshot.registrations.filter(
    (registration) =>
      registration.tournamentId === tournamentId && registration.status === 'approved',
  ).length

  const groups = useMemo<MatchGroup[]>(() => {
    const unique = [
      ...new Map(
        snapshot.matches
          .filter((match) => match.tournamentId === tournamentId)
          .map((match) => [match.id, match] as const),
      ).values(),
    ].sort((a, b) => a.round - b.round || a.matchOrder - b.matchOrder)

    const grouped = new Map<string, MatchGroup>()
    for (const match of unique) {
      const key = `${match.stage}:${match.round}`
      const group = grouped.get(key)
      if (group) group.matches.push(match)
      else {
        grouped.set(key, {
          key,
          stage: match.stage,
          round: match.round,
          label: match.roundLabel || `Round ${match.round}`,
          matches: [match],
        })
      }
    }
    return [...grouped.values()]
  }, [snapshot.matches, tournamentId])

  function entityName(entityId: string | null | undefined): string {
    if (!entityId) return 'TBD'
    return lookups.team(entityId)?.name ?? lookups.player(entityId)?.displayName ?? entityId
  }

  async function generate() {
    if (!selectedTournament) {
      setError('Select a tournament before generating fixtures.')
      return
    }
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await adapter.generateFixtures(selectedTournament.id)
      await refresh()
      setSuccess(`Fixtures regenerated for ${selectedTournament.name}.`)
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Fixture engine validation failed. Check participant count and tournament format.',
      )
    } finally {
      setBusy(false)
    }
  }

  const matchColumns: DataTableColumn<Match>[] = [
    {
      key: 'order',
      header: 'Match',
      render: (match) => (
        <Link
          to={`/matches/${match.id}`}
          className="font-mono text-xs text-arena-cyan hover:underline"
        >
          M{match.matchOrder}
        </Link>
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
        <span className="text-xs text-arena-muted">{formatDate(match.scheduledAt)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (match) => <StatusBadge status={match.status} />,
    },
    {
      key: 'view',
      header: 'Public page',
      render: (match) => (
        <Link to={`/matches/${match.id}`} className={`${secondaryButtonClass} px-3 py-1.5 text-xs`}>
          Open
        </Link>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Bracket engine"
        title="Fixture generation"
        description="Generate deterministic brackets and schedules from approved registrations. Regenerating replaces existing matches for the selected event."
      />

      {error ? <ErrorState message={error} /> : null}
      {success ? (
        <div className="flex items-center gap-2 rounded-xl border border-arena-lime/30 bg-arena-lime/10 p-4 text-sm text-arena-lime">
          <CheckCircle2 size={16} /> {success}
        </div>
      ) : null}

      <section className="flex flex-col gap-4 rounded-2xl border border-arena-line bg-arena-panel p-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="grid flex-1 gap-4 sm:grid-cols-2">
          <label>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-arena-muted">
              Tournament
            </span>
            <select
              value={tournamentId}
              onChange={(event) => {
                setTournamentId(event.target.value)
                setError('')
                setSuccess('')
              }}
              className="w-full rounded-lg border border-arena-line bg-arena-ink px-3 py-2 text-sm text-white outline-none focus:border-arena-cyan"
            >
              <option value="">Select a tournament</option>
              {snapshot.tournaments.map((tournament) => (
                <option key={tournament.id} value={tournament.id}>
                  {tournament.name}
                </option>
              ))}
            </select>
          </label>
          <div className="rounded-lg border border-arena-line bg-arena-ink px-3 py-2">
            <p className="text-xs uppercase tracking-wider text-arena-muted">Approved entrants</p>
            <p className="mt-1 font-mono text-sm text-white">
              {approvedCount}
              {selectedTournament ? ` / ${selectedTournament.maxTeams}` : ''}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={busy || !selectedTournament}
          onClick={() => {
            void generate()
          }}
          className={buttonClass}
        >
          <Sparkles size={16} /> {busy ? 'Generating…' : 'Generate fixtures'}
        </button>
      </section>

      {selectedTournament ? (
        <div className="flex items-center gap-2 text-xs text-arena-muted">
          <CalendarDays size={14} />
          {titleCase(selectedTournament.format)} ·{' '}
          {selectedTournament.individual ? 'Individual' : 'Team'} event · engine validation errors
          are surfaced directly from the generator
        </div>
      ) : null}

      {groups.length === 0 ? (
        <EmptyState
          title="No fixtures generated"
          description="Choose a tournament and generate fixtures from its approved entrants."
        />
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <section key={group.key} className="space-y-3">
              <div className="flex items-center justify-between border-b border-arena-line pb-2">
                <div>
                  <h2 className="font-display text-lg font-semibold text-white">
                    {titleCase(group.stage)}
                  </h2>
                  <p className="text-xs text-arena-muted">{group.label}</p>
                </div>
                <span className="font-mono text-xs text-arena-cyan">
                  {group.matches.length} matches
                </span>
              </div>
              <DataTable
                rows={group.matches}
                columns={matchColumns}
                emptyMessage="No matches in this round."
              />
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
