import { Link } from 'react-router-dom'
import { Sword } from 'lucide-react'
import { useEntityLookups } from '@/hooks/useArena'
import { calculateStandings } from '@/modules/standings/standings'
import { formatDate, titleCase } from '@/lib/utils'
import type { Match, Tournament } from '@/types/domain'

export function BracketView({ tournament, matches }: { tournament: Tournament; matches: Match[] }) {
  const lookups = useEntityLookups()
  const label = (id: string | null | undefined) => {
    if (!id) return 'TBD'
    if (id.startsWith('qualifier:')) return id.replace('qualifier:', 'Q').replace('Group ', '').replace(':', ' seed ')
    return lookups.team(id)?.name ?? lookups.player(id)?.displayName ?? id
  }

  if (tournament.format === 'group_stage_knockout') {
    const groupIds = [...new Set(matches.map((match) => match.groupId).filter((value): value is string => Boolean(value)))].sort()
    const groupParticipants = [...new Set(matches.flatMap((match) => [match.teamAId, match.teamBId]))]
      .filter((id): id is string => typeof id === 'string' && !id.startsWith('qualifier:'))
      .map((id) => ({ id, name: label(id), groupId: matches.find((match) => match.teamAId === id || match.teamBId === id)?.groupId }))

    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2">
          {groupIds.map((groupId) => {
            const groupMatches = matches.filter((match) => match.groupId === groupId)
            const participants = groupParticipants.filter((participant) => participant.groupId === groupId)
            const standings = calculateStandings(participants, groupMatches)
            return (
              <div key={groupId} className="rounded-2xl border border-arena-line bg-arena-panel p-5">
                <h3 className="font-display text-lg font-semibold text-white">{groupId}</h3>
                <div className="mt-4 space-y-2">
                  {standings.map((row, index) => (
                    <div key={row.entityId} className="flex items-center justify-between rounded-lg bg-arena-elevated px-3 py-2 text-sm">
                      <span className="text-slate-200"><span className="mr-2 font-mono text-arena-cyan">{index + 1}</span>{row.entityName}</span>
                      <span className="font-mono text-arena-lime">{row.points} pts</span>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
        <div>
          <h3 className="mb-3 font-display text-lg font-semibold text-white">Knockout Stage</h3>
          <MatchGrid matches={matches.filter((match) => match.stage === 'knockout' || match.stage === 'grand_final')} label={label} />
        </div>
      </div>
    )
  }

  return (
    <MatchGrid
      matches={matches}
      label={label}
      groupBy={tournament.format === 'double_elimination' ? 'stage-round' : 'round'}
    />
  )
}

function MatchGrid({
  matches,
  label,
  groupBy = 'round',
}: {
  matches: Match[]
  label: (id: string | null | undefined) => string
  groupBy?: 'round' | 'stage-round'
}) {
  const columns = new Map<string, Match[]>()
  for (const match of matches) {
    const key = groupBy === 'stage-round' ? `${titleCase(match.stage)} · Round ${match.round}` : match.roundLabel
    const column = columns.get(key) ?? []
    column.push(match)
    columns.set(key, column)
  }
  const ordered = [...columns.entries()].sort((a, b) => {
    const first = a[1][0]
    const second = b[1][0]
    if (!first || !second) return 0
    if (groupBy === 'stage-round' && first.stage !== second.stage) {
      const order = { winners: 0, losers: 1, grand_final: 2, league: 3, group_stage: 4, knockout: 5, third_place: 6 }
      const diff =
        (order[first.stage as keyof typeof order] ?? 0) -
        (order[second.stage as keyof typeof order] ?? 0)
      if (diff !== 0) return diff
    }
    return first.round - second.round
  })

  return (
    <div className="flex gap-4 overflow-x-auto pb-3">
      {ordered.map(([columnName, columnMatches]) => (
        <div key={columnName} className="w-60 shrink-0 space-y-3">
          <p className="font-mono text-[11px] uppercase tracking-widest text-arena-cyan">{columnName}</p>
          {columnMatches.map((match) => (
            <Link
              key={match.id}
              to={`/matches/${match.id}`}
              className="block rounded-xl border border-arena-line bg-arena-panel p-3 transition hover:border-arena-cyan/60"
            >
              <div className="mb-2 flex items-center justify-between text-[10px] uppercase tracking-wider text-arena-muted">
                <span>{match.byeTeamId ? 'Bye' : `Match ${match.matchOrder}`}</span>
                <span>{formatDate(match.scheduledAt, 'MMM d HH:mm')}</span>
              </div>
              <div className="space-y-1.5">
                <TeamRow name={label(match.teamAId)} winner={match.winnerTeamId === match.teamAId} />
                <TeamRow name={label(match.teamBId)} winner={match.winnerTeamId === match.teamBId} />
              </div>
            </Link>
          ))}
        </div>
      ))}
    </div>
  )
}

function TeamRow({ name, winner }: { name: string; winner: boolean }) {
  return (
    <div className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-sm ${winner ? 'bg-arena-lime/10 text-arena-lime' : 'bg-arena-elevated text-slate-300'}`}>
      <span className="truncate">{name}</span>
      {winner ? <Sword size={13} /> : null}
    </div>
  )
}
