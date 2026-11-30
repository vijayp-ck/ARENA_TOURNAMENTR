import type { FixtureMatch, FixtureStage, FixtureTeam } from './tournament-types'

export function nextPowerOfTwo(value: number): number {
  if (value <= 1) return 1
  let result = 1
  while (result < value) result *= 2
  return result
}

export function seedTeams(teams: readonly FixtureTeam[]): FixtureTeam[] {
  const withSeeds = teams.filter((team) => typeof team.seed === 'number')
  if (withSeeds.length === teams.length) {
    return [...teams].sort((a, b) => (a.seed ?? 0) - (b.seed ?? 0) || a.name.localeCompare(b.name))
  }
  return [...teams].sort((a, b) => a.name.localeCompare(b.name))
}

export function buildBracketEntries(teams: readonly FixtureTeam[]): {
  entries: (string | null)[]
  byeTeams: string[]
  bracketSize: number
} {
  const sorted = seedTeams(teams)
  const bracketSize = nextPowerOfTwo(sorted.length)
  const byeCount = bracketSize - sorted.length
  const byeTeams = sorted.slice(0, byeCount).map((team) => team.id)
  const playingTeams = sorted.slice(byeCount)
  const entries: (string | null)[] = []

  for (let index = 0; index < byeCount; index += 1) {
    entries.push(byeTeams[index] ?? null, null)
  }
  for (const team of playingTeams) {
    entries.push(team.id)
  }

  return { entries, byeTeams, bracketSize }
}

export function roundLabelFor(round: number, totalRounds: number): string {
  if (round === totalRounds) return 'Grand Final'
  if (round === totalRounds - 1) return 'Semi Final'
  if (round === totalRounds - 2) return 'Quarter Final'
  const remaining = 2 ** (totalRounds - round + 1)
  return `Round of ${remaining}`
}

export function scheduledAtFor(
  startTime: string | undefined,
  roundIndex: number,
  durationMinutes: number | undefined,
): string | undefined {
  if (!startTime) return undefined
  const base = new Date(startTime)
  if (Number.isNaN(base.getTime())) return undefined
  const duration = durationMinutes ?? 45
  base.setTime(base.getTime() + roundIndex * duration * 60_000)
  return base.toISOString()
}

export function createFixtureMatch(input: {
  id: string
  tournamentId: string
  stage: FixtureStage
  round: number
  roundLabel: string
  order: number
  teamAId?: string | null
  teamBId?: string | null
  byeTeamId?: string
  bracketPosition?: number
  groupId?: string
  scheduledAt?: string
  winnerTeamId?: string
  nextWinnerMatchId?: string
  nextLoserMatchId?: string
}): FixtureMatch {
  return {
    id: input.id,
    tournamentId: input.tournamentId,
    stage: input.stage,
    round: input.round,
    roundLabel: input.roundLabel,
    order: input.order,
    teamAId: input.teamAId ?? null,
    teamBId: input.teamBId ?? null,
    ...(input.byeTeamId ? { byeTeamId: input.byeTeamId } : {}),
    ...(input.bracketPosition !== undefined ? { bracketPosition: input.bracketPosition } : {}),
    ...(input.groupId ? { groupId: input.groupId } : {}),
    ...(input.scheduledAt ? { scheduledAt: input.scheduledAt } : {}),
    ...(input.winnerTeamId ? { winnerTeamId: input.winnerTeamId } : {}),
    ...(input.nextWinnerMatchId ? { nextWinnerMatchId: input.nextWinnerMatchId } : {}),
    ...(input.nextLoserMatchId ? { nextLoserMatchId: input.nextLoserMatchId } : {}),
  }
}
