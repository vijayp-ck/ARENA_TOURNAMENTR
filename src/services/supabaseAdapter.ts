import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { LocalDataAdapter } from './dataAdapter'
import { fixtureOptionsFromTournament } from '@/data/synthetic'
import {
  generateDoubleElimination,
  generateGroupStageKnockout,
  generateRoundRobin,
  generateSingleElimination,
  type FixtureGenerationResult,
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
import { slugify } from '@/lib/utils'
import type {
  DataAdapter,
  GameInput,
  PlayerInput,
  RegistrationInput,
  ResultInput,
  TeamInput,
  TournamentInput,
} from './dataAdapter'

type Row = Record<string, unknown>

export class SupabaseDataAdapter implements DataAdapter {
  readonly mode = 'supabase' as const
  private client: SupabaseClient

  constructor(url: string, anonKey: string) {
    this.client = createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true },
    })
  }

  async getSnapshot(): Promise<DatabaseSnapshot> {
    const [users, games, teams, players, tournaments, registrations, matches, results, scorecards, auditLogs, notifications] =
      await Promise.all([
        this.fetchAll('profiles'),
        this.fetchAll('games'),
        this.fetchAll('teams'),
        this.fetchAll('players'),
        this.fetchAll('tournaments'),
        this.fetchAll('registrations'),
        this.fetchAll('matches'),
        this.fetchAll('match_results'),
        this.fetchAll('scorecards'),
        this.fetchAll('audit_logs'),
        this.fetchAll('notifications'),
      ])

    return {
      users: users.map(mapUser),
      games: games.map(mapGame),
      teams: teams.map(mapTeam),
      players: players.map(mapPlayer),
      tournaments: tournaments.map(mapTournament),
      registrations: registrations.map(mapRegistration),
      matches: matches.map(mapMatch),
      results: results.map(mapResult),
      scorecards: scorecards.map(mapScorecard),
      auditLogs: auditLogs.map(mapAudit),
      notifications: notifications.map(mapNotification),
    }
  }

  subscribe(listener: (snapshot: DatabaseSnapshot) => void): () => void {
    const channel = this.client
      .channel('arena-league')
      .on('postgres_changes', { event: '*', schema: 'public' }, () => {
        void this.getSnapshot().then(listener)
      })
      .subscribe()
    return () => {
      void this.client.removeChannel(channel)
    }
  }

  async signIn(email: string, password: string): Promise<User> {
    const { data, error } = await this.client.auth.signInWithPassword({ email, password })
    throwIfError(error)
    if (!data.user) throw new Error('Sign in failed.')
    const { data: profile, error: profileError } = await this.client
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .maybeSingle()
    throwIfError(profileError)
    if (!profile) throw new Error('Profile not found for this user.')
    return mapUser({ ...(profile as Row), email: data.user.email ?? '' })
  }

  async signOut(): Promise<void> {
    const { error } = await this.client.auth.signOut()
    throwIfError(error)
  }

  async currentUser(): Promise<User | null> {
    const { data, error } = await this.client.auth.getUser()
    if (error || !data.user) return null
    const { data: profile, error: profileError } = await this.client
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .maybeSingle()
    throwIfError(profileError)
    if (!profile) return null
    return mapUser({ ...(profile as Row), email: data.user.email ?? '' })
  }

  async createGame(input: GameInput): Promise<Game> {
    const inserted = await this.insertOne('games', toGameRow(input))
    const statistics = input.statistics.map((statistic) => ({
      game_id: text(inserted.id),
      key: statistic.key,
      label: statistic.label,
      value_type: statistic.valueType,
      applies_to: statistic.appliesTo,
      required: statistic.required,
    }))
    if (statistics.length > 0) {
      const { error } = await this.client.from('game_statistic_definitions').upsert(statistics)
      throwIfError(error)
    }
    return mapGame(inserted)
  }

  async updateGame(id: string, patch: Partial<Game>): Promise<Game> {
    return mapGame(await this.updateOne('games', id, toGameRow(patch)))
  }

  async deleteGame(id: string): Promise<void> {
    const { error } = await this.client.from('games').delete().eq('id', id)
    throwIfError(error)
  }

  async createTournament(input: TournamentInput): Promise<Tournament> {
    const user = await this.currentUser()
    const row = {
      name: input.name,
      slug: input.slug || slugify(input.name),
      description: input.description,
      game_id: input.gameId,
      format: input.format,
      category: input.category,
      individual: input.individual,
      logo_url: input.logoUrl,
      banner_url: input.bannerUrl,
      status: input.status,
      visibility: input.visibility,
      registration_start: input.registrationStart,
      registration_end: input.registrationEnd,
      starts_at: input.startAt,
      ends_at: input.endAt,
      min_teams: input.minTeams,
      max_teams: input.maxTeams,
      prize_pool: input.prizePool,
      rules: input.rules,
      tie_breakers: input.tieBreakers,
      created_by: user?.id ?? null,
    }
    const inserted = await this.insertOne('tournaments', row)
    return mapTournament(inserted)
  }

  async updateTournament(id: string, patch: Partial<Tournament>): Promise<Tournament> {
    const updated = await this.updateOne('tournaments', id, toTournamentRow(patch))
    return mapTournament(updated)
  }

  async deleteTournament(id: string): Promise<void> {
    const { error } = await this.client.from('tournaments').delete().eq('id', id)
    throwIfError(error)
  }

  async createTeam(input: TeamInput): Promise<Team> {
    const inserted = await this.insertOne('teams', toTeamRow(input))
    return mapTeam(inserted)
  }

  async updateTeam(id: string, patch: Partial<Team>): Promise<Team> {
    return mapTeam(await this.updateOne('teams', id, toTeamRow(patch)))
  }

  async createPlayer(input: PlayerInput): Promise<Player> {
    const inserted = await this.insertOne('players', toPlayerRow(input))
    return mapPlayer(inserted)
  }

  async updatePlayer(id: string, patch: Partial<Player>): Promise<Player> {
    return mapPlayer(await this.updateOne('players', id, toPlayerRow(patch)))
  }

  async createRegistration(input: RegistrationInput): Promise<Registration> {
    const inserted = await this.insertOne('registrations', {
      tournament_id: input.tournamentId,
      team_id: input.teamId ?? null,
      player_id: input.playerId ?? null,
      status: input.status ?? 'pending',
      notes: input.notes ?? null,
    })
    return mapRegistration(inserted)
  }

  async updateRegistration(id: string, status: Registration['status']): Promise<Registration> {
    const rpcName = status === 'approved' ? 'approve_registration' : 'reject_registration'
    const { error } = await this.client.rpc(rpcName, {
      p_registration_id: id,
      ...(status === 'rejected' ? { p_reason: 'Rejected by administrator' } : {}),
    })
    throwIfError(error)
    const snapshot = await this.getSnapshot()
    const registration = snapshot.registrations.find((item) => item.id === id)
    if (!registration) throw new Error('Registration not found.')
    return registration
  }

  async generateFixtures(tournamentId: string): Promise<Match[]> {
    const snapshot = await this.getSnapshot()
    const tournament = snapshot.tournaments.find((item) => item.id === tournamentId)
    if (!tournament) throw new Error('Tournament not found.')
    const approvedIds = new Set(
      snapshot.registrations
        .filter(
          (registration) =>
            registration.tournamentId === tournamentId && registration.status === 'approved',
        )
        .map((registration) => registration.teamId ?? registration.playerId ?? '')
        .filter(Boolean),
    )
    const teams = snapshot.teams
      .filter((team) => approvedIds.has(team.id))
      .map((team, index) => ({ id: team.id, name: team.name, seed: index + 1 }))
    const options = fixtureOptionsFromTournament(tournament)
    let generated: FixtureGenerationResult
    switch (tournament.format) {
      case 'single_elimination':
        generated = generateSingleElimination(teams, options)
        break
      case 'double_elimination':
        generated = generateDoubleElimination(teams, options)
        break
      case 'round_robin':
        generated = generateRoundRobin(teams, options)
        break
      case 'group_stage_knockout':
        generated = generateGroupStageKnockout(teams, options)
        break
    }

    const deleteResult = await this.client.from('matches').delete().eq('tournament_id', tournamentId)
    throwIfError(deleteResult.error)
    const rows = generated.matches.map((match) => ({
      id: match.id,
      tournament_id: tournamentId,
      stage: match.stage,
      round: match.round,
      round_label: match.roundLabel,
      match_order: match.order,
      bracket_position: match.bracketPosition ?? null,
      group_id: match.groupId ?? null,
      team_a_id: match.teamAId,
      team_b_id: match.teamBId,
      bye_team_id: match.byeTeamId ?? null,
      scheduled_at: match.scheduledAt ?? tournament.startAt,
      status: match.byeTeamId ? 'completed' : 'scheduled',
      official_id: null,
      next_winner_match_id: match.nextWinnerMatchId ?? null,
      next_loser_match_id: match.nextLoserMatchId ?? null,
      winner_team_id: match.winnerTeamId ?? null,
    }))
    if (rows.length > 0) {
      const { error } = await this.client.from('matches').upsert(rows)
      throwIfError(error)
    }
    return (await this.getSnapshot()).matches.filter((match) => match.tournamentId === tournamentId)
  }

  async updateMatch(id: string, patch: Partial<Match>): Promise<Match> {
    const row: Row = {}
    if (patch.stage !== undefined) row.stage = patch.stage
    if (patch.round !== undefined) row.round = patch.round
    if (patch.roundLabel !== undefined) row.round_label = patch.roundLabel
    if (patch.matchOrder !== undefined) row.match_order = patch.matchOrder
    if (patch.bracketPosition !== undefined) row.bracket_position = patch.bracketPosition
    if (patch.groupId !== undefined) row.group_id = patch.groupId
    if (patch.teamAId !== undefined) row.team_a_id = patch.teamAId
    if (patch.teamBId !== undefined) row.team_b_id = patch.teamBId
    if (patch.byeTeamId !== undefined) row.bye_team_id = patch.byeTeamId
    if (patch.scheduledAt !== undefined) row.scheduled_at = patch.scheduledAt
    if (patch.status !== undefined) row.status = patch.status
    if (patch.officialId !== undefined) row.official_id = patch.officialId
    if (patch.winnerTeamId !== undefined) row.winner_team_id = patch.winnerTeamId
    if (patch.streamUrl !== undefined) row.stream_url = patch.streamUrl
    return mapMatch(await this.updateOne('matches', id, row))
  }

  async submitResult(input: ResultInput): Promise<MatchResult> {
    const { error } = await this.client.rpc('submit_match_result', {
      p_match_id: input.matchId,
      p_team_a_score: input.teamAScore,
      p_team_b_score: input.teamBScore,
      p_winner_team_id: input.winnerTeamId,
      p_statistics: input.statistics,
      p_notes: input.notes ?? '',
    })
    throwIfError(error)
    const snapshot = await this.getSnapshot()
    const result = snapshot.results.find((item) => item.matchId === input.matchId)
    if (!result) throw new Error('Submitted result was not found.')
    return result
  }

  async verifyResult(resultId: string): Promise<MatchResult> {
    const { error } = await this.client.rpc('verify_match_result', { p_result_id: resultId })
    throwIfError(error)
    const snapshot = await this.getSnapshot()
    const result = snapshot.results.find((item) => item.id === resultId)
    if (!result) throw new Error('Result not found.')
    return result
  }

  async rejectResult(resultId: string, reason: string): Promise<MatchResult> {
    const { error } = await this.client.rpc('reject_match_result', {
      p_result_id: resultId,
      p_reason: reason,
    })
    throwIfError(error)
    const snapshot = await this.getSnapshot()
    const result = snapshot.results.find((item) => item.id === resultId)
    if (!result) throw new Error('Result not found.')
    return result
  }

  async createScorecard(input: Omit<Scorecard, 'id' | 'createdAt'>): Promise<Scorecard> {
    const inserted = await this.insertOne('scorecards', {
      match_id: input.matchId,
      game_id: input.gameId,
      team_id: input.teamId ?? null,
      player_id: input.playerId ?? null,
      values: input.values,
      created_by: input.createdBy,
    })
    return mapScorecard(inserted)
  }

  private async fetchAll(table: string): Promise<Row[]> {
    const { data, error } = await this.client.from(table).select('*')
    throwIfError(error)
    return Array.isArray(data) ? (data as Row[]) : []
  }

  private async insertOne(table: string, row: Row): Promise<Row> {
    const { data, error } = await this.client.from(table).insert(row).select('*').single()
    throwIfError(error)
    if (!data) throw new Error(`Insert failed on ${table}.`)
    return data as Row
  }

  private async updateOne(table: string, id: string, row: Row): Promise<Row> {
    const { data, error } = await this.client
      .from(table)
      .update(row)
      .eq('id', id)
      .select('*')
      .single()
    throwIfError(error)
    if (!data) throw new Error(`Update failed on ${table}.`)
    return data as Row
  }
}

export function createDataAdapter(): DataAdapter {
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY
  const mode = import.meta.env.VITE_DATA_MODE
  if (mode === 'supabase' && url && key) return new SupabaseDataAdapter(url, key)
  return new LocalDataAdapter()
}

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message)
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}
function optionalText(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}
function number(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : Number(value ?? 0) || 0
}
function boolean(value: unknown): boolean {
  return value === true
}
function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}
function record(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, number] => typeof entry[1] === 'number',
    ),
  )
}

function mapUser(row: Row): User {
  return {
    id: text(row.id),
    email: text(row.email),
    displayName: text(row.display_name),
    ...(optionalText(row.avatar_url) ? { avatarUrl: text(row.avatar_url) } : {}),
    role: (text(row.role) || 'public') as User['role'],
    teamIds: strings(row.team_ids),
    active: row.active === undefined ? true : boolean(row.active),
    createdAt: text(row.created_at),
  }
}

function mapGame(row: Row): Game {
  const statistics = Array.isArray(row.statistics) ? (row.statistics as Row[]) : []
  return {
    id: text(row.id),
    name: text(row.name),
    description: text(row.description),
    developer: text(row.developer),
    logoUrl: text(row.logo_url),
    category: text(row.category),
    mode: text(row.mode),
    minTeamSize: number(row.min_team_size),
    maxTeamSize: number(row.max_team_size),
    scoringConfig: record(row.scoring_config),
    statistics: statistics.map((item) => ({
      id: text(item.id),
      gameId: text(item.game_id),
      key: text(item.key),
      label: text(item.label),
      valueType: (text(item.value_type) || 'number') as Game['statistics'][number]['valueType'],
      appliesTo: (text(item.applies_to) || 'team') as Game['statistics'][number]['appliesTo'],
      required: boolean(item.required),
    })),
    active: boolean(row.active),
    createdAt: text(row.created_at),
  }
}

function mapTeam(row: Row): Team {
  return {
    id: text(row.id),
    name: text(row.name),
    tag: text(row.tag),
    description: text(row.description),
    logoUrl: text(row.logo_url),
    captainId: text(row.captain_id),
    gameIds: strings(row.game_ids),
    status: (text(row.status) || 'active') as Team['status'],
    createdAt: text(row.created_at),
  }
}

function mapPlayer(row: Row): Player {
  return {
    id: text(row.id),
    ...(optionalText(row.user_id) ? { userId: text(row.user_id) } : {}),
    username: text(row.username),
    displayName: text(row.display_name),
    avatarUrl: text(row.avatar_url),
    country: text(row.country),
    gameIds: strings(row.game_ids),
    gameUserId: text(row.game_user_id),
    ...(optionalText(row.team_id) ? { teamId: text(row.team_id) } : {}),
    verified: boolean(row.verified),
    ...(optionalText(row.email) ? { email: text(row.email) } : {}),
    ...(optionalText(row.phone) ? { phone: text(row.phone) } : {}),
    createdAt: text(row.created_at),
  }
}

function mapTournament(row: Row): Tournament {
  return {
    id: text(row.id),
    name: text(row.name),
    slug: text(row.slug),
    description: text(row.description),
    gameId: text(row.game_id),
    format: (text(row.format) || 'single_elimination') as Tournament['format'],
    category: text(row.category),
    individual: boolean(row.individual),
    logoUrl: text(row.logo_url),
    bannerUrl: text(row.banner_url),
    status: (text(row.status) || 'draft') as Tournament['status'],
    visibility: (text(row.visibility) || 'public') as Tournament['visibility'],
    registrationStart: text(row.registration_start),
    registrationEnd: text(row.registration_end),
    startAt: text(row.starts_at),
    endAt: text(row.ends_at),
    minTeams: number(row.min_teams),
    maxTeams: number(row.max_teams),
    prizePool: number(row.prize_pool),
    rules: text(row.rules),
    tieBreakers: strings(row.tie_breakers),
    createdBy: text(row.created_by),
    createdAt: text(row.created_at),
  }
}

function mapRegistration(row: Row): Registration {
  return {
    id: text(row.id),
    tournamentId: text(row.tournament_id),
    ...(optionalText(row.team_id) ? { teamId: text(row.team_id) } : {}),
    ...(optionalText(row.player_id) ? { playerId: text(row.player_id) } : {}),
    status: (text(row.status) || 'pending') as Registration['status'],
    submittedAt: text(row.submitted_at),
    ...(optionalText(row.decided_at) ? { decidedAt: text(row.decided_at) } : {}),
    ...(optionalText(row.decided_by) ? { decidedBy: text(row.decided_by) } : {}),
    ...(optionalText(row.notes) ? { notes: text(row.notes) } : {}),
  }
}

function mapMatch(row: Row): Match {
  return {
    id: text(row.id),
    tournamentId: text(row.tournament_id),
    stage: text(row.stage),
    round: number(row.round),
    roundLabel: text(row.round_label),
    matchOrder: number(row.match_order),
    ...(row.bracket_position !== null && row.bracket_position !== undefined
      ? { bracketPosition: number(row.bracket_position) }
      : {}),
    ...(optionalText(row.group_id) ? { groupId: text(row.group_id) } : {}),
    teamAId: optionalText(row.team_a_id) ?? null,
    teamBId: optionalText(row.team_b_id) ?? null,
    ...(optionalText(row.bye_team_id) ? { byeTeamId: text(row.bye_team_id) } : {}),
    scheduledAt: text(row.scheduled_at),
    status: (text(row.status) || 'scheduled') as Match['status'],
    ...(optionalText(row.official_id) ? { officialId: text(row.official_id) } : {}),
    ...(optionalText(row.next_winner_match_id)
      ? { nextWinnerMatchId: text(row.next_winner_match_id) }
      : {}),
    ...(optionalText(row.next_loser_match_id)
      ? { nextLoserMatchId: text(row.next_loser_match_id) }
      : {}),
    ...(optionalText(row.winner_team_id) ? { winnerTeamId: text(row.winner_team_id) } : {}),
    ...(optionalText(row.stream_url) ? { streamUrl: text(row.stream_url) } : {}),
  }
}

function mapResult(row: Row): MatchResult {
  return {
    id: text(row.id),
    matchId: text(row.match_id),
    teamAScore: number(row.team_a_score),
    teamBScore: number(row.team_b_score),
    winnerTeamId: optionalText(row.winner_team_id) ?? null,
    status: (text(row.status) || 'pending') as MatchResult['status'],
    submittedBy: text(row.submitted_by),
    submittedAt: text(row.submitted_at),
    ...(optionalText(row.verified_by) ? { verifiedBy: text(row.verified_by) } : {}),
    ...(optionalText(row.verified_at) ? { verifiedAt: text(row.verified_at) } : {}),
    ...(optionalText(row.notes) ? { notes: text(row.notes) } : {}),
    statistics: record(row.statistics),
  }
}

function mapScorecard(row: Row): Scorecard {
  return {
    id: text(row.id),
    matchId: text(row.match_id),
    gameId: text(row.game_id),
    ...(optionalText(row.team_id) ? { teamId: text(row.team_id) } : {}),
    ...(optionalText(row.player_id) ? { playerId: text(row.player_id) } : {}),
    values: record(row.values),
    createdBy: text(row.created_by),
    createdAt: text(row.created_at),
  }
}

function mapAudit(row: Row): AuditLog {
  return {
    id: text(row.id),
    actorId: text(row.actor_id),
    action: text(row.action),
    entityType: text(row.entity_type),
    entityId: text(row.entity_id),
    metadata: Object.fromEntries(
      Object.entries(record(row.metadata)).map(([key, value]) => [key, String(value)]),
    ),
    createdAt: text(row.created_at),
  }
}

function mapNotification(row: Row): Notification {
  return {
    id: text(row.id),
    userId: text(row.user_id),
    title: text(row.title),
    body: text(row.body),
    read: boolean(row.read),
    createdAt: text(row.created_at),
  }
}

function toGameRow(patch: Partial<Game>): Row {
  const row: Row = {}
  if (patch.name !== undefined) row.name = patch.name
  if (patch.description !== undefined) row.description = patch.description
  if (patch.developer !== undefined) row.developer = patch.developer
  if (patch.logoUrl !== undefined) row.logo_url = patch.logoUrl
  if (patch.category !== undefined) row.category = patch.category
  if (patch.mode !== undefined) row.mode = patch.mode
  if (patch.minTeamSize !== undefined) row.min_team_size = patch.minTeamSize
  if (patch.maxTeamSize !== undefined) row.max_team_size = patch.maxTeamSize
  if (patch.scoringConfig !== undefined) row.scoring_config = patch.scoringConfig
  if (patch.active !== undefined) row.active = patch.active
  if (patch.name !== undefined) row.slug = slugify(patch.name)
  return row
}

function toTournamentRow(patch: Partial<Tournament>): Row {
  const row: Row = {}
  if (patch.name !== undefined) row.name = patch.name
  if (patch.slug !== undefined) row.slug = patch.slug
  if (patch.description !== undefined) row.description = patch.description
  if (patch.gameId !== undefined) row.game_id = patch.gameId
  if (patch.format !== undefined) row.format = patch.format
  if (patch.category !== undefined) row.category = patch.category
  if (patch.individual !== undefined) row.individual = patch.individual
  if (patch.logoUrl !== undefined) row.logo_url = patch.logoUrl
  if (patch.bannerUrl !== undefined) row.banner_url = patch.bannerUrl
  if (patch.status !== undefined) row.status = patch.status
  if (patch.visibility !== undefined) row.visibility = patch.visibility
  if (patch.registrationStart !== undefined) row.registration_start = patch.registrationStart
  if (patch.registrationEnd !== undefined) row.registration_end = patch.registrationEnd
  if (patch.startAt !== undefined) row.starts_at = patch.startAt
  if (patch.endAt !== undefined) row.ends_at = patch.endAt
  if (patch.minTeams !== undefined) row.min_teams = patch.minTeams
  if (patch.maxTeams !== undefined) row.max_teams = patch.maxTeams
  if (patch.prizePool !== undefined) row.prize_pool = patch.prizePool
  if (patch.rules !== undefined) row.rules = patch.rules
  if (patch.tieBreakers !== undefined) row.tie_breakers = patch.tieBreakers
  return row
}

function toTeamRow(input: Partial<Team>): Row {
  const row: Row = {}
  if (input.name !== undefined) row.name = input.name
  if (input.tag !== undefined) row.tag = input.tag
  if (input.description !== undefined) row.description = input.description
  if (input.logoUrl !== undefined) row.logo_url = input.logoUrl
  if (input.captainId !== undefined) row.captain_id = input.captainId
  if (input.gameIds !== undefined) row.game_ids = input.gameIds
  if (input.status !== undefined) row.status = input.status
  return row
}

function toPlayerRow(input: Partial<Player>): Row {
  const row: Row = {}
  if (input.userId !== undefined) row.user_id = input.userId
  if (input.username !== undefined) row.username = input.username
  if (input.displayName !== undefined) row.display_name = input.displayName
  if (input.avatarUrl !== undefined) row.avatar_url = input.avatarUrl
  if (input.country !== undefined) row.country = input.country
  if (input.gameIds !== undefined) row.game_ids = input.gameIds
  if (input.gameUserId !== undefined) row.game_user_id = input.gameUserId
  if (input.teamId !== undefined) row.team_id = input.teamId
  if (input.verified !== undefined) row.verified = input.verified
  if (input.email !== undefined) row.email = input.email
  if (input.phone !== undefined) row.phone = input.phone
  return row
}
