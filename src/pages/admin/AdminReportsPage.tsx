import { useMemo, useState } from 'react'
import { BarChart3, CheckCircle2, Download } from 'lucide-react'
import { ReportBarChart, ReportPieChart } from '@/components/Charts'
import {
  DataTable,
  EmptyState,
  ErrorState,
  PageHeader,
  buttonClass,
  inputClass,
  secondaryButtonClass,
} from '@/components/ui'
import type { DataTableColumn } from '@/components/ui'
import { useArena, useEntityLookups } from '@/hooks/useArena'
import { cn, formatCurrency, slugify, titleCase } from '@/lib/utils'
import { calculateStandings } from '@/modules/standings/standings'
import type { MatchStatus, ReportRow, TournamentStatus } from '@/types/domain'

type Standing = ReturnType<typeof calculateStandings>[number]
type RankedStanding = Standing & { rank: number }

const tournamentStatuses: TournamentStatus[] = [
  'draft',
  'registration',
  'active',
  'completed',
  'cancelled',
]
const matchStatuses: MatchStatus[] = ['scheduled', 'live', 'completed', 'cancelled', 'walkover']

function csvCell(value: string | number): string {
  return `"${String(value).replaceAll('"', '""')}"`
}

export function AdminReportsPage() {
  const { snapshot } = useArena()
  const lookups = useEntityLookups()
  const [tournamentId, setTournamentId] = useState('all')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const selectedTournament = snapshot.tournaments.find((item) => item.id === tournamentId)
  const scopedTournamentIds = useMemo(() => {
    if (tournamentId === 'all') return new Set(snapshot.tournaments.map((item) => item.id))
    return new Set(tournamentId ? [tournamentId] : [])
  }, [tournamentId, snapshot.tournaments])

  const tournamentStatusRows: ReportRow[] = tournamentStatuses
    .map((status) => ({
      label: titleCase(status),
      value: snapshot.tournaments.filter((item) => item.status === status).length,
    }))
    .filter((row) => row.value > 0)

  const matchStatusRows: ReportRow[] = matchStatuses
    .map((status) => ({
      label: titleCase(status),
      value: snapshot.matches.filter((item) => item.status === status).length,
    }))
    .filter((row) => row.value > 0)

  const prizePoolRows: ReportRow[] = snapshot.tournaments
    .map((tournament) => ({
      label: tournament.name,
      value: tournament.prizePool,
      secondary: snapshot.registrations.filter(
        (registration) =>
          registration.tournamentId === tournament.id && registration.status === 'approved',
      ).length,
    }))
    .filter((row) => row.value > 0)
    .slice(0, 8)

  const participants = useMemo(() => {
    const seen = new Set<string>()
    return snapshot.registrations.flatMap((registration) => {
      if (
        registration.status !== 'approved' ||
        !scopedTournamentIds.has(registration.tournamentId)
      ) {
        return []
      }
      const team = lookups.team(registration.teamId)
      const player = lookups.player(registration.playerId)
      const entity = team ?? player
      if (!entity || seen.has(entity.id)) return []
      seen.add(entity.id)
      const groupId = snapshot.matches.find(
        (match) =>
          scopedTournamentIds.has(match.tournamentId) &&
          (match.teamAId === entity.id || match.teamBId === entity.id),
      )?.groupId
      return [
        {
          id: entity.id,
          name: team ? team.name : (player?.displayName ?? entity.id),
          ...(groupId ? { groupId } : {}),
        },
      ]
    })
  }, [snapshot.registrations, snapshot.matches, scopedTournamentIds, lookups])

  const standingMatches = useMemo(() => {
    const matches = snapshot.matches.filter((match) => scopedTournamentIds.has(match.tournamentId))
    const matchIds = new Set(matches.map((match) => match.id))
    const verified = new Map(
      snapshot.results
        .filter((result) => result.status === 'verified' && matchIds.has(result.matchId))
        .map((result) => [result.matchId, result] as const),
    )
    return matches.map((match) => {
      const result = verified.get(match.id)
      return {
        teamAId: match.teamAId,
        teamBId: match.teamBId,
        winnerTeamId: result?.winnerTeamId ?? match.winnerTeamId,
        teamAScore: result?.teamAScore ?? 0,
        teamBScore: result?.teamBScore ?? 0,
        resultStatus: result ? ('verified' as const) : ('pending' as const),
      }
    })
  }, [snapshot.matches, snapshot.results, scopedTournamentIds])

  const standings = useMemo(
    () =>
      calculateStandings(
        participants,
        standingMatches,
        selectedTournament ? { tieBreakers: selectedTournament.tieBreakers } : {},
      ).map((row, index) => ({ ...row, rank: index + 1 })),
    [participants, standingMatches, selectedTournament],
  )

  function handleExport() {
    setError('')
    setSuccess('')
    if (standings.length === 0) {
      setError('No standings available to export for this selection.')
      return
    }
    try {
      const header = [
        'rank',
        'entity',
        'group',
        'played',
        'wins',
        'draws',
        'losses',
        'points',
        'score_for',
        'score_against',
        'score_difference',
        'win_percentage',
        'streak',
      ]
      const lines = [
        header.map(csvCell).join(','),
        ...standings.map((row) =>
          [
            row.rank,
            row.entityName,
            row.groupId ?? 'overall',
            row.played,
            row.wins,
            row.draws,
            row.losses,
            row.points,
            row.scoreFor,
            row.scoreAgainst,
            row.scoreDifference,
            row.winPercentage,
            row.streak,
          ]
            .map(csvCell)
            .join(','),
        ),
      ]
      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `standings-${selectedTournament ? slugify(selectedTournament.name) : 'all'}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      setSuccess(`Exported ${standings.length} standings rows to CSV.`)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to export standings CSV.')
    }
  }

  const standingsColumns: DataTableColumn<RankedStanding>[] = [
    {
      key: 'rank',
      header: '#',
      render: (row) => (
        <span
          className={cn(
            'font-mono font-bold',
            row.rank <= 3 ? 'text-arena-lime' : 'text-arena-cyan',
          )}
        >
          {String(row.rank).padStart(2, '0')}
        </span>
      ),
    },
    {
      key: 'entity',
      header: 'Entity',
      render: (row) => <span className="text-white">{row.entityName}</span>,
    },
    {
      key: 'group',
      header: 'Group',
      render: (row) => <span className="text-slate-200">{row.groupId ?? 'Overall'}</span>,
    },
    {
      key: 'played',
      header: 'P',
      render: (row) => <span className="font-mono">{row.played}</span>,
    },
    {
      key: 'wins',
      header: 'W',
      render: (row) => <span className="font-mono text-arena-lime">{row.wins}</span>,
    },
    { key: 'draws', header: 'D', render: (row) => <span className="font-mono">{row.draws}</span> },
    {
      key: 'losses',
      header: 'L',
      render: (row) => <span className="font-mono text-arena-rose">{row.losses}</span>,
    },
    {
      key: 'points',
      header: 'Points',
      render: (row) => <span className="font-mono font-bold text-white">{row.points}</span>,
    },
    {
      key: 'diff',
      header: 'Diff',
      render: (row) => (
        <span className="font-mono">
          {row.scoreDifference > 0 ? '+' : ''}
          {row.scoreDifference}
        </span>
      ),
    },
    {
      key: 'streak',
      header: 'Streak',
      render: (row) => <span className="font-mono">{row.streak || '—'}</span>,
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Analytics"
        title="Reports"
        description="Inspect tournament and match distributions, prize pool scale, and verified standings."
        actions={
          <button type="button" onClick={handleExport} className={buttonClass}>
            <Download size={16} /> Export standings CSV
          </button>
        }
      />

      {error ? <ErrorState message={error} /> : null}
      {success ? (
        <div className="flex items-center gap-2 rounded-xl border border-arena-lime/30 bg-arena-lime/10 p-4 text-sm text-arena-lime">
          <CheckCircle2 size={16} /> {success}
        </div>
      ) : null}

      <section className="flex flex-col gap-4 rounded-2xl border border-arena-line bg-arena-panel p-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-arena-cyan">
            Standings scope
          </p>
          <p className="mt-1 font-display text-xl font-bold text-white">
            {selectedTournament?.name ?? 'All tournaments'}
          </p>
          <p className="mt-1 text-xs text-arena-muted">
            Only verified results are counted by the standings engine.
          </p>
        </div>
        <label className="w-full sm:w-72">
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
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        {tournamentStatusRows.length > 0 ? (
          <ReportPieChart data={tournamentStatusRows} title="Tournament status distribution" />
        ) : (
          <EmptyState
            title="No tournaments to chart"
            description="Create an event to see status data."
          />
        )}
        {matchStatusRows.length > 0 ? (
          <ReportPieChart data={matchStatusRows} title="Match status distribution" />
        ) : (
          <EmptyState
            title="No matches to chart"
            description="Generate fixtures to see match data."
          />
        )}
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        {prizePoolRows.length > 0 ? (
          <ReportBarChart data={prizePoolRows} title="Prize pool by tournament (USD)" />
        ) : (
          <EmptyState
            title="No prize pools to chart"
            description="Events with prize pools will appear here."
          />
        )}
        <div className="rounded-2xl border border-arena-line bg-arena-panel p-5">
          <h3 className="mb-4 flex items-center gap-2 font-display text-base font-semibold text-white">
            <BarChart3 size={18} className="text-arena-cyan" /> Report summary
          </h3>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-arena-muted">Tournaments in scope</dt>
              <dd className="font-mono text-white">
                {tournamentId === 'all' ? snapshot.tournaments.length : selectedTournament ? 1 : 0}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-arena-muted">Approved entrants</dt>
              <dd className="font-mono text-white">{participants.length}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-arena-muted">Matches counted</dt>
              <dd className="font-mono text-white">
                {standingMatches.filter((match) => match.resultStatus === 'verified').length}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-arena-muted">Active prize pool</dt>
              <dd className="font-mono text-arena-lime">
                {formatCurrency(
                  snapshot.tournaments
                    .filter((item) => item.status === 'active')
                    .reduce((sum, item) => sum + item.prizePool, 0),
                )}
              </dd>
            </div>
          </dl>
          <button
            type="button"
            onClick={() => setTournamentId('all')}
            className={`${secondaryButtonClass} mt-5 w-full`}
          >
            Reset scope to all tournaments
          </button>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-white">Verified standings</h2>
        {standings.length === 0 ? (
          <EmptyState
            title="No standings available"
            description="Approved entrants and verified results are required to rank this scope."
          />
        ) : (
          <DataTable
            rows={standings}
            columns={standingsColumns}
            emptyMessage="No standings available."
          />
        )}
      </section>
    </div>
  )
}
