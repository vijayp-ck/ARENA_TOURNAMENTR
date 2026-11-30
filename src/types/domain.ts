import type { TournamentFormat } from '@/modules/tournament/tournament-types'

export type UserRole =
  | 'super_admin'
  | 'tournament_admin'
  | 'match_official'
  | 'team_manager'
  | 'player'
  | 'public'

export type User = {
  id: string
  email: string
  displayName: string
  avatarUrl?: string
  role: UserRole
  teamIds: string[]
  active: boolean
  createdAt: string
}

export type GameStatisticDefinition = {
  id: string
  gameId: string
  key: string
  label: string
  valueType: 'number' | 'duration' | 'boolean'
  appliesTo: 'team' | 'player'
  required: boolean
}

export type Game = {
  id: string
  name: string
  description: string
  developer: string
  logoUrl: string
  category: string
  mode: string
  minTeamSize: number
  maxTeamSize: number
  scoringConfig: Record<string, number>
  statistics: GameStatisticDefinition[]
  active: boolean
  createdAt: string
}

export type Team = {
  id: string
  name: string
  tag: string
  description: string
  logoUrl: string
  captainId: string
  gameIds: string[]
  status: 'active' | 'inactive' | 'suspended'
  createdAt: string
}

export type Player = {
  id: string
  userId?: string
  username: string
  displayName: string
  avatarUrl: string
  country: string
  gameIds: string[]
  gameUserId: string
  teamId?: string
  verified: boolean
  email?: string
  phone?: string
  createdAt: string
}

export type TournamentStatus = 'draft' | 'registration' | 'active' | 'completed' | 'cancelled'
export type Visibility = 'public' | 'private'

export type Tournament = {
  id: string
  name: string
  slug: string
  description: string
  gameId: string
  format: TournamentFormat
  category: string
  individual: boolean
  logoUrl: string
  bannerUrl: string
  status: TournamentStatus
  visibility: Visibility
  registrationStart: string
  registrationEnd: string
  startAt: string
  endAt: string
  minTeams: number
  maxTeams: number
  prizePool: number
  rules: string
  tieBreakers: string[]
  createdBy: string
  createdAt: string
}

export type RegistrationStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'

export type Registration = {
  id: string
  tournamentId: string
  teamId?: string
  playerId?: string
  status: RegistrationStatus
  submittedAt: string
  decidedAt?: string
  decidedBy?: string
  notes?: string
}

export type MatchStatus = 'scheduled' | 'live' | 'completed' | 'cancelled' | 'walkover'

export type Match = {
  id: string
  tournamentId: string
  stage: string
  round: number
  roundLabel: string
  matchOrder: number
  bracketPosition?: number
  groupId?: string
  teamAId: string | null
  teamBId: string | null
  byeTeamId?: string
  scheduledAt: string
  status: MatchStatus
  officialId?: string
  nextWinnerMatchId?: string
  nextLoserMatchId?: string
  winnerTeamId?: string
  streamUrl?: string
}

export type MatchResult = {
  id: string
  matchId: string
  teamAScore: number
  teamBScore: number
  winnerTeamId: string | null
  status: 'pending' | 'verified' | 'rejected'
  submittedBy: string
  submittedAt: string
  verifiedBy?: string
  verifiedAt?: string
  notes?: string
  statistics: Record<string, number>
}

export type Scorecard = {
  id: string
  matchId: string
  gameId: string
  teamId?: string
  playerId?: string
  values: Record<string, number>
  createdBy: string
  createdAt: string
}

export type AuditLog = {
  id: string
  actorId: string
  action: string
  entityType: string
  entityId: string
  metadata: Record<string, string | number | boolean>
  createdAt: string
}

export type Notification = {
  id: string
  userId: string
  title: string
  body: string
  read: boolean
  createdAt: string
}

export type DatabaseSnapshot = {
  users: User[]
  games: Game[]
  teams: Team[]
  players: Player[]
  tournaments: Tournament[]
  registrations: Registration[]
  matches: Match[]
  results: MatchResult[]
  scorecards: Scorecard[]
  auditLogs: AuditLog[]
  notifications: Notification[]
}

export type DashboardMetrics = {
  activeTournaments: number
  registeredTeams: number
  totalPlayers: number
  matchesToday: number
  pendingResults: number
  pendingRegistrations: number
  completedMatches: number
  prizePool: number
}

export type ReportRow = {
  label: string
  value: number
  secondary?: number
}
