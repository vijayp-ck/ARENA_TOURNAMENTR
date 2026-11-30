import { generateRoundRobin } from './round-robin'
import { validateFixtureRequest } from './fixture-validation'
import { generateKnockout } from './knockout'
import { seedTeams } from './fixture-helpers'
import type {
  FixtureGenerationResult,
  FixtureMatch,
  FixtureOptions,
  FixtureTeam,
} from './tournament-types'

export function generateGroupStageKnockout(
  teams: readonly FixtureTeam[],
  options: FixtureOptions,
): FixtureGenerationResult {
  const validation = validateFixtureRequest(teams, options)
  if (!validation.valid) {
    return { matches: [], groupIds: [], byeTeams: [], warnings: validation.errors }
  }

  const sorted = seedTeams(teams)
  const groupCount =
    options.groupCount ?? Math.min(4, Math.max(2, Math.floor(sorted.length / 4)))
  const advancePerGroup = options.advancePerGroup ?? 2
  const prefix = options.idPrefix ?? `${options.tournamentId}-gsk`
  const groupIds = Array.from({ length: groupCount }, (_, index) => groupLabel(index))
  const groups = new Map<string, FixtureTeam[]>(
    groupIds.map((groupId) => [groupId, [] as FixtureTeam[]]),
  )

  sorted.forEach((team, index) => {
    const groupId = groupIds[index % groupCount] ?? groupIds[0]
    if (!groupId) return
    groups.get(groupId)?.push({ ...team, groupId })
  })

  const matches: FixtureMatch[] = []
  const byeTeams: string[] = []
  const warnings = [...validation.warnings]

  groupIds.forEach((groupId, index) => {
    const groupTeams = groups.get(groupId) ?? []
    const groupResult = generateRoundRobin(groupTeams, {
      ...options,
      format: 'round_robin',
      groupCount: undefined,
      idPrefix: `${prefix}-g${index + 1}`,
    })
    matches.push(
      ...groupResult.matches.map((match) => ({ ...match, groupId, stage: 'group_stage' as const })),
    )
    byeTeams.push(...groupResult.byeTeams)
    warnings.push(...groupResult.warnings)
  })

  const qualifiers: FixtureTeam[] = []
  groupIds.forEach((groupId) => {
    for (let rank = 1; rank <= advancePerGroup; rank += 1) {
      qualifiers.push({
        id: `qualifier:${groupId}:${rank}`,
        name: `${groupId} Qualifier ${rank}`,
        seed: qualifiers.length + 1,
        groupId,
      })
    }
  })

  const knockoutResult = generateKnockout(qualifiers, {
    ...options,
    format: 'single_elimination',
    idPrefix: `${prefix}-ko`,
  })
  matches.push(...knockoutResult.matches)

  return {
    matches,
    groupIds,
    byeTeams,
    warnings: [...new Set(warnings)],
  }
}

function groupLabel(index: number): string {
  let value = index
  let label = ''
  do {
    label = String.fromCharCode(65 + (value % 26)) + label
    value = Math.floor(value / 26) - 1
  } while (value >= 0)
  return `Group ${label}`
}
