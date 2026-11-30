import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarDays, Gamepad2, ShieldCheck, Swords, Users } from 'lucide-react'
import {
  DataTable,
  EmptyState,
  LoadingState,
  PageHeader,
  StatusBadge,
  secondaryButtonClass,
} from '@/components/ui'
import type { DataTableColumn } from '@/components/ui'
import { useArena, useEntityLookups } from '@/hooks/useArena'
import { cn, formatDate, slugify, titleCase } from '@/lib/utils'
import type { Match, Player } from '@/types/domain'

export function TeamDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { snapshot, loading } = useArena()
  const lookups = useEntityLookups()

  const team = snapshot.teams.find((item) => item.id === id || slugify(item.name) === id)

  if (loading) return <LoadingState label="Loading team…" />
  if (!team) {
    return (
      <EmptyState
        title="Team not found"
        description="This roster may have been renamed or removed."
        action={
          <Link to="/teams" className={secondaryButtonClass}>
            Browse teams
          </Link>
        }
      />
    )
  }

  const roster = snapshot.players.filter((player) => player.teamId === team.id)
  const participations = snapshot.registrations
    .filter((registration) => registration.teamId === team.id)
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
  const recentMatches = snapshot.matches
    .filter((match) => match.teamAId === team.id || match.teamBId === team.id)
    .sort((a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime())
    .slice(0, 8)

  const gameNames = team.gameIds.map((gameId) => lookups.game(gameId)?.name ?? gameId).join(', ')
  const captain = lookups.user(team.captainId)?.displayName ?? 'Unassigned captain'

  const rosterColumns: DataTableColumn<Player>[] = [
    {
      key: 'player',
      header: 'Player',
      render: (player) => (
        <Link
          to={`/players/${player.id}`}
          className="font-semibold text-white hover:text-arena-cyan"
        >
          {player.displayName}
        </Link>
      ),
    },
    {
      key: 'handle',
      header: 'Handle',
      render: (player) => (
        <span className="font-mono text-xs text-arena-cyan">{player.username}</span>
      ),
    },
    {
      key: 'country',
      header: 'Country',
      render: (player) => <span className="text-slate-200">{player.country}</span>,
    },
    {
      key: 'games',
      header: 'Games',
      render: (player) =>
        player.gameIds.map((gameId) => lookups.game(gameId)?.name ?? gameId).join(', ') || '—',
    },
    {
      key: 'gameUserId',
      header: 'Game user ID',
      render: (player) => (
        <span className="font-mono text-xs text-slate-200">{player.gameUserId}</span>
      ),
    },
    {
      key: 'verified',
      header: 'Verified',
      render: (player) => <StatusBadge status={player.verified ? 'verified' : 'unverified'} />,
    },
  ]

  const entityName = (entityId: string | null | undefined) => {
    if (!entityId) return 'TBD'
    return lookups.team(entityId)?.name ?? lookups.player(entityId)?.displayName ?? entityId
  }

  const matchColumns: DataTableColumn<Match>[] = [
    {
      key: 'match',
      header: 'Match',
      render: (match) => (
        <Link
          to={`/matches/${match.id}`}
          className="font-mono text-xs text-arena-cyan hover:underline"
        >
          {titleCase(match.stage)} · M{match.matchOrder}
        </Link>
      ),
    },
    {
      key: 'opponent',
      header: 'Opponent',
      render: (match) => (
        <span className="text-white">
          {entityName(match.teamAId === team.id ? match.teamBId : match.teamAId)}
        </span>
      ),
    },
    {
      key: 'event',
      header: 'Tournament',
      render: (match) => (
        <span className="text-slate-200">
          {lookups.tournament(match.tournamentId)?.name ?? '—'}
        </span>
      ),
    },
    {
      key: 'date',
      header: 'Scheduled',
      render: (match) => (
        <span className="text-xs text-arena-muted">
          {formatDate(match.scheduledAt, 'MMM d, yyyy')}
        </span>
      ),
    },
    {
      key: 'result',
      header: 'Result',
      render: (match) => {
        const result = snapshot.results.find(
          (item) => item.matchId === match.id && item.status === 'verified',
        )
        if (!result) return <span className="text-arena-muted">—</span>
        const isTeamA = match.teamAId === team.id
        const ownScore = isTeamA ? result.teamAScore : result.teamBScore
        const opponentScore = isTeamA ? result.teamBScore : result.teamAScore
        const won = result.winnerTeamId === team.id
        return (
          <span className={cn('font-mono', won ? 'text-arena-lime' : 'text-arena-rose')}>
            {ownScore}–{opponentScore} {won ? 'W' : 'L'}
          </span>
        )
      },
    },
    { key: 'status', header: 'Status', render: (match) => <StatusBadge status={match.status} /> },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Team profile"
        title={team.name}
        description={team.description}
        actions={
          <Link to="/teams" className={secondaryButtonClass}>
            <ArrowLeft size={16} /> All teams
          </Link>
        }
      />

      <section className="rounded-2xl border border-arena-line bg-gradient-to-br from-arena-panel to-arena-elevated/40 p-6">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="flex items-start gap-5">
            <span className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-arena-cyan/20 to-arena-violet/20 font-display text-xl font-bold text-arena-cyan">
              {team.tag.slice(0, 4)}
            </span>
            <div>
              <StatusBadge status={team.status} />
              <h2 className="mt-3 font-display text-2xl font-bold text-white">{team.name}</h2>
              <p className="mt-1 font-mono text-xs uppercase tracking-widest text-arena-cyan">
                {team.tag}
              </p>
            </div>
          </div>
          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <span className="flex items-center gap-2 text-arena-muted">
              <Users size={16} className="text-arena-violet" /> {captain}
            </span>
            <span className="flex items-center gap-2 text-arena-muted">
              <Gamepad2 size={16} className="text-arena-lime" /> {gameNames || 'No games assigned'}
            </span>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Users size={18} className="text-arena-cyan" />
          <h2 className="font-display text-lg font-semibold text-white">Roster</h2>
        </div>
        <DataTable
          rows={roster}
          columns={rosterColumns}
          emptyMessage="No players are assigned to this team yet."
        />
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <CalendarDays size={18} className="text-arena-violet" />
          <h2 className="font-display text-lg font-semibold text-white">
            Tournament participation
          </h2>
        </div>
        {participations.length === 0 ? (
          <EmptyState
            title="No tournament entries"
            description="This team has not registered for an event yet."
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {participations.map((registration) => {
              const tournament = lookups.tournament(registration.tournamentId)
              return (
                <div
                  key={registration.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-arena-line bg-arena-panel p-4"
                >
                  <div>
                    {tournament ? (
                      <Link
                        to={`/tournaments/${tournament.slug}`}
                        className="font-semibold text-white hover:text-arena-cyan"
                      >
                        {tournament.name}
                      </Link>
                    ) : (
                      <span className="font-semibold text-white">Unknown tournament</span>
                    )}
                    <p className="mt-1 text-xs text-arena-muted">
                      Submitted {formatDate(registration.submittedAt)}
                    </p>
                  </div>
                  <StatusBadge status={registration.status} />
                </div>
              )
            })}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Swords size={18} className="text-arena-lime" />
          <h2 className="font-display text-lg font-semibold text-white">Recent matches</h2>
        </div>
        <DataTable
          rows={recentMatches}
          columns={matchColumns}
          emptyMessage="No matches have been recorded for this team."
        />
      </section>

      <div className="flex items-center gap-2 text-xs text-arena-muted">
        <ShieldCheck size={14} /> Public profiles never show private contact details.
      </div>
    </div>
  )
}
