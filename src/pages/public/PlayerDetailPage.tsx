import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Gamepad2, ShieldCheck, Swords, Trophy, Users } from 'lucide-react'
import { ScorecardTable } from '@/components/ScorecardTable'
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
import { formatDate, slugify } from '@/lib/utils'
import type { Match } from '@/types/domain'

export function PlayerDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { snapshot, loading } = useArena()
  const lookups = useEntityLookups()

  const player = snapshot.players.find(
    (item) => item.id === id || slugify(item.displayName) === id || slugify(item.username) === id,
  )

  if (loading) return <LoadingState label="Loading player…" />
  if (!player) {
    return (
      <EmptyState
        title="Player not found"
        description="This profile may have been renamed or removed."
        action={
          <Link to="/players" className={secondaryButtonClass}>
            Browse players
          </Link>
        }
      />
    )
  }

  const team = lookups.team(player.teamId)
  const scorecards = snapshot.scorecards.filter((card) => card.playerId === player.id)
  const playerMatches = snapshot.matches
    .filter((match) => scorecards.some((card) => card.matchId === match.id))
    .sort((a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime())
  const gameNames = player.gameIds.map((gameId) => lookups.game(gameId)?.name ?? gameId)

  const matchColumns: DataTableColumn<Match>[] = [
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
      key: 'tournament',
      header: 'Tournament',
      render: (match) => (
        <span className="text-slate-200">
          {lookups.tournament(match.tournamentId)?.name ?? '—'}
        </span>
      ),
    },
    {
      key: 'stage',
      header: 'Stage',
      render: (match) => <span className="text-slate-200">{match.roundLabel}</span>,
    },
    {
      key: 'date',
      header: 'Played',
      render: (match) => (
        <span className="text-xs text-arena-muted">
          {formatDate(match.scheduledAt, 'MMM d, yyyy')}
        </span>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Player profile"
        title={player.displayName}
        description={`Competitor @${player.username}${player.country ? ` · ${player.country}` : ''}`}
        actions={
          <Link to="/players" className={secondaryButtonClass}>
            <ArrowLeft size={16} /> All players
          </Link>
        }
      />

      <section className="rounded-2xl border border-arena-line bg-gradient-to-br from-arena-panel to-arena-elevated/40 p-6">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="flex items-start gap-5">
            <span className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-arena-cyan/20 to-arena-violet/20 font-display text-xl font-bold text-arena-cyan">
              {initials(player.displayName)}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={player.verified ? 'verified' : 'unverified'} />
                <span className="inline-flex items-center gap-1.5 text-xs text-arena-muted">
                  <ShieldCheck size={14} /> Player identity check
                </span>
              </div>
              <h2 className="mt-3 font-display text-2xl font-bold text-white">
                {player.displayName}
              </h2>
              <p className="mt-1 font-mono text-xs uppercase tracking-widest text-arena-cyan">
                @{player.username}
              </p>
            </div>
          </div>
          {team ? (
            <Link
              to={`/teams/${team.id}`}
              className="inline-flex items-center gap-3 rounded-xl border border-arena-line bg-arena-panel px-4 py-3 transition hover:border-arena-cyan/60"
            >
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-arena-elevated font-mono text-xs font-bold text-arena-lime">
                {team.tag.slice(0, 4)}
              </span>
              <span>
                <span className="block font-mono text-[10px] uppercase tracking-widest text-arena-muted">
                  Team
                </span>
                <span className="mt-0.5 block font-semibold text-white">{team.name}</span>
              </span>
              <Users size={16} className="text-arena-muted" />
            </Link>
          ) : (
            <span className="rounded-xl border border-arena-line bg-arena-panel px-4 py-3 text-sm text-arena-muted">
              Free agent
            </span>
          )}
        </div>
        <div className="mt-6 grid gap-5 border-t border-arena-line pt-5 md:grid-cols-3">
          <div>
            <p className="flex items-center gap-2 text-xs uppercase tracking-widest text-arena-muted">
              <Gamepad2 size={14} /> Games
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {gameNames.length === 0 ? (
                <span className="text-sm text-arena-muted">No games assigned</span>
              ) : (
                gameNames.map((name) => (
                  <span
                    key={name}
                    className="rounded-full border border-arena-line bg-arena-elevated px-2.5 py-1 text-xs text-slate-200"
                  >
                    {name}
                  </span>
                ))
              )}
            </div>
          </div>
          <div>
            <p className="flex items-center gap-2 text-xs uppercase tracking-widest text-arena-muted">
              <Trophy size={14} /> Game IDs
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {player.gameIds.length === 0 ? (
                <span className="text-sm text-arena-muted">No linked game IDs</span>
              ) : (
                player.gameIds.map((gameId) => (
                  <span key={gameId} className="font-mono text-xs text-arena-cyan">
                    {gameId}
                  </span>
                ))
              )}
            </div>
          </div>
          <div>
            <p className="text-xs uppercase tracking-widest text-arena-muted">Game user ID</p>
            <p className="mt-2 font-mono text-sm text-arena-lime">{player.gameUserId}</p>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Swords size={18} className="text-arena-cyan" />
          <h2 className="font-display text-lg font-semibold text-white">Matches with scorecards</h2>
        </div>
        <DataTable
          rows={playerMatches}
          columns={matchColumns}
          emptyMessage="No scored matches are available for this player."
        />
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck size={18} className="text-arena-lime" />
          <h2 className="font-display text-lg font-semibold text-white">Player scorecards</h2>
        </div>
        {scorecards.length === 0 ? (
          <EmptyState
            title="No scorecards recorded"
            description="Statistics will appear here after officials submit verified scorecards."
          />
        ) : (
          <ScorecardTable scorecards={scorecards} />
        )}
      </section>
    </div>
  )
}

function initials(value: string): string {
  return value
    .split(' ')
    .map((part) => part[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase()
}
