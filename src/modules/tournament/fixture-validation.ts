import type {
  FixtureOptions,
  FixtureTeam,
  FixtureValidationResult,
} from './tournament-types'

const FORMAT_MINIMUMS: Record<FixtureOptions['format'], number> = {
  single_elimination: 2,
  double_elimination: 2,
  round_robin: 2,
  group_stage_knockout: 4,
}

export function validateFixtureRequest(
  teams: readonly FixtureTeam[],
  options: FixtureOptions,
): FixtureValidationResult {
  const errors: string[] = []
  const warnings: string[] = []
  const ids = new Set<string>()

  for (const team of teams) {
    if (!team.id || !team.name) {
      errors.push('Every participant must have an id and a name.')
      continue
    }
    if (ids.has(team.id)) {
      errors.push(`Duplicate participant id: ${team.id}`)
    }
    ids.add(team.id)
  }

  const minimum = options.minTeams ?? FORMAT_MINIMUMS[options.format]
  if (teams.length < minimum) {
    errors.push(`${options.format} requires at least ${minimum} participants.`)
  }
  if (options.maxTeams !== undefined && teams.length > options.maxTeams) {
    errors.push(`${options.format} accepts at most ${options.maxTeams} participants.`)
  }

  if (options.format === 'single_elimination' || options.format === 'double_elimination') {
    if (teams.length > 0 && (teams.length & (teams.length - 1)) !== 0) {
      warnings.push(`${teams.length} participants will receive first-round byes.`)
    }
  }

  if (options.format === 'group_stage_knockout') {
    const groupCount = options.groupCount ?? Math.min(4, Math.max(2, Math.floor(teams.length / 4)))
    if (groupCount < 2) {
      errors.push('Group stage requires at least two groups.')
    } else if (teams.length < groupCount * 2) {
      errors.push(`Group stage requires at least ${groupCount * 2} participants.`)
    }
    const advancePerGroup = options.advancePerGroup ?? 2
    if (advancePerGroup < 1) {
      errors.push('At least one team must qualify from each group.')
    } else if (advancePerGroup * groupCount < 2) {
      errors.push('Knockout stage requires at least two qualifiers.')
    }
  }

  if (options.roundDurationMinutes !== undefined && options.roundDurationMinutes < 1) {
    errors.push('Round duration must be at least one minute.')
  }

  return {
    valid: errors.length === 0,
    errors: [...new Set(errors)],
    warnings: [...new Set(warnings)],
  }
}
