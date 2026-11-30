export type TournamentFormat =
  | 'single_elimination'
  | 'double_elimination'
  | 'round_robin'
  | 'group_stage_knockout'

export type ParticipantKind = 'team' | 'player'

export type FixtureTeam = {
  id: string
  name: string
  seed?: number
  groupId?: string
  rating?: number
}

export type FixtureStage =
  | 'league'
  | 'group_stage'
  | 'winners'
  | 'losers'
  | 'grand_final'
  | 'knockout'
  | 'third_place'

export type FixtureMatch = {
  id: string
  tournamentId: string
  stage: FixtureStage
  round: number
  roundLabel: string
  order: number
  bracketPosition?: number
  groupId?: string
  teamAId: string | null
  teamBId: string | null
  byeTeamId?: string
  scheduledAt?: string
  winnerTeamId?: string
  nextWinnerMatchId?: string
  nextLoserMatchId?: string
}

export type FixtureOptions = {
  tournamentId: string
  format: TournamentFormat
  minTeams?: number
  maxTeams?: number
  groupCount?: number
  advancePerGroup?: number
  thirdPlaceMatch?: boolean
  bracketReset?: boolean
  homeAndAway?: boolean
  startTime?: string
  roundDurationMinutes?: number
  idPrefix?: string
}

export type FixtureValidationResult = {
  valid: boolean
  errors: string[]
  warnings: string[]
}

export type FixtureGenerationResult = {
  matches: FixtureMatch[]
  groupIds: string[]
  byeTeams: string[]
  warnings: string[]
}

export type ResultStatus = 'pending' | 'verified' | 'rejected'

export type FixtureResult = {
  matchId: string
  teamAScore: number
  teamBScore: number
  winnerTeamId: string | null
  status: ResultStatus
  submittedBy?: string
  verifiedBy?: string
}

export type StandingRow = {
  entityId: string
  entityName: string
  groupId?: string
  played: number
  wins: number
  draws: number
  losses: number
  points: number
  scoreFor: number
  scoreAgainst: number
  scoreDifference: number
  winPercentage: number
  streak: string
}

export type StandingInput = {
  id: string
  name: string
  groupId?: string
}

export type StandingMatch = {
  teamAId: string | null
  teamBId: string | null
  winnerTeamId?: string | null
  teamAScore?: number
  teamBScore?: number
  resultStatus?: ResultStatus
}

export type StandingRules = {
  winPoints?: number
  drawPoints?: number
  lossPoints?: number
  tieBreakers?: string[]
}
