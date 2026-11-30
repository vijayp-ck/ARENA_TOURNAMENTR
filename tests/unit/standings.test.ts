import { describe, expect, it } from 'vitest'
import { calculateStandings, rankStandings } from '@/modules/standings/standings'
import type { StandingMatch } from '@/modules/tournament'

const participants = [
  { id: 'a', name: 'Alpha', groupId: 'Group A' },
  { id: 'b', name: 'Bravo', groupId: 'Group A' },
  { id: 'c', name: 'Charlie', groupId: 'Group B' },
  { id: 'd', name: 'Delta', groupId: 'Group B' },
]

const matches: StandingMatch[] = [
  { teamAId: 'a', teamBId: 'b', teamAScore: 2, teamBScore: 0, winnerTeamId: 'a', resultStatus: 'verified' },
  { teamAId: 'c', teamBId: 'd', teamAScore: 1, teamBScore: 1, winnerTeamId: null, resultStatus: 'verified' },
  { teamAId: 'b', teamBId: 'a', teamAScore: 0, teamBScore: 0, winnerTeamId: null, resultStatus: 'pending' },
]

describe('standings', () => {
  it('calculates points, streaks, and score difference', () => {
    const standings = calculateStandings(participants, matches)
    const alpha = standings.find((row) => row.entityId === 'a')
    const bravo = standings.find((row) => row.entityId === 'b')
    expect(alpha?.points).toBe(3)
    expect(alpha?.wins).toBe(1)
    expect(alpha?.streak).toBe('W')
    expect(bravo?.losses).toBe(1)
    expect(bravo?.scoreDifference).toBe(-2)
  })

  it('does not count pending results', () => {
    const standings = calculateStandings(participants, matches)
    expect(standings.find((row) => row.entityId === 'a')?.played).toBe(1)
    expect(standings.find((row) => row.entityId === 'b')?.played).toBe(1)
  })

  it('ranks groups independently', () => {
    const standings = calculateStandings(participants, matches)
    expect(standings.map((row) => row.entityId)).toEqual(['a', 'b', 'c', 'd'])
    const reordered = rankStandings([...standings].reverse())
    expect(reordered.map((row) => row.entityId)).toEqual(['a', 'b', 'c', 'd'])
  })
})
