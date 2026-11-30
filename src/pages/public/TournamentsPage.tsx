import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, SlidersHorizontal, Trophy } from 'lucide-react'
import { TournamentCard } from '@/components/TournamentCard'
import {
  EmptyState,
  LoadingState,
  PageHeader,
  inputClass,
  secondaryButtonClass,
} from '@/components/ui'
import { useArena, useEntityLookups } from '@/hooks/useArena'
import { cn, titleCase } from '@/lib/utils'
import type { Tournament } from '@/types/domain'

const formats: Tournament['format'][] = [
  'single_elimination',
  'double_elimination',
  'round_robin',
  'group_stage_knockout',
]

const statuses: Tournament['status'][] = ['registration', 'active', 'completed', 'cancelled']

export function TournamentsPage() {
  const { snapshot, loading } = useArena()
  const lookups = useEntityLookups()
  const [query, setQuery] = useState('')
  const [format, setFormat] = useState<'all' | Tournament['format']>('all')
  const [status, setStatus] = useState<'all' | Tournament['status']>('all')

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    return snapshot.tournaments
      .filter((tournament) => {
        if (tournament.visibility !== 'public') return false
        if (format !== 'all' && tournament.format !== format) return false
        if (status !== 'all' && tournament.status !== status) return false
        if (!normalized) return true
        const searchable = [
          tournament.name,
          tournament.description,
          tournament.category,
          titleCase(tournament.format),
          lookups.game(tournament.gameId)?.name ?? '',
        ]
        return searchable.some((value) => value.toLowerCase().includes(normalized))
      })
      .sort((a, b) => {
        const statusOrder = { active: 0, registration: 1, completed: 2, cancelled: 3, draft: 4 }
        const diff = (statusOrder[a.status] ?? 4) - (statusOrder[b.status] ?? 4)
        if (diff !== 0) return diff
        return new Date(a.startAt).getTime() - new Date(b.startAt).getTime()
      })
  }, [query, format, status, snapshot.tournaments, lookups])

  const hasFilters = query.trim() !== '' || format !== 'all' || status !== 'all'

  if (loading) return <LoadingState label="Loading tournaments…" />

  return (
    <div>
      <PageHeader
        eyebrow="Public events"
        title="Tournaments"
        description="Browse every public bracket, check prize pools, and follow the road to the final."
        actions={
          <Link to="/leaderboard" className={secondaryButtonClass}>
            <Trophy size={16} /> Leaderboard
          </Link>
        }
      />

      <div className="mb-6 grid gap-3 rounded-2xl border border-arena-line bg-arena-panel p-4 md:grid-cols-[1fr_220px_200px]">
        <label className="relative block">
          <span className="sr-only">Search tournaments</span>
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-3 text-arena-muted"
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by event, game, or category"
            className={cn(inputClass, 'pl-10')}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-arena-muted">
            Format
          </span>
          <select
            value={format}
            onChange={(event) => setFormat(event.target.value as 'all' | Tournament['format'])}
            className={inputClass}
          >
            <option value="all">All formats</option>
            {formats.map((item) => (
              <option key={item} value={item}>
                {titleCase(item)}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-arena-muted">
            Status
          </span>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as 'all' | Tournament['status'])}
            className={inputClass}
          >
            <option value="all">All statuses</option>
            {statuses.map((item) => (
              <option key={item} value={item}>
                {titleCase(item)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mb-4 flex items-center gap-2 text-xs text-arena-muted">
        <SlidersHorizontal size={14} />
        <span>
          {filtered.length} {filtered.length === 1 ? 'tournament' : 'tournaments'} found
        </span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No tournaments found"
          description="Try a different search, or clear the filters to see every public event."
          action={
            <button
              type="button"
              disabled={!hasFilters}
              onClick={() => {
                setQuery('')
                setFormat('all')
                setStatus('all')
              }}
              className={secondaryButtonClass}
            >
              Clear filters
            </button>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((tournament) => (
            <TournamentCard key={tournament.id} tournament={tournament} />
          ))}
        </div>
      )}
    </div>
  )
}
