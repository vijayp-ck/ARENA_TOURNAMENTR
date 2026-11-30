import { useEntityLookups } from '@/hooks/useArena'
import { DataTable, type DataTableColumn } from '@/components/ui'
import type { Scorecard } from '@/types/domain'

export function ScorecardTable({ scorecards }: { scorecards: Scorecard[] }) {
  const lookups = useEntityLookups()
  const keys = [...new Set(scorecards.flatMap((card) => Object.keys(card.values)))].sort()
  const columns: DataTableColumn<Scorecard>[] = [
    {
      key: 'entity',
      header: 'Entity',
      render: (card) =>
        card.playerId
          ? (lookups.player(card.playerId)?.displayName ?? card.playerId)
          : (lookups.team(card.teamId)?.name ?? card.teamId ?? 'Unknown'),
    },
    { key: 'match', header: 'Match', render: (card) => <span className="font-mono text-xs">{card.matchId}</span> },
    ...keys.map((key) => ({
      key,
      header: key.replaceAll('_', ' '),
      render: (card: Scorecard) => <span className="font-mono text-arena-lime">{card.values[key] ?? 0}</span>,
    })),
  ]
  return <DataTable rows={scorecards} columns={columns} emptyMessage="No scorecards recorded for this match." />
}
