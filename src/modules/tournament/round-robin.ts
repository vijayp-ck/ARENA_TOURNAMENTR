import { createFixtureMatch, scheduledAtFor, seedTeams } from './fixture-helpers'
import { validateFixtureRequest } from './fixture-validation'
import type {
  FixtureGenerationResult,
  FixtureMatch,
  FixtureOptions,
  FixtureTeam,
} from './tournament-types'

export function generateRoundRobin(
  teams: readonly FixtureTeam[],
  options: FixtureOptions,
): FixtureGenerationResult {
  const validation = validateFixtureRequest(teams, options)
  if (!validation.valid) {
    return { matches: [], groupIds: [], byeTeams: [], warnings: validation.errors }
  }

  const sorted = seedTeams(teams)
  const hasBye = sorted.length % 2 === 1
  const rotating: (FixtureTeam | null)[] = hasBye ? [...sorted, null] : [...sorted]
  const totalRounds = rotating.length - 1
  const prefix = options.idPrefix ?? `${options.tournamentId}-rr`
  const matches: FixtureMatch[] = []
  const byeTeams = new Set<string>()

  for (let round = 0; round < totalRounds; round += 1) {
    for (let index = 0; index < rotating.length / 2; index += 1) {
      const first = rotating[index] ?? null
      const second = rotating[rotating.length - 1 - index] ?? null
      if (!first || !second) {
        const byeTeam = first ?? second
        if (byeTeam) byeTeams.add(byeTeam.id)
        continue
      }

      const base = {
        tournamentId: options.tournamentId,
        stage: 'league' as const,
        round: round + 1,
        order: index + 1,
        bracketPosition: index,
      }

      matches.push(
        createFixtureMatch({
          ...base,
          id: `m-${prefix}-r${round + 1}-m${index + 1}`,
          roundLabel: `Round ${round + 1}`,
          teamAId: first.id,
          teamBId: second.id,
          scheduledAt: scheduledAtFor(options.startTime, round, options.roundDurationMinutes),
        }),
      )

      if (options.homeAndAway) {
        matches.push(
          createFixtureMatch({
            ...base,
            id: `m-${prefix}-r${round + 1}-return-m${index + 1}`,
            roundLabel: `Round ${round + 1} Return`,
            teamAId: second.id,
            teamBId: first.id,
            scheduledAt: scheduledAtFor(
              options.startTime,
              round + totalRounds,
              options.roundDurationMinutes,
            ),
          }),
        )
      }
    }

    const fixed = rotating[0]
    const tail = rotating[rotating.length - 1] ?? null
    const middle = rotating.slice(1, -1)
    rotating.splice(0, rotating.length, fixed ?? null, tail, ...middle)
  }

  return {
    matches,
    groupIds: [],
    byeTeams: [...byeTeams],
    warnings: validation.warnings,
  }
}
