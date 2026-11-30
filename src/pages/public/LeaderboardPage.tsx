import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { TrendingUp, Trophy } from 'lucide-react'
import {
  DataTable,
  EmptyState,
  LoadingState,
  PageHeader,
  inputClass,
  secondaryButtonClass,
} from '@/components/ui'
import type { DataTableColumn } from '@/components/ui'
import { useArena, useEntityLookups } from '@/hooks/useArena'
import { cn } from '@/lib/utils'
import { calculateStandings } from '@/modules/standings/standings'
import type { StandingRow } from '@/modules/tournament/tournament-types'

type RankedStanding = StandingRow & { rank: number }

export function LeaderboardPage() {
  const { snapshot, loading } = useArena()
  const lookups = useEntityLookups()
  const [tournamentId, setTournamentId] = useState('all')

  const availableTournaments = snapshot.tournaments
    .filter(
      (tournament) =>
        tournament.visibility === 'public' &&
        tournament.status !== 'draft' &&
        tournament.status !== 'cancelled',
    )
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())

  const effectiveTournamentId =
    tournamentId === 'all' || availableTournaments.some((item) => item.id === tournamentId)
      ? tournamentId
      : 'all'
  const selectedTournament = availableTournaments.find((item) => item.id === effectiveTournamentId)

  const matches = selectedTournament
    ? snapshot.matches.filter((match) => match.tournamentId === selectedTournament.id)
    : snapshot.matches
  const matchIds = new Set(matches.map((match) => match.id))

  const participants = selectedTournament
    ? snapshot.registrations.flatMap((registration) => {
        if (
          registration.tournamentId !== selectedTournament.id ||
          registration.status !== 'approved'
        ) {
          return []
        }
        const team = lookups.team(registration.teamId)
        if (!team) return []
        const groupId = matches.find(
          (match) => match.teamAId === team.id || match.teamBId === team.id,
        )?.groupId
        return [{ id: team.id, name: team.name, groupId }]
      })
    : snapshot.teams.map((team) => ({ id: team.id, name: team.name }))

  const standingMatches = snapshot.results
    .filter((result) => result.status === 'verified' && matchIds.has(result.matchId))
    .flatMap((result) => {
      const match = matches.find((item) => item.id === result.matchId)
      if (!match?.teamAId || !match.teamBId) return []
      return [
        {
          teamAId: match.teamAId,
          teamBId: match.teamBId,
          winnerTeamId: result.winnerTeamId,
          teamAScore: result.teamAScore,
          teamBScore: result.teamBScore,
          resultStatus: 'verified' as const,
        },
      ]
    })

  const rankedStandings: RankedStanding[] = useMemo(
    () =>
      calculateStandings(
        participants,
        standingMatches,
        selectedTournament ? { tieBreakers: selectedTournament.tieBreakers } : {},
      ).map((row, index) => ({ ...row, rank: index + 1 })),
    [participants, standingMatches, selectedTournament],
  )

  if (loading) return <LoadingState label="Loading leaderboard…" />

  const columns: DataTableColumn<RankedStanding>[] = [
    {
      key: 'rank',
      header: 'Rank',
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
      key: 'name',
      header: 'Team',
      render: (row) => <span className="font-semibold text-white">{row.entityName}</span>,
    },
    {
      key: 'played',
      header: 'Played',
      render: (row) => <span className="font-mono">{row.played}</span>,
    },
    {
      key: 'wins',
      header: 'Wins',
      render: (row) => <span className="font-mono text-arena-lime">{row.wins}</span>,
    },
    {
      key: 'points',
      header: 'Points',
      render: (row) => <span className="font-mono font-bold text-white">{row.points}</span>,
    },
    {
      key: 'diff',
      header: 'Score difference',
      render: (row) => (
        <span
          className={cn(
            'font-mono',
            row.scoreDifference >= 0 ? 'text-arena-cyan' : 'text-arena-rose',
          )}
        >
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
        eyebrow="Standings"
        title="Leaderboard"
        description="Rankings are driven only by verified results. Switch events to inspect a specific tournament."
        actions={
          <Link to="/tournaments" className={secondaryButtonClass}>
            <Trophy size={16} /> Tournaments
          </Link>
        }
      />

      <div className="flex flex-col gap-3 rounded-2xl border border-arena-line bg-arena-panel p-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-arena-cyan">
            {selectedTournament ? 'Tournament leaderboard' : 'Global leaderboard'}
          </p>
          <p className="mt-1 font-display text-xl font-bold text-white">
            {selectedTournament?.name ?? 'All teams'}
          </p>
          <p className="mt-1 text-xs text-arena-muted">
            {standingMatches.length} verified {standingMatches.length === 1 ? 'result' : 'results'}{' '}
            counted
          </p>
        </div>
        <label className="w-full sm:w-72">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-arena-muted">
            Select tournament
          </span>
          <select
            value={effectiveTournamentId}
            onChange={(event) => setTournamentId(event.target.value)}
            className={inputClass}
          >
            <option value="all">Global · all teams</option>
            {availableTournaments.map((tournament) => (
              <option key={tournament.id} value={tournament.id}>
                {tournament.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {rankedStandings.length === 0 ? (
        <EmptyState
          title="No standings yet"
          description="Teams and verified results are required before the leaderboard can be ranked."
        />
      ) : (
        <DataTable
          rows={rankedStandings}
          columns={columns}
          emptyMessage="No standings available."
        />
      )}

      <div className="flex items-center gap-2 text-xs text-arena-muted">
        <TrendingUp size={14} /> Streak shows the five most recent verified outcomes, newest first.
      </div>
    </div>
  )
}
