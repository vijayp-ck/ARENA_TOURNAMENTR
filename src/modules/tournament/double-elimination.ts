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

export function generateDoubleElimination(
  teams: readonly FixtureTeam[],
  options: FixtureOptions,
): FixtureGenerationResult {
  const validation = validateFixtureRequest(teams, options)
  if (!validation.valid) {
    return { matches: [], groupIds: [], byeTeams: [], warnings: validation.errors }
  }

  const { entries, byeTeams, bracketSize } = buildBracketEntries(teams)
  const totalRounds = Math.log2(bracketSize)
  const prefix = options.idPrefix ?? `${options.tournamentId}-de`
  const winnersId = (round: number, number: number) => `m-${prefix}-w-r${round}-m${number}`
  const losersId = (round: number, number: number) => `m-${prefix}-l-r${round}-m${number}`
  const grandFinalId = `m-${prefix}-gf`
  const resetId = `m-${prefix}-gf-reset`
  const matches: FixtureMatch[] = []

  let winnersCurrent: (string | null)[] = entries
  for (let round = 1; round <= totalRounds; round += 1) {
    const matchCount = 2 ** (totalRounds - round)
    const nextIds: (string | null)[] = []
    for (let index = 0; index < matchCount; index += 1) {
      const teamAId = winnersCurrent[index * 2] ?? null
      const teamBId = winnersCurrent[index * 2 + 1] ?? null
      const byeTeamId = teamAId && !teamBId ? teamAId : !teamAId && teamBId ? teamBId : undefined
      const nextMatchId =
        round < totalRounds ? winnersId(round + 1, Math.floor(index / 2) + 1) : undefined
      matches.push(
        createFixtureMatch({
          id: winnersId(round, index + 1),
          tournamentId: options.tournamentId,
          stage: 'winners',
          round,
          roundLabel: round === totalRounds ? 'Winners Final' : roundLabelFor(round, totalRounds),
          order: index + 1,
          bracketPosition: index,
          teamAId,
          teamBId,
          ...(byeTeamId ? { byeTeamId, winnerTeamId: byeTeamId } : {}),
          ...(nextMatchId ? { nextWinnerMatchId: nextMatchId } : {}),
          scheduledAt: scheduledAtFor(options.startTime, round - 1, options.roundDurationMinutes),
        }),
      )
      nextIds.push(byeTeamId ?? null)
    }
    winnersCurrent = nextIds
  }

  const winnersFinal = matches.find((match) => match.id === winnersId(totalRounds, 1))
  let previousLoserRoundWinners: string[] = []
  let loserRound = 1

  const pairSources = (sourceMatchIds: string[]): string[] => {
    const created: string[] = []
    const pairCount = Math.floor(sourceMatchIds.length / 2)
    for (let index = 0; index < pairCount; index += 1) {
      const firstSourceId = sourceMatchIds[index * 2]
      const secondSourceId = sourceMatchIds[index * 2 + 1]
      const id = losersId(loserRound, index + 1)
      created.push(id)
      matches.push(
        createFixtureMatch({
          id,
          tournamentId: options.tournamentId,
          stage: 'losers',
          round: totalRounds + loserRound,
          roundLabel: loserRound === 1 ? 'Losers Round 1' : `Losers Round ${loserRound}`,
          order: index + 1,
          bracketPosition: index,
          teamAId: null,
          teamBId: null,
          scheduledAt: scheduledAtFor(
            options.startTime,
            totalRounds + loserRound - 1,
            options.roundDurationMinutes,
          ),
        }),
      )
      if (firstSourceId) {
        const source = matches.find((match) => match.id === firstSourceId)
        if (source) source.nextLoserMatchId = id
      }
      if (secondSourceId) {
        const source = matches.find((match) => match.id === secondSourceId)
        if (source) source.nextLoserMatchId = id
      }
    }
    loserRound += 1
    return created
  }

  const crossPairSources = (loserWinners: string[], winnerRoundSourceIds: string[]): string[] => {
    const created: string[] = []
    const pairCount = Math.max(loserWinners.length, winnerRoundSourceIds.length)
    for (let index = 0; index < pairCount; index += 1) {
      const id = losersId(loserRound, index + 1)
      created.push(id)
      matches.push(
        createFixtureMatch({
          id,
          tournamentId: options.tournamentId,
          stage: 'losers',
          round: totalRounds + loserRound,
          roundLabel: loserRound === 1 ? 'Losers Round 1' : `Losers Round ${loserRound}`,
          order: index + 1,
          bracketPosition: index,
          teamAId: null,
          teamBId: null,
          scheduledAt: scheduledAtFor(
            options.startTime,
            totalRounds + loserRound - 1,
            options.roundDurationMinutes,
          ),
        }),
      )
      const previousId = loserWinners[index]
      if (previousId) {
        const previous = matches.find((match) => match.id === previousId)
        if (previous) previous.nextWinnerMatchId = id
      }
      const sourceId = winnerRoundSourceIds[index]
      if (sourceId) {
        const source = matches.find((match) => match.id === sourceId)
        if (source) source.nextLoserMatchId = id
      }
    }
    loserRound += 1
    return created
  }

  const firstRoundLosers = matches
    .filter((match) => match.round === 1 && match.stage === 'winners')
    .map((match) => match.id)
  if (firstRoundLosers.length >= 2) {
    previousLoserRoundWinners = pairSources(firstRoundLosers)
  }

  for (let round = 2; round < totalRounds; round += 1) {
    const roundLosers = matches
      .filter((match) => match.round === round && match.stage === 'winners')
      .map((match) => match.id)
    if (roundLosers.length === 0) continue
    previousLoserRoundWinners =
      previousLoserRoundWinners.length === 0
        ? pairSources(roundLosers)
        : crossPairSources(previousLoserRoundWinners, roundLosers)
  }

  if (previousLoserRoundWinners.length > 1) {
    previousLoserRoundWinners = pairSources(previousLoserRoundWinners)
  }

  let lowerBracketFinalId: string | undefined
  if (previousLoserRoundWinners.length > 0) {
    lowerBracketFinalId = losersId(loserRound, 1)
    const previousId = previousLoserRoundWinners[0]
    if (previousId) {
      const previous = matches.find((match) => match.id === previousId)
      if (previous) previous.nextWinnerMatchId = lowerBracketFinalId
    }
    matches.push(
      createFixtureMatch({
        id: lowerBracketFinalId,
        tournamentId: options.tournamentId,
        stage: 'losers',
        round: totalRounds + loserRound,
        roundLabel: 'Losers Final',
        order: 1,
        bracketPosition: 0,
        teamAId: null,
        teamBId: null,
        scheduledAt: scheduledAtFor(
          options.startTime,
          totalRounds + loserRound - 1,
          options.roundDurationMinutes,
        ),
      }),
    )
    if (winnersFinal) winnersFinal.nextLoserMatchId = lowerBracketFinalId
  }

  matches.push(
    createFixtureMatch({
      id: grandFinalId,
      tournamentId: options.tournamentId,
      stage: 'grand_final',
      round: totalRounds + 1,
      roundLabel: 'Grand Final',
      order: 1,
      bracketPosition: 0,
      teamAId: null,
      teamBId: null,
      scheduledAt: scheduledAtFor(
        options.startTime,
        totalRounds + loserRound,
        options.roundDurationMinutes,
      ),
    }),
  )
  if (winnersFinal) winnersFinal.nextWinnerMatchId = grandFinalId
  if (lowerBracketFinalId) {
    const lowerFinal = matches.find((match) => match.id === lowerBracketFinalId)
    if (lowerFinal) lowerFinal.nextWinnerMatchId = grandFinalId
  }

  if (options.bracketReset) {
    const grandFinal = matches.find((match) => match.id === grandFinalId)
    if (grandFinal) grandFinal.nextLoserMatchId = resetId
    matches.push(
      createFixtureMatch({
        id: resetId,
        tournamentId: options.tournamentId,
        stage: 'grand_final',
        round: totalRounds + 2,
        roundLabel: 'Grand Final Reset',
        order: 1,
        bracketPosition: 0,
        teamAId: null,
        teamBId: null,
        scheduledAt: scheduledAtFor(
          options.startTime,
          totalRounds + loserRound + 1,
          options.roundDurationMinutes,
        ),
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
