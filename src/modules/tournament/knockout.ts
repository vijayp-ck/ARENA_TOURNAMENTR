import { generateSingleElimination } from './single-elimination'
import type {
  FixtureGenerationResult,
  FixtureMatch,
  FixtureOptions,
  FixtureTeam,
  StandingRow,
} from './tournament-types'

export function generateKnockout(
  teams: readonly FixtureTeam[],
  options: FixtureOptions,
): FixtureGenerationResult {
  const result = generateSingleElimination(teams, {
    ...options,
    format: 'single_elimination',
    idPrefix: options.idPrefix ?? `${options.tournamentId}-ko`,
  })

  return {
    ...result,
    matches: result.matches.map((match) =>
      match.stage === 'winners' ? { ...match, stage: 'knockout' as const } : match,
    ),
  }
}

export function resolveKnockoutQualifiers(
  matches: readonly FixtureMatch[],
  standings: readonly StandingRow[],
): FixtureMatch[] {
  const rankedByGroup = new Map<string, StandingRow[]>()

  for (const row of standings) {
    const groupId = row.groupId ?? 'overall'
    const rows = rankedByGroup.get(groupId) ?? []
    rows.push(row)
    rankedByGroup.set(groupId, rows)
  }

  for (const rows of rankedByGroup.values()) {
    rows.sort(
      (a, b) =>
        b.points - a.points ||
        b.scoreDifference - a.scoreDifference ||
        b.scoreFor - a.scoreFor ||
        a.entityName.localeCompare(b.entityName),
    )
  }

  return matches.map((match) => {
    const teamAId = resolveSlot(match.teamAId, rankedByGroup)
    const teamBId = resolveSlot(match.teamBId, rankedByGroup)
    if (teamAId === match.teamAId && teamBId === match.teamBId) return match
    return { ...match, teamAId, teamBId }
  })
}

function resolveSlot(
  slot: string | null,
  rankedByGroup: Map<string, StandingRow[]>,
): string | null {
  if (!slot || !slot.startsWith('qualifier:')) return slot
  const [, groupId, rankValue] = slot.split(':')
  const rank = Number(rankValue ?? '0')
  const row = rankedByGroup.get(groupId ?? '')?.[rank - 1]
  return row ? row.entityId : null
}
