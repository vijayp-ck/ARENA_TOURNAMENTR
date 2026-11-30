import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Search, Trophy, Users } from 'lucide-react'
import {
  EmptyState,
  LoadingState,
  PageHeader,
  StatusBadge,
  inputClass,
  secondaryButtonClass,
} from '@/components/ui'
import { useArena, useEntityLookups } from '@/hooks/useArena'
import { cn } from '@/lib/utils'

export function TeamsPage() {
  const { snapshot, loading } = useArena()
  const lookups = useEntityLookups()
  const [query, setQuery] = useState('')

  const teams = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    return snapshot.teams
      .filter((team) => {
        if (!normalized) return true
        return [
          team.name,
          team.tag,
          team.description,
          lookups.user(team.captainId)?.displayName ?? '',
          ...team.gameIds.map((gameId) => lookups.game(gameId)?.name ?? ''),
        ].some((value) => value.toLowerCase().includes(normalized))
      })
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [query, snapshot.teams, lookups])

  if (loading) return <LoadingState label="Loading teams…" />

  return (
    <div>
      <PageHeader
        eyebrow="Rosters"
        title="Teams"
        description="Meet the squads competing across ARENA LEAGUE events."
        actions={
          <Link to="/leaderboard" className={secondaryButtonClass}>
            <Trophy size={16} /> Leaderboard
          </Link>
        }
      />

      <label className="relative mb-6 block max-w-xl">
        <span className="sr-only">Search teams</span>
        <Search size={16} className="pointer-events-none absolute left-3 top-3 text-arena-muted" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by team, tag, captain, or game"
          className={cn(inputClass, 'pl-10')}
        />
      </label>

      {teams.length === 0 ? (
        <EmptyState
          title="No teams found"
          description="Try another team name, tag, captain, or game."
          action={
            <button
              type="button"
              onClick={() => setQuery('')}
              disabled={!query.trim()}
              className={secondaryButtonClass}
            >
              Clear search
            </button>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {teams.map((team) => (
            <Link
              key={team.id}
              to={`/teams/${team.id}`}
              className="group flex h-full flex-col rounded-2xl border border-arena-line bg-arena-panel p-5 transition hover:-translate-y-0.5 hover:border-arena-cyan/60 hover:shadow-glow"
            >
              <div className="flex items-start justify-between gap-4">
                <span className="grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-arena-cyan/20 to-arena-violet/20 font-mono text-sm font-bold text-arena-cyan">
                  {team.tag.slice(0, 4)}
                </span>
                <StatusBadge status={team.status} />
              </div>
              <h2 className="mt-4 font-display text-xl font-bold text-white">{team.name}</h2>
              <p className="mt-1 font-mono text-xs uppercase tracking-widest text-arena-cyan">
                {team.tag}
              </p>
              <p className="mt-3 line-clamp-2 flex-1 text-sm text-arena-muted">
                {team.description}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {team.gameIds.map((gameId) => (
                  <span
                    key={gameId}
                    className="rounded-full border border-arena-line bg-arena-elevated px-2.5 py-1 text-[11px] text-slate-200"
                  >
                    {lookups.game(gameId)?.name ?? gameId}
                  </span>
                ))}
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-arena-line pt-4 text-xs text-arena-muted">
                <span className="inline-flex items-center gap-2">
                  <Users size={14} />{' '}
                  {lookups.user(team.captainId)?.displayName ?? 'Unassigned captain'}
                </span>
                <span className="inline-flex items-center gap-1 text-white group-hover:text-arena-cyan">
                  View roster <ArrowUpRight size={14} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
