import { Link } from 'react-router-dom'
import { CalendarDays, Users } from 'lucide-react'
import { useEntityLookups } from '@/hooks/useArena'
import { formatCurrency, formatDate, titleCase } from '@/lib/utils'
import { StatusBadge } from '@/components/ui'
import type { Tournament } from '@/types/domain'

export function TournamentCard({ tournament }: { tournament: Tournament }) {
  const lookups = useEntityLookups()
  const game = lookups.game(tournament.gameId)
  return (
    <Link
      to={`/tournaments/${tournament.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-arena-line bg-arena-panel transition hover:-translate-y-0.5 hover:border-arena-cyan/60 hover:shadow-glow"
    >
      <div className="relative h-32 overflow-hidden bg-gradient-to-br from-arena-elevated via-arena-panel to-arena-ink p-5">
        <div className="absolute -right-6 -top-10 h-32 w-32 rounded-full bg-arena-violet/20 blur-2xl" />
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-arena-cyan">{titleCase(tournament.format)}</p>
        <p className="mt-3 font-display text-xl font-bold text-white">{tournament.name}</p>
        <p className="mt-1 text-xs text-arena-muted">{game?.name ?? 'Unknown game'}</p>
      </div>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <p className="line-clamp-2 text-sm text-arena-muted">{tournament.description}</p>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={tournament.status} />
          <span className="rounded-full border border-arena-line px-2.5 py-1 text-[11px] text-arena-muted">
            {tournament.individual ? 'Individual' : 'Team'}
          </span>
        </div>
        <div className="mt-auto grid grid-cols-2 gap-3 border-t border-arena-line pt-4 text-xs text-arena-muted">
          <span className="flex items-center gap-2"><CalendarDays size={14} /> {formatDate(tournament.startAt)}</span>
          <span className="flex items-center gap-2"><Users size={14} /> Up to {tournament.maxTeams}</span>
          <span className="col-span-2 font-mono text-arena-lime">{formatCurrency(tournament.prizePool)} prize pool</span>
        </div>
      </div>
    </Link>
  )
}
