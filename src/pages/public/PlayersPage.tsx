import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, Users } from 'lucide-react'
import {
  DataTable,
  EmptyState,
  LoadingState,
  PageHeader,
  StatusBadge,
  inputClass,
  secondaryButtonClass,
} from '@/components/ui'
import type { DataTableColumn } from '@/components/ui'
import { useArena, useEntityLookups } from '@/hooks/useArena'
import { cn } from '@/lib/utils'
import type { Player } from '@/types/domain'

export function PlayersPage() {
  const { snapshot, loading } = useArena()
  const lookups = useEntityLookups()
  const [query, setQuery] = useState('')

  const players = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    return snapshot.players
      .filter((player) => {
        if (!normalized) return true
        return [
          player.displayName,
          player.username,
          player.country,
          player.gameUserId,
          lookups.team(player.teamId)?.name ?? '',
          ...player.gameIds.map((gameId) => lookups.game(gameId)?.name ?? ''),
        ].some((value) => value.toLowerCase().includes(normalized))
      })
      .sort(
        (a, b) =>
          Number(b.verified) - Number(a.verified) || a.displayName.localeCompare(b.displayName),
      )
  }, [query, snapshot.players, lookups])

  if (loading) return <LoadingState label="Loading players…" />

  const columns: DataTableColumn<Player>[] = [
    {
      key: 'player',
      header: 'Player',
      render: (player) => (
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-arena-elevated font-mono text-xs font-bold text-arena-cyan">
            {player.username.slice(0, 3).toUpperCase()}
          </span>
          <div>
            <Link
              to={`/players/${player.id}`}
              className="font-semibold text-white hover:text-arena-cyan"
            >
              {player.displayName}
            </Link>
            <p className="font-mono text-[11px] text-arena-muted">@{player.username}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'team',
      header: 'Team',
      render: (player) => {
        const team = lookups.team(player.teamId)
        return team ? (
          <Link to={`/teams/${team.id}`} className="text-slate-200 hover:text-arena-cyan">
            {team.name}
          </Link>
        ) : (
          <span className="text-arena-muted">Free agent</span>
        )
      },
    },
    {
      key: 'games',
      header: 'Games',
      render: (player) =>
        player.gameIds.map((gameId) => lookups.game(gameId)?.name ?? gameId).join(', ') || '—',
    },
    {
      key: 'country',
      header: 'Country',
      render: (player) => <span className="font-mono text-slate-200">{player.country}</span>,
    },
    {
      key: 'verified',
      header: 'Verified',
      render: (player) => <StatusBadge status={player.verified ? 'verified' : 'unverified'} />,
    },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Player directory"
        title="Players"
        description="Discover verified competitors, their teams, and the games they play."
        actions={
          <Link to="/teams" className={secondaryButtonClass}>
            <Users size={16} /> View teams
          </Link>
        }
      />

      <label className="relative mb-6 block max-w-xl">
        <span className="sr-only">Search players</span>
        <Search size={16} className="pointer-events-none absolute left-3 top-3 text-arena-muted" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by player, team, game, or country"
          className={cn(inputClass, 'pl-10')}
        />
      </label>

      {snapshot.players.length === 0 ? (
        <EmptyState
          title="No players available"
          description="Player profiles will appear once they are added."
        />
      ) : (
        <DataTable rows={players} columns={columns} emptyMessage="No players match your search." />
      )}
    </div>
  )
}
