import {
  buildBracketEntries,
  createFixtureMatch,
  roundLabelFor,
  scheduledAtFor,
} from './fixture-helpers'
import { validateFixtureRequest } from './fixture-validation'
import type {
  FixtureGenerationResult,
  FixtureMatch,
  FixtureOptions,
  FixtureTeam,
} from './tournament-types'

export function generateSingleElimination(
  teams: readonly FixtureTeam[],
  options: FixtureOptions,
): FixtureGenerationResult {
  const validation = validateFixtureRequest(teams, options)
  if (!validation.valid) {
    return { matches: [], groupIds: [], byeTeams: [], warnings: validation.errors }
  }

  const { entries, byeTeams, bracketSize } = buildBracketEntries(teams)
  const totalRounds = Math.log2(bracketSize)
  const prefix = options.idPrefix ?? `${options.tournamentId}-se`
  const matchId = (round: number, number: number) => `m-${prefix}-r${round}-m${number}`
  const matches: FixtureMatch[] = []

  let currentIds: (string | null)[] = entries

  for (let round = 1; round <= totalRounds; round += 1) {
    const nextIds: (string | null)[] = []
    const matchCount = 2 ** (totalRounds - round)

    for (let index = 0; index < matchCount; index += 1) {
      const teamAId = currentIds[index * 2] ?? null
      const teamBId = currentIds[index * 2 + 1] ?? null
      const byeTeamId = teamAId && !teamBId ? teamAId : !teamAId && teamBId ? teamBId : undefined
      const nextMatchNumber = Math.floor(index / 2) + 1

      matches.push(
        createFixtureMatch({
          id: matchId(round, index + 1),
          tournamentId: options.tournamentId,
          stage: round === totalRounds ? 'grand_final' : 'winners',
          round,
          roundLabel: roundLabelFor(round, totalRounds),
          order: index + 1,
          bracketPosition: index,
          teamAId,
          teamBId,
          ...(byeTeamId ? { byeTeamId, winnerTeamId: byeTeamId } : {}),
          ...(round < totalRounds ? { nextWinnerMatchId: matchId(round + 1, nextMatchNumber) } : {}),
          scheduledAt: scheduledAtFor(options.startTime, round - 1, options.roundDurationMinutes),
        }),
      )
      nextIds.push(byeTeamId ?? null)
    }

    currentIds = nextIds
  }

  if (options.thirdPlaceMatch && totalRounds >= 2) {
    const thirdPlaceId = `m-${prefix}-third`
    const semiFinals = matches.filter((match) => match.round === totalRounds - 1)
    for (const match of semiFinals) {
      match.nextLoserMatchId = thirdPlaceId
    }
    matches.push(
      createFixtureMatch({
        id: thirdPlaceId,
        tournamentId: options.tournamentId,
        stage: 'third_place',
        round: totalRounds + 1,
        roundLabel: 'Third Place',
        order: 1,
        teamAId: null,
        teamBId: null,
        scheduledAt: scheduledAtFor(options.startTime, totalRounds, options.roundDurationMinutes),
      }),
    )
  }

  return {
    matches,
    groupIds: [],
    byeTeams,
    warnings: validation.warnings,
  }
}
