import type {
  StandingInput,
  StandingMatch,
  StandingRules,
  StandingRow,
} from '../tournament/tournament-types'

const DEFAULT_RULES: Required<Pick<StandingRules, 'winPoints' | 'drawPoints' | 'lossPoints'>> = {
  winPoints: 3,
  drawPoints: 1,
  lossPoints: 0,
}

export function calculateStandings(
  participants: readonly StandingInput[],
  matches: readonly StandingMatch[],
  rules: StandingRules = {},
): StandingRow[] {
  const points = { ...DEFAULT_RULES, ...rules }
  const rows = new Map<string, StandingRow>()

  for (const participant of participants) {
    rows.set(participant.id, {
      entityId: participant.id,
      entityName: participant.name,
      ...(participant.groupId ? { groupId: participant.groupId } : {}),
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      points: 0,
      scoreFor: 0,
      scoreAgainst: 0,
      scoreDifference: 0,
      winPercentage: 0,
      streak: '',
    })
  }

  const streaks = new Map<string, string[]>()

  for (const match of matches) {
    if (match.resultStatus && match.resultStatus !== 'verified') continue
    const teamAId = match.teamAId
    const teamBId = match.teamBId
    if (!teamAId || !teamBId) continue
    const teamA = rows.get(teamAId)
    const teamB = rows.get(teamBId)
    if (!teamA || !teamB) continue

    const scoreA = match.teamAScore ?? 0
    const scoreB = match.teamBScore ?? 0
    teamA.played += 1
    teamB.played += 1
    teamA.scoreFor += scoreA
    teamA.scoreAgainst += scoreB
    teamB.scoreFor += scoreB
    teamB.scoreAgainst += scoreA

    if (scoreA === scoreB) {
      teamA.draws += 1
      teamB.draws += 1
      teamA.points += points.drawPoints
      teamB.points += points.drawPoints
      appendStreak(streaks, teamAId, 'D')
      appendStreak(streaks, teamBId, 'D')
    } else {
      const winnerId = match.winnerTeamId ?? (scoreA > scoreB ? teamAId : teamBId)
      const winner = winnerId === teamAId ? teamA : teamB
      const loser = winnerId === teamAId ? teamB : teamA
      winner.wins += 1
      loser.losses += 1
      winner.points += points.winPoints
      loser.points += points.lossPoints
      appendStreak(streaks, winner.entityId, 'W')
      appendStreak(streaks, loser.entityId, 'L')
    }
  }

  const result = [...rows.values()].map((row) => {
    const history = streaks.get(row.entityId) ?? []
    return {
      ...row,
      scoreDifference: row.scoreFor - row.scoreAgainst,
      winPercentage: row.played === 0 ? 0 : Number(((row.wins / row.played) * 100).toFixed(1)),
      streak: history.slice(-5).reverse().join(''),
    }
  })

  return rankStandings(result, rules)
}

export function rankStandings(rows: readonly StandingRow[], rules: StandingRules = {}): StandingRow[] {
  const tieBreakers = rules.tieBreakers ?? [
    'points',
    'score_difference',
    'score_for',
    'wins',
    'name',
  ]

  const groupKeys = [...new Set(rows.map((row) => row.groupId ?? 'overall'))].sort((a, b) =>
    a === 'overall' ? -1 : b === 'overall' ? 1 : a.localeCompare(b),
  )
  const groupOrder = new Map<string, number>(
    groupKeys.map((key, index) => [key, index] as const),
  )

  return [...rows].sort((a, b) => {
    const groupDiff = (groupOrder.get(a.groupId ?? 'overall') ?? 0) - (groupOrder.get(b.groupId ?? 'overall') ?? 0)
    if (groupDiff !== 0) return groupDiff

    for (const tieBreaker of tieBreakers) {
      const comparison = compareTieBreaker(a, b, tieBreaker)
      if (comparison !== 0) return comparison
    }
    return a.entityName.localeCompare(b.entityName)
  })
}

function compareTieBreaker(a: StandingRow, b: StandingRow, tieBreaker: string): number {
  switch (tieBreaker) {
    case 'points':
      return b.points - a.points
    case 'score_difference':
      return b.scoreDifference - a.scoreDifference
    case 'score_for':
    case 'kills':
      return b.scoreFor - a.scoreFor
    case 'score_against':
      return a.scoreAgainst - b.scoreAgainst
    case 'wins':
      return b.wins - a.wins
    case 'losses':
      return a.losses - b.losses
    case 'win_percentage':
      return b.winPercentage - a.winPercentage
    case 'head_to_head':
      return b.scoreDifference - a.scoreDifference
    case 'name':
      return a.entityName.localeCompare(b.entityName)
    default:
      return 0
  }
}

function appendStreak(streaks: Map<string, string[]>, id: string, value: string): void {
  const history = streaks.get(id) ?? []
  history.push(value)
  streaks.set(id, history.slice(-10))
}
