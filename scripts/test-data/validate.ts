import Module, { createRequire } from 'node:module'
import path from 'node:path'
import {
  generateDoubleElimination,
  generateGroupStageKnockout,
  generateRoundRobin,
  generateSingleElimination,
  validateFixtureRequest,
  type FixtureGenerationResult,
  type FixtureMatch,
  type FixtureOptions,
  type FixtureTeam,
  type TournamentFormat,
} from '../../src/modules/tournament'
import type {
  DatabaseSnapshot,
  Tournament,
  UserRole,
} from '../../src/types/domain'

type ResolverModule = typeof Module & {
  _resolveFilename: (
    request: string,
    parent: unknown,
    isMain: boolean,
    options?: unknown,
  ) => string
}

type SyntheticModule = {
  DEMO_ACCOUNTS: readonly { email: string; role: UserRole }[]
  createSyntheticSnapshot: () => DatabaseSnapshot
  fixtureTeamsFromSnapshot: (snapshot: DatabaseSnapshot) => FixtureTeam[]
  fixtureOptionsFromTournament: (tournament: Tournament) => FixtureOptions
}

type Failure = { check: string; message: string }
type CollectionName = keyof DatabaseSnapshot
type Generator = (teams: readonly FixtureTeam[], options: FixtureOptions) => FixtureGenerationResult

const root = process.cwd()

const EXPECTED_ROLES: readonly UserRole[] = [
  'super_admin',
  'tournament_admin',
  'match_official',
  'team_manager',
  'player',
  'public',
]

const EXPECTED_FORMATS: readonly TournamentFormat[] = [
  'single_elimination',
  'double_elimination',
  'round_robin',
  'group_stage_knockout',
]

const FIXTURES: readonly { format: TournamentFormat; generator: Generator }[] = [
  { format: 'single_elimination', generator: generateSingleElimination },
  { format: 'double_elimination', generator: generateDoubleElimination },
  { format: 'round_robin', generator: generateRoundRobin },
  { format: 'group_stage_knockout', generator: generateGroupStageKnockout },
]

function loadSyntheticModule(): SyntheticModule {
  const resolver = Module as ResolverModule
  const original = resolver._resolveFilename
  const requireFromScript = createRequire(import.meta.url)

  resolver._resolveFilename = function patchedResolve(
    request: string,
    parent: unknown,
    isMain: boolean,
    options?: unknown,
  ): string {
    const resolved = request.startsWith('@/')
      ? path.join(root, 'src', request.slice(2))
      : request
    return original.call(this, resolved, parent, isMain, options)
  }

  try {
    return requireFromScript(path.join(root, 'src', 'data', 'synthetic.ts')) as SyntheticModule
  } finally {
    resolver._resolveFilename = original
  }
}

function addFailure(failures: Failure[], check: string, message: string): void {
  failures.push({ check, message })
}

function checkSnapshotDeterminism(
  synthetic: SyntheticModule,
  failures: Failure[],
): DatabaseSnapshot {
  const first = synthetic.createSyntheticSnapshot()
  const second = synthetic.createSyntheticSnapshot()
  if (JSON.stringify(first) !== JSON.stringify(second)) {
    addFailure(
      failures,
      'snapshot-determinism',
      'createSyntheticSnapshot() returned different data on consecutive calls.',
    )
  }
  return first
}

function checkUniqueIds(snapshot: DatabaseSnapshot, failures: Failure[]): void {
  for (const name of Object.keys(snapshot) as CollectionName[]) {
    const collection = snapshot[name] as readonly { id?: unknown }[]
    const seen = new Set<string>()
    collection.forEach((item: { id?: unknown }, index: number): void => {
      if (typeof item.id !== 'string' || item.id === '') {
        addFailure(failures, 'unique-ids', `${name}[${index}] has a missing or invalid id.`)
        return
      }
      if (seen.has(item.id)) {
        addFailure(failures, 'unique-ids', `${name}[${index}] repeats id '${item.id}'.`)
        return
      }
      seen.add(item.id)
    })
  }
}

function checkIdentities(
  snapshot: DatabaseSnapshot,
  accounts: SyntheticModule['DEMO_ACCOUNTS'],
  failures: Failure[],
): void {
  const identities: { label: string; email: string }[] = []
  snapshot.users.forEach((user, index) => {
    identities.push({ label: `users[${index}].email`, email: user.email })
  })
  snapshot.players.forEach((player, index) => {
    if (player.email !== undefined) {
      identities.push({ label: `players[${index}].email`, email: player.email })
    }
  })
  accounts.forEach((account, index) => {
    identities.push({ label: `DEMO_ACCOUNTS[${index}].email`, email: account.email })
  })

  for (const identity of identities) {
    if (!/^[^@\s]+@example\.com$/.test(identity.email)) {
      addFailure(
        failures,
        'identities',
        `${identity.label} must be a synthetic @example.com identity, received '${identity.email}'.`,
      )
    }
  }
}

function checkExactRoles(snapshot: DatabaseSnapshot, failures: Failure[]): void {
  const roles = new Set<UserRole>(snapshot.users.map((user) => user.role))
  for (const role of roles) {
    if (!EXPECTED_ROLES.includes(role)) {
      addFailure(failures, 'roles', `Unexpected role '${role}'.`)
    }
  }
  for (const role of EXPECTED_ROLES) {
    if (!roles.has(role)) {
      addFailure(failures, 'roles', `Missing required role '${role}'.`)
    }
  }
  if (roles.size !== EXPECTED_ROLES.length) {
    addFailure(
      failures,
      'roles',
      `Expected exactly ${EXPECTED_ROLES.length} roles, found ${roles.size}.`,
    )
  }
}

function checkExactFormats(snapshot: DatabaseSnapshot, failures: Failure[]): void {
  const formats = new Set<TournamentFormat>(
    snapshot.tournaments.map((tournament) => tournament.format),
  )
  for (const format of formats) {
    if (!EXPECTED_FORMATS.includes(format)) {
      addFailure(failures, 'formats', `Unexpected tournament format '${format}'.`)
    }
  }
  for (const format of EXPECTED_FORMATS) {
    if (!formats.has(format)) {
      addFailure(failures, 'formats', `Missing required tournament format '${format}'.`)
    }
  }
  if (formats.size !== EXPECTED_FORMATS.length) {
    addFailure(
      failures,
      'formats',
      `Expected exactly ${EXPECTED_FORMATS.length} formats, found ${formats.size}.`,
    )
  }
}

function idsOf<T extends { id: string }>(items: readonly T[]): Set<string> {
  return new Set(items.map((item) => item.id))
}

function checkReference(
  failures: Failure[],
  label: string,
  value: string | null | undefined,
  ids: ReadonlySet<string>,
  options?: { allowQualifier?: boolean },
): void {
  if (value === null || value === undefined || value === '') return
  if (ids.has(value)) return
  if (options?.allowQualifier === true && value.startsWith('qualifier:')) return
  addFailure(failures, 'referential-integrity', `${label} refers to missing id '${value}'.`)
}

function checkReferences(
  failures: Failure[],
  label: string,
  values: readonly (string | null | undefined)[],
  ids: ReadonlySet<string>,
  options?: { allowQualifier?: boolean },
): void {
  values.forEach((value, index) => {
    checkReference(failures, `${label}[${index}]`, value, ids, options)
  })
}

function checkReferentialIntegrity(snapshot: DatabaseSnapshot, failures: Failure[]): void {
  const userIds = idsOf(snapshot.users)
  const gameIds = idsOf(snapshot.games)
  const teamIds = idsOf(snapshot.teams)
  const playerIds = idsOf(snapshot.players)
  const tournamentIds = idsOf(snapshot.tournaments)
  const matchIds = idsOf(snapshot.matches)
  const allIds = new Set<string>(
    [
      ...snapshot.users,
      ...snapshot.games,
      ...snapshot.teams,
      ...snapshot.players,
      ...snapshot.tournaments,
      ...snapshot.registrations,
      ...snapshot.matches,
      ...snapshot.results,
      ...snapshot.scorecards,
      ...snapshot.auditLogs,
      ...snapshot.notifications,
    ].map((item) => item.id),
  )

  snapshot.users.forEach((user, index) => {
    checkReferences(failures, `users[${index}].teamIds`, user.teamIds, teamIds)
  })

  snapshot.games.forEach((game, gameIndex) => {
    game.statistics.forEach((statistic, statisticIndex) => {
      checkReference(
        failures,
        `games[${gameIndex}].statistics[${statisticIndex}].gameId`,
        statistic.gameId,
        gameIds,
      )
    })
  })

  snapshot.teams.forEach((team, index) => {
    checkReference(failures, `teams[${index}].captainId`, team.captainId, userIds)
    checkReferences(failures, `teams[${index}].gameIds`, team.gameIds, gameIds)
  })

  snapshot.players.forEach((player, index) => {
    checkReference(failures, `players[${index}].userId`, player.userId, userIds)
    checkReference(failures, `players[${index}].teamId`, player.teamId, teamIds)
    checkReferences(failures, `players[${index}].gameIds`, player.gameIds, gameIds)
  })

  snapshot.tournaments.forEach((tournament, index) => {
    checkReference(failures, `tournaments[${index}].gameId`, tournament.gameId, gameIds)
    checkReference(failures, `tournaments[${index}].createdBy`, tournament.createdBy, userIds)
  })

  snapshot.registrations.forEach((registration, index) => {
    checkReference(
      failures,
      `registrations[${index}].tournamentId`,
      registration.tournamentId,
      tournamentIds,
    )
    checkReference(
      failures,
      `registrations[${index}].teamId`,
      registration.teamId,
      teamIds,
    )
    checkReference(
      failures,
      `registrations[${index}].playerId`,
      registration.playerId,
      playerIds,
    )
    checkReference(
      failures,
      `registrations[${index}].decidedBy`,
      registration.decidedBy,
      userIds,
    )
  })

  snapshot.matches.forEach((match, index) => {
    checkReference(failures, `matches[${index}].tournamentId`, match.tournamentId, tournamentIds)
    checkReference(failures, `matches[${index}].teamAId`, match.teamAId, teamIds, {
      allowQualifier: true,
    })
    checkReference(failures, `matches[${index}].teamBId`, match.teamBId, teamIds, {
      allowQualifier: true,
    })
    checkReference(failures, `matches[${index}].byeTeamId`, match.byeTeamId, teamIds)
    checkReference(failures, `matches[${index}].officialId`, match.officialId, userIds)
    checkReference(failures, `matches[${index}].winnerTeamId`, match.winnerTeamId, teamIds, {
      allowQualifier: true,
    })
    checkReference(
      failures,
      `matches[${index}].nextWinnerMatchId`,
      match.nextWinnerMatchId,
      matchIds,
    )
    checkReference(
      failures,
      `matches[${index}].nextLoserMatchId`,
      match.nextLoserMatchId,
      matchIds,
    )
  })

  snapshot.results.forEach((result, index) => {
    checkReference(failures, `results[${index}].matchId`, result.matchId, matchIds)
    checkReference(failures, `results[${index}].winnerTeamId`, result.winnerTeamId, teamIds, {
      allowQualifier: true,
    })
    checkReference(failures, `results[${index}].submittedBy`, result.submittedBy, userIds)
    checkReference(failures, `results[${index}].verifiedBy`, result.verifiedBy, userIds)
  })

  snapshot.scorecards.forEach((scorecard, index) => {
    checkReference(failures, `scorecards[${index}].matchId`, scorecard.matchId, matchIds)
    checkReference(failures, `scorecards[${index}].gameId`, scorecard.gameId, gameIds)
    checkReference(failures, `scorecards[${index}].teamId`, scorecard.teamId, teamIds)
    checkReference(failures, `scorecards[${index}].playerId`, scorecard.playerId, playerIds)
    checkReference(failures, `scorecards[${index}].createdBy`, scorecard.createdBy, userIds)
  })

  snapshot.auditLogs.forEach((auditLog, index) => {
    checkReference(failures, `auditLogs[${index}].actorId`, auditLog.actorId, userIds)
    checkReference(failures, `auditLogs[${index}].entityId`, auditLog.entityId, allIds)
  })

  snapshot.notifications.forEach((notification, index) => {
    checkReference(failures, `notifications[${index}].userId`, notification.userId, userIds)
  })
}

function checkFixtureIds(
  format: TournamentFormat,
  result: FixtureGenerationResult,
  options: FixtureOptions,
  failures: Failure[],
): void {
  const seen = new Set<string>()
  result.matches.forEach((match: FixtureMatch, index: number) => {
    if (match.id === '') {
      addFailure(failures, `fixtures:${format}`, `Match at index ${index} has an empty id.`)
      return
    }
    if (seen.has(match.id)) {
      addFailure(failures, `fixtures:${format}`, `Duplicate match id '${match.id}'.`)
      return
    }
    seen.add(match.id)
    if (match.tournamentId !== options.tournamentId) {
      addFailure(
        failures,
        `fixtures:${format}`,
        `Match '${match.id}' belongs to tournament '${match.tournamentId}' instead of '${options.tournamentId}'.`,
      )
    }
  })
}

function pairingKey(match: FixtureMatch): string | undefined {
  if (match.teamAId === null || match.teamBId === null) return undefined
  if (match.teamAId === match.teamBId) return undefined
  return [match.teamAId, match.teamBId].sort().join('\u0000')
}

function checkFixturePairings(
  format: TournamentFormat,
  result: FixtureGenerationResult,
  failures: Failure[],
): void {
  const seen = new Set<string>()
  result.matches.forEach((match: FixtureMatch) => {
    if (match.teamAId !== null && match.teamAId === match.teamBId) {
      addFailure(failures, `fixtures:${format}`, `Match '${match.id}' pairs a team with itself.`)
    }
    const key = pairingKey(match)
    if (key === undefined) return
    if (seen.has(key)) {
      addFailure(
        failures,
        `fixtures:${format}`,
        `Duplicate pairing emitted in match '${match.id}'.`,
      )
      return
    }
    seen.add(key)
  })
}

function checkFixtures(
  snapshot: DatabaseSnapshot,
  synthetic: SyntheticModule,
  failures: Failure[],
  fixtureSummary: string[],
): void {
  const allTeams = synthetic.fixtureTeamsFromSnapshot(snapshot)

  for (const { format, generator } of FIXTURES) {
    const tournament = snapshot.tournaments.find((item) => item.format === format)
    if (tournament === undefined) {
      addFailure(failures, `fixtures:${format}`, `No synthetic tournament uses format '${format}'.`)
      continue
    }

    const teams = allTeams.slice(0, tournament.maxTeams)
    const options = synthetic.fixtureOptionsFromTournament(tournament)
    const request = validateFixtureRequest(teams, options)
    if (!request.valid) {
      addFailure(failures, `fixtures:${format}`, request.errors.join(' '))
      continue
    }

    const first = generator(teams, options)
    const second = generator(teams, options)
    if (JSON.stringify(first) !== JSON.stringify(second)) {
      addFailure(failures, `fixtures:${format}`, 'Regeneration produced different fixture data.')
    }
    checkFixtureIds(format, first, options, failures)
    checkFixturePairings(format, first, failures)
    fixtureSummary.push(`${format}:${first.matches.length}`)
  }
}

function printSummary(
  snapshot: DatabaseSnapshot,
  fixtureSummary: readonly string[],
  failures: readonly Failure[],
): void {
  const roleCount = new Set(snapshot.users.map((user) => user.role)).size
  const formatCount = new Set(snapshot.tournaments.map((tournament) => tournament.format)).size

  console.log('ARENA LEAGUE synthetic data validation')
  console.log(
    `Collections: ${Object.keys(snapshot).length} | Users: ${snapshot.users.length} | Roles: ${roleCount}/6 | Tournaments: ${snapshot.tournaments.length} | Formats: ${formatCount}/4`,
  )
  console.log(`Fixtures: ${fixtureSummary.join(', ')}`)

  if (failures.length === 0) {
    console.log('Checks: determinism, ids, identities, roles, formats, references, fixtures — PASS')
    console.log('Result: PASS (0 failures)')
    return
  }

  for (const failure of failures) {
    console.error(`${failure.check}: ${failure.message}`)
  }
  console.error(`Result: FAIL (${failures.length} failures)`)
  process.exitCode = 1
}

function main(): void {
  try {
    const synthetic = loadSyntheticModule()
    const failures: Failure[] = []
    const fixtureSummary: string[] = []
    const snapshot = checkSnapshotDeterminism(synthetic, failures)

    checkUniqueIds(snapshot, failures)
    checkIdentities(snapshot, synthetic.DEMO_ACCOUNTS, failures)
    checkExactRoles(snapshot, failures)
    checkExactFormats(snapshot, failures)
    checkReferentialIntegrity(snapshot, failures)
    checkFixtures(snapshot, synthetic, failures, fixtureSummary)
    printSummary(snapshot, fixtureSummary, failures)
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`Failed to validate synthetic data: ${message}`)
    process.exitCode = 1
  }
}

main()
