import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CalendarDays, Gamepad2, ShieldCheck, Swords, Trophy, Users } from 'lucide-react'
import { BracketView } from '@/components/BracketView'
import {
  DataTable,
  EmptyState,
  LoadingState,
  PageHeader,
  StatusBadge,
  secondaryButtonClass,
} from '@/components/ui'
import type { DataTableColumn } from '@/components/ui'
import { useArena, useEntityLookups, useTournament } from '@/hooks/useArena'
import { cn, formatCurrency, formatDate, titleCase } from '@/lib/utils'
import { calculateStandings } from '@/modules/standings/standings'
import type { StandingRow } from '@/modules/tournament/tournament-types'
import type { Match, Team } from '@/types/domain'

const tabs = ['bracket', 'schedule', 'standings', 'teams', 'info'] as const
type TabId = (typeof tabs)[number]
type RankedStanding = StandingRow & { rank: number }

export function TournamentDetailPage() {
  const { id } = useParams<{ id: string }>()
  const tournament = useTournament(id)
  const { snapshot, loading, can } = useArena()
  const lookups = useEntityLookups()
  const [activeTab, setActiveTab] = useState<TabId>('bracket')

  const matches = useMemo(
    () =>
      snapshot.matches
        .filter((match) => match.tournamentId === tournament?.id)
        .sort((a, b) => a.round - b.round || a.matchOrder - b.matchOrder),
    [snapshot.matches, tournament?.id],
  )

  const results = useMemo(() => {
    const matchIds = new Set(matches.map((match) => match.id))
    return snapshot.results.filter((result) => matchIds.has(result.matchId))
  }, [snapshot.results, matches])

  const registrations = useMemo(
    () => snapshot.registrations.filter((item) => item.tournamentId === tournament?.id),
    [snapshot.registrations, tournament?.id],
  )

  const approvedTeams = useMemo(
    () =>
      registrations.flatMap((registration) => {
        const team = lookups.team(registration.teamId)
        if (!team || registration.status !== 'approved') return []
        const groupId = matches.find(
          (match) => match.teamAId === team.id || match.teamBId === team.id,
        )?.groupId
        return [{ id: team.id, name: team.name, groupId }]
      }),
    [registrations, lookups, matches],
  )

  const standings = useMemo(() => {
    const standingMatches = matches.map((match) => {
      const verified = results.find(
        (result) => result.matchId === match.id && result.status === 'verified',
      )
      return {
        teamAId: match.teamAId,
        teamBId: match.teamBId,
        winnerTeamId: verified?.winnerTeamId ?? match.winnerTeamId,
        teamAScore: verified?.teamAScore ?? 0,
        teamBScore: verified?.teamBScore ?? 0,
        resultStatus: verified ? ('verified' as const) : ('pending' as const),
      }
    })
    return calculateStandings(approvedTeams, standingMatches, {
      tieBreakers: tournament?.tieBreakers ?? [
        'points',
        'score_difference',
        'score_for',
        'wins',
        'name',
      ],
    })
  }, [approvedTeams, matches, results, tournament?.tieBreakers])

  if (loading) return <LoadingState label="Loading tournament…" />
  if (!tournament) {
    return (
      <EmptyState
        title="Tournament not found"
        description="This event may have been moved or removed. Browse the public schedule for current events."
        action={
          <Link to="/tournaments" className={secondaryButtonClass}>
            Browse tournaments
          </Link>
        }
      />
    )
  }

  const game = lookups.game(tournament.gameId)
  const rankedStandings: RankedStanding[] = standings.map((row, index) => ({
    ...row,
    rank: index + 1,
  }))

  const entityName = (entityId: string | null | undefined) => {
    if (!entityId) return 'TBD'
    return (
      lookups.team(entityId)?.name ??
      lookups.player(entityId)?.displayName ??
      (entityId.startsWith('qualifier:') ? entityId.replace('qualifier:', 'Q') : entityId)
    )
  }

  const scheduleColumns: DataTableColumn<Match>[] = [
    {
      key: 'match',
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
      key: 'stage',
      header: 'Stage',
      render: (match) => (
        <div>
          <p className="text-sm text-white">{titleCase(match.stage)}</p>
          <p className="text-xs text-arena-muted">{match.roundLabel}</p>
        </div>
      ),
    },
    {
      key: 'teams',
      header: 'Matchup',
      render: (match) => (
        <span className="text-sm text-slate-200">
          {entityName(match.teamAId)} <span className="text-arena-muted">vs</span>{' '}
          {entityName(match.teamBId)}
        </span>
      ),
    },
    {
      key: 'time',
      header: 'Scheduled',
      render: (match) => (
        <span className="text-xs text-arena-muted">
          {formatDate(match.scheduledAt, 'MMM d, HH:mm')}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (match) => <StatusBadge status={match.status} />,
    },
  ]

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
      key: 'team',
      header: 'Team',
      render: (row) => <span className="text-white">{row.entityName}</span>,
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
      render: (row) => <span className="font-mono text-white">{row.points}</span>,
    },
    {
      key: 'diff',
      header: 'Score diff',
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

  const teamColumns: DataTableColumn<Team>[] = [
    {
      key: 'team',
      header: 'Team',
      render: (team) => (
        <Link to={`/teams/${team.id}`} className="font-semibold text-white hover:text-arena-cyan">
          {team.name}
        </Link>
      ),
    },
    {
      key: 'tag',
      header: 'Tag',
      render: (team) => <span className="font-mono text-arena-cyan">{team.tag}</span>,
    },
    {
      key: 'games',
      header: 'Games',
      render: (team) =>
        team.gameIds.map((gameId) => lookups.game(gameId)?.name ?? gameId).join(', ') || '—',
    },
    { key: 'status', header: 'Status', render: (team) => <StatusBadge status={team.status} /> },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={game?.name ?? 'Tournament'}
        title={tournament.name}
        description={tournament.description}
        actions={
          can(['super_admin', 'tournament_admin']) ? (
            <Link to={`/admin/tournaments/${tournament.id}/edit`} className={secondaryButtonClass}>
              <ShieldCheck size={16} /> Manage event
            </Link>
          ) : null
        }
      />

      <section className="relative overflow-hidden rounded-3xl border border-arena-line bg-gradient-to-br from-arena-panel via-arena-ink to-arena-cyan/10 p-6 sm:p-8">
        <div className="grid-bg absolute inset-0 opacity-30" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <StatusBadge status={tournament.status} />
            <h2 className="mt-4 font-display text-2xl font-bold text-white">{tournament.name}</h2>
            <p className="mt-1 text-sm text-arena-muted">
              {game?.name ?? 'Unknown game'} · {titleCase(tournament.format)} ·{' '}
              {tournament.individual ? 'Individual' : 'Team'} event
            </p>
          </div>
          <div className="text-right">
            <p className="font-mono text-xs uppercase tracking-widest text-arena-muted">
              Prize pool
            </p>
            <p className="mt-1 font-display text-3xl font-bold text-arena-lime">
              {formatCurrency(tournament.prizePool)}
            </p>
          </div>
        </div>
        <div className="relative mt-6 grid gap-4 border-t border-arena-line pt-5 text-sm sm:grid-cols-3">
          <span className="flex items-center gap-2 text-arena-muted">
            <CalendarDays size={16} className="text-arena-cyan" />
            {formatDate(tournament.startAt)} – {formatDate(tournament.endAt)}
          </span>
          <span className="flex items-center gap-2 text-arena-muted">
            <Users size={16} className="text-arena-violet" />
            {tournament.minTeams}–{tournament.maxTeams}{' '}
            {tournament.individual ? 'players' : 'teams'}
          </span>
          <span className="flex items-center gap-2 text-arena-muted">
            <Gamepad2 size={16} className="text-arena-lime" />
            {tournament.category} · {titleCase(tournament.visibility)}
          </span>
        </div>
      </section>

      <div className="flex flex-wrap gap-2 border-b border-arena-line pb-3">
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            aria-selected={activeTab === tab}
            className={cn(
              'rounded-lg px-4 py-2 text-sm font-semibold transition',
              activeTab === tab
                ? 'bg-arena-cyan/10 text-arena-cyan'
                : 'text-arena-muted hover:bg-arena-elevated hover:text-white',
            )}
          >
            {titleCase(tab)}
          </button>
        ))}
      </div>

      {activeTab === 'bracket' ? (
        matches.length === 0 ? (
          <EmptyState
            title="No bracket available"
            description="Fixtures have not been generated for this event yet."
          />
        ) : (
          <BracketView tournament={tournament} matches={matches} />
        )
      ) : null}

      {activeTab === 'schedule' ? (
        <DataTable
          rows={matches}
          columns={scheduleColumns}
          emptyMessage="No matches have been scheduled for this tournament."
        />
      ) : null}

      {activeTab === 'standings' ? (
        <DataTable
          rows={rankedStandings}
          columns={standingsColumns}
          emptyMessage="No approved teams or verified results are available for standings."
        />
      ) : null}

      {activeTab === 'teams' ? (
        <DataTable
          rows={approvedTeams
            .map((entry) => lookups.team(entry.id))
            .filter((team): team is Team => Boolean(team))}
          columns={teamColumns}
          emptyMessage="No teams have been approved for this tournament."
        />
      ) : null}

      {activeTab === 'info' ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-2xl border border-arena-line bg-arena-panel p-6">
            <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-white">
              <Swords size={18} className="text-arena-cyan" /> Rules
            </h3>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-arena-muted">
              {tournament.rules}
            </p>
            <div className="mt-5 border-t border-arena-line pt-4">
              <p className="text-xs uppercase tracking-widest text-arena-muted">Tie breakers</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {tournament.tieBreakers.length === 0 ? (
                  <span className="text-sm text-arena-muted">Not specified</span>
                ) : (
                  tournament.tieBreakers.map((rule) => (
                    <span
                      key={rule}
                      className="rounded-full border border-arena-line bg-arena-elevated px-3 py-1 text-xs text-slate-200"
                    >
                      {titleCase(rule)}
                    </span>
                  ))
                )}
              </div>
            </div>
          </section>
          <section className="rounded-2xl border border-arena-line bg-arena-panel p-6">
            <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-white">
              <Trophy size={18} className="text-arena-lime" /> Event details
            </h3>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-arena-muted">Registration opens</dt>
                <dd className="text-white">{formatDate(tournament.registrationStart)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-arena-muted">Registration closes</dt>
                <dd className="text-white">{formatDate(tournament.registrationEnd)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-arena-muted">Format</dt>
                <dd className="text-white">{titleCase(tournament.format)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-arena-muted">Visibility</dt>
                <dd className="text-white">{titleCase(tournament.visibility)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-arena-muted">Approved teams</dt>
                <dd className="text-white">{approvedTeams.length}</dd>
              </div>
            </dl>
          </section>
        </div>
      ) : null}
    </div>
  )
}
