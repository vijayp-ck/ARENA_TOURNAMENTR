import { describe, expect, it } from 'vitest'
import {
  applyFixtureResult,
  generateDoubleElimination,
  generateGroupStageKnockout,
  generateRoundRobin,
  generateSingleElimination,
  validateFixtureRequest,
  type FixtureTeam,
} from '@/modules/tournament'

const teams: FixtureTeam[] = Array.from({ length: 8 }, (_, index) => ({
  id: `team-${index + 1}`,
  name: `Team ${index + 1}`,
  seed: index + 1,
}))

describe('fixture validation', () => {
  it('rejects duplicate ids', () => {
    const result = validateFixtureRequest(
      [
        { id: 'a', name: 'A' },
        { id: 'a', name: 'Duplicate' },
      ],
      { tournamentId: 'test', format: 'single_elimination' },
    )
    expect(result.valid).toBe(false)
    expect(result.errors.join()).toContain('Duplicate participant id')
  })

  it('rejects too few teams for group stage', () => {
    const result = validateFixtureRequest(teams.slice(0, 2), {
      tournamentId: 'test',
      format: 'group_stage_knockout',
      groupCount: 2,
    })
    expect(result.valid).toBe(false)
  })
})

describe('single elimination', () => {
  it('creates a complete bracket for eight teams', () => {
    const result = generateSingleElimination(teams, {
      tournamentId: 'cup',
      format: 'single_elimination',
    })
    expect(result.matches).toHaveLength(7)
    expect(new Set(result.matches.map((match) => match.id)).size).toBe(7)
    expect(result.matches.filter((match) => match.stage === 'grand_final')).toHaveLength(1)
    expect(result.matches.at(-1)?.roundLabel).toBe('Grand Final')
  })

  it('gives top seeds byes and never creates empty matches', () => {
    const result = generateSingleElimination(teams.slice(0, 5), {
      tournamentId: 'cup',
      format: 'single_elimination',
    })
    expect(result.matches).toHaveLength(7)
    expect(result.byeTeams).toEqual(['team-1', 'team-2', 'team-3'])
    expect(
      result.matches.every((match) => match.teamAId !== null || match.teamBId !== null),
    ).toBe(true)
  })

  it('adds a third place match when requested', () => {
    const result = generateSingleElimination(teams, {
      tournamentId: 'cup',
      format: 'single_elimination',
      thirdPlaceMatch: true,
    })
    expect(result.matches).toHaveLength(8)
    expect(result.matches.filter((match) => match.stage === 'third_place')).toHaveLength(1)
  })
})

describe('double elimination', () => {
  it('creates winners, losers, and grand final matches', () => {
    const result = generateDoubleElimination(teams, {
      tournamentId: 'cup',
      format: 'double_elimination',
    })
    expect(result.matches.filter((match) => match.stage === 'winners')).toHaveLength(7)
    expect(result.matches.filter((match) => match.stage === 'losers')).toHaveLength(6)
    expect(result.matches.filter((match) => match.stage === 'grand_final')).toHaveLength(1)
    expect(result.matches).toHaveLength(14)
  })

  it('creates a reset match when requested', () => {
    const result = generateDoubleElimination(teams.slice(0, 4), {
      tournamentId: 'cup',
      format: 'double_elimination',
      bracketReset: true,
    })
    expect(result.matches.at(-1)?.roundLabel).toBe('Grand Final Reset')
  })
})

describe('round robin', () => {
  it('creates every pairing once', () => {
    const result = generateRoundRobin(teams, {
      tournamentId: 'league',
      format: 'round_robin',
    })
    expect(result.matches).toHaveLength(28)
    const pairings = result.matches.map((match) => [match.teamAId, match.teamBId].sort().join(':'))
    expect(new Set(pairings).size).toBe(28)
  })

  it('supports home and away fixtures', () => {
    const result = generateRoundRobin(teams.slice(0, 4), {
      tournamentId: 'league',
      format: 'round_robin',
      homeAndAway: true,
    })
    expect(result.matches).toHaveLength(12)
  })

  it('handles odd participant counts with byes', () => {
    const result = generateRoundRobin(teams.slice(0, 5), {
      tournamentId: 'league',
      format: 'round_robin',
    })
    expect(result.matches).toHaveLength(10)
    expect(result.byeTeams).toHaveLength(5)
  })
})

describe('group stage knockout', () => {
  it('creates group fixtures and qualifier placeholders', () => {
    const result = generateGroupStageKnockout(teams, {
      tournamentId: 'worlds',
      format: 'group_stage_knockout',
      groupCount: 2,
      advancePerGroup: 2,
    })
    expect(result.groupIds).toEqual(['Group A', 'Group B'])
    expect(result.matches.filter((match) => match.stage === 'group_stage')).toHaveLength(12)
    expect(
      result.matches.some((match) => match.teamAId?.startsWith('qualifier:')),
    ).toBe(true)
  })
})

describe('bracket advancement', () => {
  it('advances winner and loser into linked matches', () => {
    const bracket = generateSingleElimination(teams, {
      tournamentId: 'cup',
      format: 'single_elimination',
    })
    const first = bracket.matches[0]
    expect(first).toBeDefined()
    if (!first) return
    const outcome = applyFixtureResult(bracket.matches, {
      matchId: first.id,
      teamAScore: 2,
      teamBScore: 0,
      winnerTeamId: first.teamAId,
      status: 'verified',
    })
    expect(outcome.errors).toEqual([])
    const advanced = outcome.matches.find((match) => match.id === first.nextWinnerMatchId)
    expect(advanced?.teamAId).toBe(first.teamAId)
  })

  it('rejects a winner who is not in the match', () => {
    const bracket = generateSingleElimination(teams, {
      tournamentId: 'cup',
      format: 'single_elimination',
    })
    const first = bracket.matches[0]
    expect(first).toBeDefined()
    if (!first) return
    const outcome = applyFixtureResult(bracket.matches, {
      matchId: first.id,
      teamAScore: 2,
      teamBScore: 0,
      winnerTeamId: 'intruder',
      status: 'verified',
    })
    expect(outcome.errors.length).toBeGreaterThan(0)
  })
})
