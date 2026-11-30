import {
  applyFixtureResult,
  generateDoubleElimination,
  generateGroupStageKnockout,
  generateRoundRobin,
  generateSingleElimination,
  type FixtureGenerationResult,
  type FixtureMatch,
  type FixtureOptions,
  type FixtureTeam,
} from '@/modules/tournament'
import type {
  AuditLog,
  DatabaseSnapshot,
  Game,
  Match,
  MatchResult,
  Notification,
  Player,
  Registration,
  Scorecard,
  Team,
  Tournament,
  User,
} from '@/types/domain'

const started = '2026-11-01T09:00:00.000Z'

export const DEMO_ACCOUNTS = [
  { email: 'public@example.com', password: 'ArenaDemo!2026', role: 'public' },
  { email: 'player@example.com', password: 'ArenaDemo!2026', role: 'player' },
  { email: 'team@example.com', password: 'ArenaDemo!2026', role: 'team_manager' },
  { email: 'official@example.com', password: 'ArenaDemo!2026', role: 'match_official' },
  { email: 'admin@example.com', password: 'ArenaDemo!2026', role: 'tournament_admin' },
  { email: 'super@example.com', password: 'ArenaDemo!2026', role: 'super_admin' },
] as const

export function createSyntheticSnapshot(): DatabaseSnapshot {
  const users: User[] = [
    {
      id: 'user-public',
      email: 'public@example.com',
      displayName: 'Arena Fan',
      role: 'public',
      teamIds: [],
      active: true,
      createdAt: started,
    },
    {
      id: 'user-player',
      email: 'player@example.com',
      displayName: 'Nova Kestrel',
      role: 'player',
      teamIds: ['team-neon'],
      active: true,
      createdAt: started,
    },
    {
      id: 'user-team',
      email: 'team@example.com',
      displayName: 'Neon Wolves Manager',
      role: 'team_manager',
      teamIds: ['team-neon'],
      active: true,
      createdAt: started,
    },
    {
      id: 'user-official',
      email: 'official@example.com',
      displayName: 'Referee Orion',
      role: 'match_official',
      teamIds: [],
      active: true,
      createdAt: started,
    },
    {
      id: 'user-admin',
      email: 'admin@example.com',
      displayName: 'Arena Operator',
      role: 'tournament_admin',
      teamIds: [],
      active: true,
      createdAt: started,
    },
    {
      id: 'user-super',
      email: 'super@example.com',
      displayName: 'League Director',
      role: 'super_admin',
      teamIds: [],
      active: true,
      createdAt: started,
    },
  ]

  const games: Game[] = [
    {
      id: 'game-valorant',
      name: 'Valorant',
      description: 'Tactical 5v5 hero shooter with round-based scoring.',
      developer: 'Riot Games',
      logoUrl: '/assets/games/valorant.svg',
      category: 'Tactical Shooter',
      mode: '5v5',
      minTeamSize: 5,
      maxTeamSize: 7,
      scoringConfig: { roundWin: 1, seriesWin: 2 },
      statistics: [
        { id: 'stat-kills', gameId: 'game-valorant', key: 'kills', label: 'Kills', valueType: 'number', appliesTo: 'player', required: true },
        { id: 'stat-deaths', gameId: 'game-valorant', key: 'deaths', label: 'Deaths', valueType: 'number', appliesTo: 'player', required: true },
        { id: 'stat-assists', gameId: 'game-valorant', key: 'assists', label: 'Assists', valueType: 'number', appliesTo: 'player', required: false },
        { id: 'stat-rounds', gameId: 'game-valorant', key: 'rounds', label: 'Rounds Won', valueType: 'number', appliesTo: 'team', required: true },
      ],
      active: true,
      createdAt: started,
    },
    {
      id: 'game-cs2',
      name: 'Counter-Strike 2',
      description: 'Classic tactical shooter with economy and map control.',
      developer: 'Valve',
      logoUrl: '/assets/games/cs2.svg',
      category: 'Tactical Shooter',
      mode: '5v5',
      minTeamSize: 5,
      maxTeamSize: 6,
      scoringConfig: { roundWin: 1, seriesWin: 2 },
      statistics: [
        { id: 'stat-kills-cs', gameId: 'game-cs2', key: 'kills', label: 'Kills', valueType: 'number', appliesTo: 'player', required: true },
        { id: 'stat-adr', gameId: 'game-cs2', key: 'adr', label: 'ADR', valueType: 'number', appliesTo: 'player', required: false },
        { id: 'stat-rounds-cs', gameId: 'game-cs2', key: 'rounds', label: 'Rounds Won', valueType: 'number', appliesTo: 'team', required: true },
      ],
      active: true,
      createdAt: started,
    },
    {
      id: 'game-rocket-league',
      name: 'Rocket League',
      description: 'High-speed vehicular soccer with 3v3 matches.',
      developer: 'Psyonix',
      logoUrl: '/assets/games/rocket-league.svg',
      category: 'Sports',
      mode: '3v3',
      minTeamSize: 3,
      maxTeamSize: 4,
      scoringConfig: { goal: 1, seriesWin: 2 },
      statistics: [
        { id: 'stat-goals', gameId: 'game-rocket-league', key: 'goals', label: 'Goals', valueType: 'number', appliesTo: 'player', required: true },
        { id: 'stat-saves', gameId: 'game-rocket-league', key: 'saves', label: 'Saves', valueType: 'number', appliesTo: 'player', required: false },
        { id: 'stat-score-rl', gameId: 'game-rocket-league', key: 'score', label: 'Team Score', valueType: 'number', appliesTo: 'team', required: true },
      ],
      active: true,
      createdAt: started,
    },
  ]

  const teams: Team[] = [
    makeTeam('team-neon', 'Neon Wolves', 'NEON', 'user-team', ['game-valorant', 'game-cs2']),
    makeTeam('team-quantum', 'Quantum Circuit', 'QNTM', 'user-super', ['game-valorant']),
    makeTeam('team-pixel', 'Pixel Ronin', 'PXLR', 'user-admin', ['game-valorant', 'game-rocket-league']),
    makeTeam('team-void', 'Void Runners', 'VOID', 'user-official', ['game-cs2']),
    makeTeam('team-orbit', 'Orbit Syndicate', 'ORBT', 'user-player', ['game-valorant', 'game-cs2']),
    makeTeam('team-ember', 'Ember Lancers', 'EMBR', 'user-team', ['game-rocket-league']),
    makeTeam('team-frost', 'Frost Vanguard', 'FRST', 'user-admin', ['game-valorant']),
    makeTeam('team-solar', 'Solar Apex', 'SOLR', 'user-super', ['game-cs2']),
  ]

  const players: Player[] = [
    makePlayer('player-nova', 'user-player', 'Nova', 'Nova Kestrel', 'team-neon', ['game-valorant'], 'VAL-NOVA-01'),
    makePlayer('player-echo', undefined, 'Echo', 'Echo Vale', 'team-neon', ['game-valorant'], 'VAL-ECHO-02'),
    makePlayer('player-kite', undefined, 'Kite', 'Kite Mercer', 'team-quantum', ['game-valorant'], 'VAL-KITE-03'),
    makePlayer('player-rune', undefined, 'Rune', 'Rune Sable', 'team-quantum', ['game-valorant'], 'VAL-RUNE-04'),
    makePlayer('player-flux', undefined, 'Flux', 'Flux Avery', 'team-pixel', ['game-valorant'], 'VAL-FLUX-05'),
    makePlayer('player-glass', undefined, 'Glass', 'Glass Arden', 'team-pixel', ['game-valorant'], 'VAL-GLASS-06'),
    makePlayer('player-torque', undefined, 'Torque', 'Torque Imani', 'team-void', ['game-cs2'], 'CS-TORQUE-01'),
    makePlayer('player-vex', undefined, 'Vex', 'Vex Holloway', 'team-void', ['game-cs2'], 'CS-VEX-02'),
    makePlayer('player-orbit', undefined, 'Orbit', 'Orbit Chen', 'team-orbit', ['game-valorant'], 'VAL-ORBIT-07'),
    makePlayer('player-blaze', undefined, 'Blaze', 'Blaze Okafor', 'team-ember', ['game-rocket-league'], 'RL-BLAZE-01'),
    makePlayer('player-frost', undefined, 'Frost', 'Frost Lindqvist', 'team-frost', ['game-valorant'], 'VAL-FROST-08'),
    makePlayer('player-sol', undefined, 'Sol', 'Sol Ramirez', 'team-solar', ['game-cs2'], 'CS-SOL-03'),
  ]

  const tournaments: Tournament[] = [
    makeTournament({
      id: 'tournament-invitational',
      name: 'Arena Invitational',
      slug: 'arena-invitational',
      gameId: 'game-valorant',
      format: 'single_elimination',
      status: 'active',
      start: '2026-12-04T10:00:00.000Z',
      end: '2026-12-04T20:00:00.000Z',
      maxTeams: 8,
      prizePool: 25000,
    }),
    makeTournament({
      id: 'tournament-neon-league',
      name: 'Neon Circuit League',
      slug: 'neon-circuit-league',
      gameId: 'game-cs2',
      format: 'round_robin',
      status: 'active',
      start: '2026-12-01T10:00:00.000Z',
      end: '2026-12-14T20:00:00.000Z',
      maxTeams: 6,
      prizePool: 12000,
    }),
    makeTournament({
      id: 'tournament-worlds',
      name: 'World Circuit Championship',
      slug: 'world-circuit-championship',
      gameId: 'game-valorant',
      format: 'group_stage_knockout',
      status: 'registration',
      start: '2027-01-12T10:00:00.000Z',
      end: '2027-01-18T20:00:00.000Z',
      maxTeams: 16,
      prizePool: 100000,
    }),
    makeTournament({
      id: 'tournament-duel',
      name: 'Duel for Destiny',
      slug: 'duel-for-destiny',
      gameId: 'game-rocket-league',
      format: 'double_elimination',
      status: 'draft',
      start: '2027-02-08T10:00:00.000Z',
      end: '2027-02-09T20:00:00.000Z',
      maxTeams: 8,
      prizePool: 8000,
    }),
  ]

  const registrations: Registration[] = teams.flatMap((team, index) => [
    makeRegistration(`reg-inv-${index}`, 'tournament-invitational', team.id, 'approved'),
    makeRegistration(`reg-league-${index}`, 'tournament-neon-league', team.id, index < 6 ? 'approved' : 'pending'),
    makeRegistration(`reg-worlds-${index}`, 'tournament-worlds', team.id, index < 6 ? 'approved' : 'pending'),
  ])

  const invitationalTeams = teams.slice(0, 8).map((team, index) => ({
    id: team.id,
    name: team.name,
    seed: index + 1,
  }))
  const leagueTeams = teams.slice(0, 6).map((team, index) => ({
    id: team.id,
    name: team.name,
    seed: index + 1,
  }))
  const worldTeams = teams.slice(0, 8).map((team, index) => ({
    id: team.id,
    name: team.name,
    seed: index + 1,
  }))
  const duelTeams = teams.slice(0, 4).map((team, index) => ({
    id: team.id,
    name: team.name,
    seed: index + 1,
  }))

  const invitational = buildMatches(
    'tournament-invitational',
    generateSingleElimination(invitationalTeams, {
      tournamentId: 'tournament-invitational',
      format: 'single_elimination',
      startTime: '2026-12-04T10:00:00.000Z',
      roundDurationMinutes: 45,
      thirdPlaceMatch: true,
    }),
    4,
  )
  const league = buildMatches(
    'tournament-neon-league',
    generateRoundRobin(leagueTeams, {
      tournamentId: 'tournament-neon-league',
      format: 'round_robin',
      startTime: '2026-12-01T10:00:00.000Z',
      roundDurationMinutes: 60,
    }),
    5,
  )
  const worlds = buildMatches(
    'tournament-worlds',
    generateGroupStageKnockout(worldTeams, {
      tournamentId: 'tournament-worlds',
      format: 'group_stage_knockout',
      groupCount: 2,
      advancePerGroup: 2,
      startTime: '2027-01-12T10:00:00.000Z',
      roundDurationMinutes: 45,
    }),
    0,
  )
  const duel = buildMatches(
    'tournament-duel',
    generateDoubleElimination(duelTeams, {
      tournamentId: 'tournament-duel',
      format: 'double_elimination',
      startTime: '2027-02-08T10:00:00.000Z',
      roundDurationMinutes: 45,
      bracketReset: true,
    }),
    0,
  )

  const matches = [...invitational.matches, ...league.matches, ...worlds.matches, ...duel.matches]
  const results = [...invitational.results, ...league.results]

  const scorecards: Scorecard[] = results.slice(0, 3).flatMap((result, resultIndex) => {
    const match = matches.find((item) => item.id === result.matchId)
    const roster = players.filter((player) => player.teamId === match?.teamAId).slice(0, 5)
    return roster.map((player, playerIndex) => ({
      id: `scorecard-${resultIndex + 1}-${playerIndex + 1}`,
      matchId: result.matchId,
      gameId: 'game-valorant',
      playerId: player.id,
      values: {
        kills: 18 + playerIndex + resultIndex,
        deaths: 12 + resultIndex,
        assists: 5 + playerIndex,
      },
      createdBy: 'user-official',
      createdAt: result.submittedAt,
    }))
  })

  const auditLogs: AuditLog[] = [
    {
      id: 'audit-1',
      actorId: 'user-admin',
      action: 'tournament.created',
      entityType: 'tournament',
      entityId: 'tournament-invitational',
      metadata: { format: 'single_elimination' },
      createdAt: started,
    },
    {
      id: 'audit-2',
      actorId: 'user-official',
      action: 'result.submitted',
      entityType: 'match_result',
      entityId: results[0]?.matchId ?? 'unknown',
      metadata: { teamAScore: results[0]?.teamAScore ?? 0, teamBScore: results[0]?.teamBScore ?? 0 },
      createdAt: new Date(Date.parse(started) + 3_600_000).toISOString(),
    },
  ]

  const notifications: Notification[] = [
    {
      id: 'notification-1',
      userId: 'user-team',
      title: 'Registration approved',
      body: 'Neon Wolves is confirmed for Arena Invitational.',
      read: false,
      createdAt: started,
    },
    {
      id: 'notification-2',
      userId: 'user-official',
      title: 'Match assigned',
      body: 'You are assigned to officiate the Arena Invitational bracket.',
      read: false,
      createdAt: started,
    },
  ]

  return {
    users,
    games,
    teams,
    players,
    tournaments,
    registrations,
    matches,
    results,
    scorecards,
    auditLogs,
    notifications,
  }
}

function makeTeam(
  id: string,
  name: string,
  tag: string,
  captainId: string,
  gameIds: string[],
): Team {
  return {
    id,
    name,
    tag,
    description: `${name} compete in ARENA LEAGUE synthetic tournaments.`,
    logoUrl: `/assets/teams/${id}.svg`,
    captainId,
    gameIds,
    status: 'active',
    createdAt: started,
  }
}

function makePlayer(
  id: string,
  userId: string | undefined,
  username: string,
  displayName: string,
  teamId: string,
  gameIds: string[],
  gameUserId: string,
): Player {
  return {
    id,
    ...(userId ? { userId } : {}),
    username,
    displayName,
    avatarUrl: `/assets/players/${id}.svg`,
    country: 'US',
    gameIds,
    gameUserId,
    teamId,
    verified: true,
    email: `${username.toLowerCase()}@example.com`,
    createdAt: started,
  }
}

function makeTournament(input: {
  id: string
  name: string
  slug: string
  gameId: string
  format: Tournament['format']
  status: Tournament['status']
  start: string
  end: string
  maxTeams: number
  prizePool: number
}): Tournament {
  return {
    id: input.id,
    name: input.name,
    slug: input.slug,
    description: `${input.name} is a synthetic ARENA LEAGUE event for demonstration and testing.`,
    gameId: input.gameId,
    format: input.format,
    category: 'Open',
    individual: false,
    logoUrl: `/assets/tournaments/${input.id}.svg`,
    bannerUrl: `/assets/tournaments/${input.id}-banner.svg`,
    status: input.status,
    visibility: 'public',
    registrationStart: '2026-11-01T09:00:00.000Z',
    registrationEnd: '2026-11-25T23:59:00.000Z',
    startAt: input.start,
    endAt: input.end,
    minTeams: 2,
    maxTeams: input.maxTeams,
    prizePool: input.prizePool,
    rules: 'Good sportsmanship, verified results, and deterministic fixture progression.',
    tieBreakers: ['points', 'score_difference', 'score_for', 'wins', 'name'],
    createdBy: 'user-admin',
    createdAt: started,
  }
}

function makeRegistration(
  id: string,
  tournamentId: string,
  teamId: string,
  status: Registration['status'],
): Registration {
  return {
    id,
    tournamentId,
    teamId,
    status,
    submittedAt: started,
    ...(status === 'approved' ? { decidedAt: started, decidedBy: 'user-admin' } : {}),
  }
}

function buildMatches(
  tournamentId: string,
  generated: FixtureGenerationResult,
  completedCount: number,
): { matches: Match[]; results: MatchResult[] } {
  let fixtureMatches = generated.matches
  const results: MatchResult[] = []
  let completed = 0

  for (const fixture of generated.matches) {
    if (completed >= completedCount) break
    if (!fixture.teamAId || !fixture.teamBId || fixture.byeTeamId) continue
    const winnerTeamId = fixture.teamAId
    const outcome = applyFixtureResult(fixtureMatches, {
      matchId: fixture.id,
      teamAScore: 2,
      teamBScore: 0,
      winnerTeamId,
      status: 'verified',
    })
    if (outcome.errors.length > 0) continue
    fixtureMatches = outcome.matches
    results.push({
      id: `result-${fixture.id}`,
      matchId: fixture.id,
      teamAScore: 2,
      teamBScore: 0,
      winnerTeamId,
      status: 'verified',
      submittedBy: 'user-official',
      submittedAt: new Date(Date.parse(started) + completed * 1_800_000).toISOString(),
      verifiedBy: 'user-admin',
      verifiedAt: new Date(Date.parse(started) + completed * 1_800_000 + 300_000).toISOString(),
      notes: 'Synthetic verified result.',
      statistics: { rounds: 2 },
    })
    completed += 1
  }

  const matches = fixtureMatches.map((fixture, index): Match => ({
    id: fixture.id,
    tournamentId,
    stage: fixture.stage,
    round: fixture.round,
    roundLabel: fixture.roundLabel,
    matchOrder: fixture.order,
    ...(fixture.bracketPosition !== undefined ? { bracketPosition: fixture.bracketPosition } : {}),
    ...(fixture.groupId ? { groupId: fixture.groupId } : {}),
    teamAId: fixture.teamAId,
    teamBId: fixture.teamBId,
    ...(fixture.byeTeamId ? { byeTeamId: fixture.byeTeamId } : {}),
    scheduledAt: fixture.scheduledAt ?? '2026-12-01T10:00:00.000Z',
    status: isCompleted(fixture, results) ? 'completed' : 'scheduled',
    officialId: 'user-official',
    ...(fixture.nextWinnerMatchId ? { nextWinnerMatchId: fixture.nextWinnerMatchId } : {}),
    ...(fixture.nextLoserMatchId ? { nextLoserMatchId: fixture.nextLoserMatchId } : {}),
    ...(fixture.winnerTeamId ? { winnerTeamId: fixture.winnerTeamId } : {}),
    streamUrl: index === 0 ? '/streams/main' : undefined,
  }))

  return { matches, results }
}

function isCompleted(fixture: FixtureMatch, results: MatchResult[]): boolean {
  if (fixture.byeTeamId) return true
  return results.some((result) => result.matchId === fixture.id && result.status === 'verified')
}

export function fixtureTeamsFromSnapshot(snapshot: DatabaseSnapshot): FixtureTeam[] {
  return snapshot.teams.map((team) => ({ id: team.id, name: team.name }))
}

export function fixtureOptionsFromTournament(
  tournament: Tournament,
): FixtureOptions {
  return {
    tournamentId: tournament.id,
    format: tournament.format,
    minTeams: tournament.minTeams,
    maxTeams: tournament.maxTeams,
    groupCount: tournament.format === 'group_stage_knockout' ? 2 : undefined,
    advancePerGroup: tournament.format === 'group_stage_knockout' ? 2 : undefined,
    thirdPlaceMatch: tournament.format === 'single_elimination',
    bracketReset: tournament.format === 'double_elimination',
    startTime: tournament.startAt,
    roundDurationMinutes: 45,
  }
}
