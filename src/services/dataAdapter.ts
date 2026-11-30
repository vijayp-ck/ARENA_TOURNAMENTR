import { createSyntheticSnapshot, DEMO_ACCOUNTS, fixtureOptionsFromTournament } from '@/data/synthetic'
import {
  applyFixtureResult,
  generateDoubleElimination,
  generateGroupStageKnockout,
  generateRoundRobin,
  generateSingleElimination,
  type FixtureGenerationResult,
  type FixtureMatch,
} from '@/modules/tournament'
import type {
  AuditLog,
  DatabaseSnapshot,
  Game,
  Match,
  MatchResult,
  Player,
  Registration,
  Scorecard,
  Team,
  Tournament,
  User,
} from '@/types/domain'
import { createId, slugify } from '@/lib/utils'

export type TournamentInput = Omit<Tournament, 'id' | 'createdAt' | 'createdBy' | 'slug'> & {
  slug?: string
}
export type GameInput = Omit<Game, 'id' | 'createdAt'>
export type TeamInput = Omit<Team, 'id' | 'createdAt'>
export type PlayerInput = Omit<Player, 'id' | 'createdAt'>
export type RegistrationInput = Omit<Registration, 'id' | 'submittedAt' | 'decidedAt' | 'decidedBy'>
export type ResultInput = Pick<
  MatchResult,
  'matchId' | 'teamAScore' | 'teamBScore' | 'winnerTeamId' | 'statistics'
> & { notes?: string }

export type DataAdapter = {
  mode: 'local' | 'supabase'
  getSnapshot: () => Promise<DatabaseSnapshot>
  subscribe: (listener: (snapshot: DatabaseSnapshot) => void) => () => void
  signIn: (email: string, password: string) => Promise<User>
  signOut: () => Promise<void>
  currentUser: () => Promise<User | null>
  createGame: (input: GameInput) => Promise<Game>
  updateGame: (id: string, patch: Partial<Game>) => Promise<Game>
  deleteGame: (id: string) => Promise<void>
  createTournament: (input: TournamentInput) => Promise<Tournament>
  updateTournament: (id: string, patch: Partial<Tournament>) => Promise<Tournament>
  deleteTournament: (id: string) => Promise<void>
  createTeam: (input: TeamInput) => Promise<Team>
  updateTeam: (id: string, patch: Partial<Team>) => Promise<Team>
  createPlayer: (input: PlayerInput) => Promise<Player>
  updatePlayer: (id: string, patch: Partial<Player>) => Promise<Player>
  createRegistration: (input: RegistrationInput) => Promise<Registration>
  updateRegistration: (id: string, status: Registration['status']) => Promise<Registration>
  generateFixtures: (tournamentId: string) => Promise<Match[]>
  updateMatch: (id: string, patch: Partial<Match>) => Promise<Match>
  submitResult: (input: ResultInput) => Promise<MatchResult>
  verifyResult: (resultId: string) => Promise<MatchResult>
  rejectResult: (resultId: string, reason: string) => Promise<MatchResult>
  createScorecard: (input: Omit<Scorecard, 'id' | 'createdAt'>) => Promise<Scorecard>
}

const SNAPSHOT_KEY = 'arena-league.snapshot.v1'
const USER_KEY = 'arena-league.user.v1'

export class LocalDataAdapter implements DataAdapter {
  readonly mode = 'local' as const
  private listeners = new Set<(snapshot: DatabaseSnapshot) => void>()
  private snapshot: DatabaseSnapshot

  constructor() {
    this.snapshot = loadSnapshot()
  }

  async getSnapshot(): Promise<DatabaseSnapshot> {
    return clone(this.snapshot)
  }

  subscribe(listener: (snapshot: DatabaseSnapshot) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  async signIn(email: string, password: string): Promise<User> {
    const account = DEMO_ACCOUNTS.find(
      (item) => item.email.toLowerCase() === email.trim().toLowerCase() && item.password === password,
    )
    if (!account) throw new Error('Invalid demo credentials.')
    const user = this.snapshot.users.find((item) => item.email === account.email)
    if (!user) throw new Error('Demo user is missing from local data.')
    safeStorage('setItem', USER_KEY, JSON.stringify(user))
    return clone(user)
  }

  async signOut(): Promise<void> {
    safeStorage('removeItem', USER_KEY)
  }

  async currentUser(): Promise<User | null> {
    const raw = safeStorage('getItem', USER_KEY)
    if (!raw) return null
    try {
      return JSON.parse(raw) as User
    } catch {
      return null
    }
  }

  async createGame(input: GameInput): Promise<Game> {
    const game: Game = { ...input, id: createId('game'), createdAt: new Date().toISOString() }
    this.mutate((snapshot) => snapshot.games.unshift(game))
    return clone(game)
  }

  async updateGame(id: string, patch: Partial<Game>): Promise<Game> {
    return this.updateEntity('games', id, patch, 'game.updated')
  }

  async deleteGame(id: string): Promise<void> {
    this.mutate((snapshot) => {
      snapshot.games = snapshot.games.filter((game) => game.id !== id)
    })
  }

  async createTournament(input: TournamentInput): Promise<Tournament> {
    const now = new Date().toISOString()
    const currentUser = await this.currentUser()
    const tournament: Tournament = {
      ...input,
      id: createId('tournament'),
      slug: input.slug || slugify(input.name),
      createdBy: currentUser?.id ?? 'user-admin',
      createdAt: now,
    }
    this.mutate((snapshot) => {
      snapshot.tournaments.unshift(tournament)
      snapshot.auditLogs.unshift(
        makeAudit(currentUser?.id ?? 'user-admin', 'tournament.created', tournament.id, {
          name: tournament.name,
        }),
      )
    })
    return clone(tournament)
  }

  async updateTournament(id: string, patch: Partial<Tournament>): Promise<Tournament> {
    return this.updateEntity('tournaments', id, patch, 'tournament.updated')
  }

  async deleteTournament(id: string): Promise<void> {
    this.mutate((snapshot) => {
      snapshot.tournaments = snapshot.tournaments.filter((item) => item.id !== id)
      const matchIds = new Set(
        snapshot.matches.filter((match) => match.tournamentId === id).map((match) => match.id),
      )
      snapshot.matches = snapshot.matches.filter((match) => match.tournamentId !== id)
      snapshot.results = snapshot.results.filter((result) => !matchIds.has(result.matchId))
      snapshot.scorecards = snapshot.scorecards.filter((card) => !matchIds.has(card.matchId))
      snapshot.registrations = snapshot.registrations.filter(
        (registration) => registration.tournamentId !== id,
      )
    })
  }

  async createTeam(input: TeamInput): Promise<Team> {
    const team: Team = { ...input, id: createId('team'), createdAt: new Date().toISOString() }
    this.mutate((snapshot) => snapshot.teams.unshift(team))
    return clone(team)
  }

  async updateTeam(id: string, patch: Partial<Team>): Promise<Team> {
    return this.updateEntity('teams', id, patch, 'team.updated')
  }

  async createPlayer(input: PlayerInput): Promise<Player> {
    const player: Player = { ...input, id: createId('player'), createdAt: new Date().toISOString() }
    this.mutate((snapshot) => snapshot.players.unshift(player))
    return clone(player)
  }

  async updatePlayer(id: string, patch: Partial<Player>): Promise<Player> {
    return this.updateEntity('players', id, patch, 'player.updated')
  }

  async createRegistration(input: RegistrationInput): Promise<Registration> {
    const registration: Registration = {
      ...input,
      id: createId('registration'),
      submittedAt: new Date().toISOString(),
      status: input.status ?? 'pending',
    }
    this.mutate((snapshot) => snapshot.registrations.unshift(registration))
    return clone(registration)
  }

  async updateRegistration(id: string, status: Registration['status']): Promise<Registration> {
    const currentUser = await this.currentUser()
    const now = new Date().toISOString()
    let updated: Registration | undefined
    this.mutate((snapshot) => {
      const index = snapshot.registrations.findIndex((item) => item.id === id)
      const registration = snapshot.registrations[index]
      if (!registration) throw new Error('Registration not found.')
      registration.status = status
      registration.decidedAt = now
      registration.decidedBy = currentUser?.id
      updated = registration
      snapshot.auditLogs.unshift(
        makeAudit(currentUser?.id ?? 'system', 'registration.decided', id, { status }),
      )
    })
    if (!updated) throw new Error('Registration not found.')
    return clone(updated)
  }

  async generateFixtures(tournamentId: string): Promise<Match[]> {
    const tournament = this.snapshot.tournaments.find((item) => item.id === tournamentId)
    if (!tournament) throw new Error('Tournament not found.')

    const approvedIds = new Set(
      this.snapshot.registrations
        .filter(
          (registration) =>
            registration.tournamentId === tournamentId && registration.status === 'approved',
        )
        .map((registration) => registration.teamId ?? registration.playerId ?? '')
        .filter(Boolean),
    )
    const teams = this.snapshot.teams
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

    const now = new Date().toISOString()
    const matches = generated.matches.map<Match>((match) => ({
      id: match.id,
      tournamentId,
      stage: match.stage,
      round: match.round,
      roundLabel: match.roundLabel,
      matchOrder: match.order,
      ...(match.bracketPosition !== undefined ? { bracketPosition: match.bracketPosition } : {}),
      ...(match.groupId ? { groupId: match.groupId } : {}),
      teamAId: match.teamAId,
      teamBId: match.teamBId,
      ...(match.byeTeamId ? { byeTeamId: match.byeTeamId } : {}),
      scheduledAt: match.scheduledAt ?? now,
      status: match.byeTeamId ? 'completed' : 'scheduled',
      ...(match.winnerTeamId ? { winnerTeamId: match.winnerTeamId } : {}),
      ...(match.nextWinnerMatchId ? { nextWinnerMatchId: match.nextWinnerMatchId } : {}),
      ...(match.nextLoserMatchId ? { nextLoserMatchId: match.nextLoserMatchId } : {}),
    }))

    this.mutate((snapshot) => {
      const matchIds = new Set(snapshot.matches.filter((item) => item.tournamentId === tournamentId).map((item) => item.id))
      snapshot.matches = snapshot.matches.filter(
        (item) => item.tournamentId !== tournamentId && !matchIds.has(item.id),
      )
      snapshot.matches.push(...matches)
      snapshot.results = snapshot.results.filter((result) => !matchIds.has(result.matchId))
      snapshot.scorecards = snapshot.scorecards.filter((card) => !matchIds.has(card.matchId))
    })
    return clone(matches)
  }

  async updateMatch(id: string, patch: Partial<Match>): Promise<Match> {
    let updated: Match | undefined
    this.mutate((snapshot) => {
      const index = snapshot.matches.findIndex((item) => item.id === id)
      const match = snapshot.matches[index]
      if (!match) throw new Error('Match not found.')
      snapshot.matches[index] = { ...match, ...patch }
      updated = snapshot.matches[index]
    })
    if (!updated) throw new Error('Match not found.')
    return clone(updated)
  }

  async submitResult(input: ResultInput): Promise<MatchResult> {
    const currentUser = await this.currentUser()
    if (!currentUser) throw new Error('Sign in to submit a result.')
    const match = this.snapshot.matches.find((item) => item.id === input.matchId)
    if (!match) throw new Error('Match not found.')
    const isAdmin = currentUser.role === 'super_admin' || currentUser.role === 'tournament_admin'
    if (!isAdmin && currentUser.role === 'match_official' && match.officialId !== currentUser.id) {
      throw new Error('You are not assigned to this match.')
    }

    const result: MatchResult = {
      id: createId('result'),
      matchId: input.matchId,
      teamAScore: input.teamAScore,
      teamBScore: input.teamBScore,
      winnerTeamId: input.winnerTeamId,
      status: 'pending',
      submittedBy: currentUser.id,
      submittedAt: new Date().toISOString(),
      ...(input.notes ? { notes: input.notes } : {}),
      statistics: input.statistics,
    }
    this.mutate((snapshot) => {
      snapshot.results = snapshot.results.filter((item) => item.matchId !== input.matchId)
      snapshot.results.unshift(result)
      snapshot.matches = snapshot.matches.map((item) =>
        item.id === input.matchId ? { ...item, status: 'live' as const } : item,
      )
      snapshot.auditLogs.unshift(makeAudit(currentUser.id, 'result.submitted', input.matchId, {}))
    })
    return clone(result)
  }

  async verifyResult(resultId: string): Promise<MatchResult> {
    const currentUser = await this.currentUser()
    if (!currentUser) throw new Error('Sign in to verify a result.')
    if (!['super_admin', 'tournament_admin'].includes(currentUser.role)) {
      throw new Error('Only administrators can verify results.')
    }
    let verified: MatchResult | undefined
    this.mutate((snapshot) => {
      const index = snapshot.results.findIndex((item) => item.id === resultId)
      const result = snapshot.results[index]
      if (!result) throw new Error('Result not found.')
      const match = snapshot.matches.find((item) => item.id === result.matchId)
      if (!match) throw new Error('Match not found.')
      result.status = 'verified'
      result.verifiedBy = currentUser.id
      result.verifiedAt = new Date().toISOString()
      const outcome = applyFixtureResult(snapshot.matches.map(toFixtureMatch), {
        matchId: result.matchId,
        teamAScore: result.teamAScore,
        teamBScore: result.teamBScore,
        winnerTeamId: result.winnerTeamId,
        status: 'verified',
      })
      if (outcome.errors.length > 0) throw new Error(outcome.errors.join(' '))
      snapshot.matches = outcome.matches.map((item, index) => {
        const current = snapshot.matches[index]
        if (!current) throw new Error('Match index mismatch during advancement.')
        const advanced: Match = {
          ...current,
          teamAId: item.teamAId,
          teamBId: item.teamBId,
          ...(item.winnerTeamId ? { winnerTeamId: item.winnerTeamId } : {}),
          ...(item.nextWinnerMatchId ? { nextWinnerMatchId: item.nextWinnerMatchId } : {}),
          ...(item.nextLoserMatchId ? { nextLoserMatchId: item.nextLoserMatchId } : {}),
        }
        return current.id === match.id
          ? { ...advanced, status: 'completed' as const, winnerTeamId: result.winnerTeamId ?? undefined }
          : advanced
      })
      snapshot.auditLogs.unshift(makeAudit(currentUser.id, 'result.verified', result.matchId, {}))
      verified = result
    })
    if (!verified) throw new Error('Result not found.')
    return clone(verified)
  }

  async rejectResult(resultId: string, reason: string): Promise<MatchResult> {
    const currentUser = await this.currentUser()
    if (!currentUser) throw new Error('Sign in to reject a result.')
    let rejected: MatchResult | undefined
    this.mutate((snapshot) => {
      const result = snapshot.results.find((item) => item.id === resultId)
      if (!result) throw new Error('Result not found.')
      result.status = 'rejected'
      result.verifiedBy = currentUser.id
      result.verifiedAt = new Date().toISOString()
      result.notes = reason
      snapshot.matches = snapshot.matches.map((item) =>
        item.id === result.matchId ? { ...item, status: 'scheduled' as const } : item,
      )
      snapshot.auditLogs.unshift(makeAudit(currentUser.id, 'result.rejected', result.matchId, { reason }))
      rejected = result
    })
    if (!rejected) throw new Error('Result not found.')
    return clone(rejected)
  }

  async createScorecard(input: Omit<Scorecard, 'id' | 'createdAt'>): Promise<Scorecard> {
    const scorecard: Scorecard = {
      ...input,
      id: createId('scorecard'),
      createdAt: new Date().toISOString(),
    }
    this.mutate((snapshot) => snapshot.scorecards.unshift(scorecard))
    return clone(scorecard)
  }

  private async updateEntity<K extends 'games' | 'tournaments' | 'teams' | 'players'>(
    collection: K,
    id: string,
    patch: Partial<DatabaseSnapshot[K][number]>,
    action: string,
  ): Promise<DatabaseSnapshot[K][number]> {
    const currentUser = await this.currentUser()
    let updated: DatabaseSnapshot[K][number] | undefined
    this.mutate((snapshot) => {
      const list = snapshot[collection] as Array<{ id: string }>
      const index = list.findIndex((item) => item.id === id)
      if (index === -1) throw new Error(`Entity not found: ${id}`)
      const current = list[index]
      if (!current) throw new Error(`Entity not found: ${id}`)
      const next = { ...current, ...patch }
      list[index] = next
      updated = next as DatabaseSnapshot[K][number]
      snapshot.auditLogs.unshift(makeAudit(currentUser?.id ?? 'system', action, id, {}))
    })
    if (!updated) throw new Error(`Entity not found: ${id}`)
    return clone(updated)
  }

  private mutate(callback: (snapshot: DatabaseSnapshot) => void): void {
    const draft = clone(this.snapshot)
    callback(draft)
    this.snapshot = draft
    safeStorage('setItem', SNAPSHOT_KEY, JSON.stringify(draft))
    for (const listener of this.listeners) listener(clone(this.snapshot))
  }
}

function clone<T>(value: T): T {
  if (typeof structuredClone === 'function') return structuredClone(value)
  return JSON.parse(JSON.stringify(value)) as T
}

function loadSnapshot(): DatabaseSnapshot {
  const raw = safeStorage('getItem', SNAPSHOT_KEY)
  if (raw) {
    try {
      return JSON.parse(raw) as DatabaseSnapshot
    } catch {
      safeStorage('removeItem', SNAPSHOT_KEY)
    }
  }
  const snapshot = createSyntheticSnapshot()
  safeStorage('setItem', SNAPSHOT_KEY, JSON.stringify(snapshot))
  return snapshot
}

type StorageMethod = 'getItem' | 'setItem' | 'removeItem'

function safeStorage(method: StorageMethod, key: string, value?: string): string | null {
  if (typeof window === 'undefined' || !window.localStorage) {
    return null
  }
  try {
    if (method === 'getItem') return window.localStorage.getItem(key)
    if (method === 'setItem' && value !== undefined) window.localStorage.setItem(key, value)
    if (method === 'removeItem') window.localStorage.removeItem(key)
    return null
  } catch {
    return null
  }
}

function toFixtureMatch(match: Match): FixtureMatch {
  return {
    id: match.id,
    tournamentId: match.tournamentId,
    stage: match.stage as FixtureMatch['stage'],
    round: match.round,
    roundLabel: match.roundLabel,
    order: match.matchOrder,
    ...(match.bracketPosition !== undefined ? { bracketPosition: match.bracketPosition } : {}),
    ...(match.groupId ? { groupId: match.groupId } : {}),
    teamAId: match.teamAId,
    teamBId: match.teamBId,
    ...(match.byeTeamId ? { byeTeamId: match.byeTeamId } : {}),
    ...(match.scheduledAt ? { scheduledAt: match.scheduledAt } : {}),
    ...(match.winnerTeamId ? { winnerTeamId: match.winnerTeamId } : {}),
    ...(match.nextWinnerMatchId ? { nextWinnerMatchId: match.nextWinnerMatchId } : {}),
    ...(match.nextLoserMatchId ? { nextLoserMatchId: match.nextLoserMatchId } : {}),
  }
}

function makeAudit(
  actorId: string,
  action: string,
  entityId: string,
  metadata: AuditLog['metadata'],
): AuditLog {
  return {
    id: createId('audit'),
    actorId,
    action,
    entityType: action.split('.')[0] ?? 'entity',
    entityId,
    metadata,
    createdAt: new Date().toISOString(),
  }
}
