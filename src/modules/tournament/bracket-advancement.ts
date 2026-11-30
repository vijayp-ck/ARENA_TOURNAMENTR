import type { FixtureMatch, FixtureResult } from './tournament-types'

export type AdvancementOutcome = {
  matches: FixtureMatch[]
  errors: string[]
  warnings: string[]
}

export function applyFixtureResult(
  matches: readonly FixtureMatch[],
  result: FixtureResult,
): AdvancementOutcome {
  const errors: string[] = []
  const warnings: string[] = []
  const index = matches.findIndex((match) => match.id === result.matchId)

  if (index === -1) {
    return { matches: [...matches], errors: [`Match not found: ${result.matchId}`], warnings }
  }

  const match = matches[index]
  if (!match) {
    return { matches: [...matches], errors: [`Match not found: ${result.matchId}`], warnings }
  }

  if (result.teamAScore < 0 || result.teamBScore < 0) {
    errors.push('Scores cannot be negative.')
  }
  if (result.winnerTeamId !== null) {
    if (result.winnerTeamId !== match.teamAId && result.winnerTeamId !== match.teamBId) {
      errors.push('Winner must be one of the two participants.')
    }
    if (result.teamAScore > result.teamBScore && result.winnerTeamId !== match.teamAId) {
      errors.push('Score and winner disagree.')
    }
    if (result.teamBScore > result.teamAScore && result.winnerTeamId !== match.teamBId) {
      errors.push('Score and winner disagree.')
    }
    if (result.teamAScore === result.teamBScore && result.winnerTeamId !== null) {
      warnings.push('Draw recorded with a winner; check tournament tie-breaker rules.')
    }
  }

  if (match.byeTeamId && match.winnerTeamId !== match.byeTeamId) {
    warnings.push('Match was generated as a bye but has a different winner.')
  }

  if (errors.length > 0) {
    return { matches: [...matches], errors, warnings }
  }

  const next = matches.map((item) => ({ ...item }))
  const target = next[index]
  if (!target) return { matches: next, errors, warnings }

  target.winnerTeamId = result.winnerTeamId ?? undefined

  const winner = result.winnerTeamId
  const loser =
    winner === match.teamAId
      ? match.teamBId
      : winner === match.teamBId
        ? match.teamAId
        : null

  if (winner && target.nextWinnerMatchId) {
    placeTeam(next, target.nextWinnerMatchId, winner, 'teamAId')
  }
  if (loser && target.nextLoserMatchId) {
    placeTeam(next, target.nextLoserMatchId, loser, 'teamBId')
  }

  return { matches: next, errors, warnings }
}

export function applyWalkover(
  matches: readonly FixtureMatch[],
  matchId: string,
  winnerTeamId: string,
): AdvancementOutcome {
  return applyFixtureResult(matches, {
    matchId,
    teamAScore: 0,
    teamBScore: 0,
    winnerTeamId,
    status: 'verified',
  })
}

function placeTeam(
  matches: FixtureMatch[],
  targetId: string,
  teamId: string,
  preferredSlot: 'teamAId' | 'teamBId',
): void {
  const target = matches.find((match) => match.id === targetId)
  if (!target) return

  const preferred = target[preferredSlot]
  const fallbackSlot = preferredSlot === 'teamAId' ? 'teamBId' : 'teamAId'
  const fallback = target[fallbackSlot]

  if (!preferred) {
    target[preferredSlot] = teamId
    return
  }
  if (!fallback) {
    target[fallbackSlot] = teamId
    return
  }
  if (target[preferredSlot] === teamId || target[fallbackSlot] === teamId) return
}
