import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type {
  DatabaseSnapshot,
  DashboardMetrics,
  Game,
  Match,
  Player,
  Team,
  Tournament,
  User,
  UserRole,
} from '@/types/domain'
import { createDataAdapter } from '@/services/supabaseAdapter'
import type { DataAdapter } from '@/services/dataAdapter'

const emptySnapshot: DatabaseSnapshot = {
  users: [],
  games: [],
  teams: [],
  players: [],
  tournaments: [],
  registrations: [],
  matches: [],
  results: [],
  scorecards: [],
  auditLogs: [],
  notifications: [],
}

type ArenaContextValue = {
  snapshot: DatabaseSnapshot
  user: User | null
  loading: boolean
  adapter: DataAdapter
  signIn: (email: string, password: string) => Promise<User>
  signOut: () => Promise<void>
  refresh: () => Promise<void>
  can: (roles: UserRole[]) => boolean
}

const ArenaContext = createContext<ArenaContextValue | null>(null)

export function ArenaProvider({ children }: { children: ReactNode }) {
  const adapter = useMemo(() => createDataAdapter(), [])
  const [snapshot, setSnapshot] = useState<DatabaseSnapshot>(emptySnapshot)
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    const [nextSnapshot, nextUser] = await Promise.all([
      adapter.getSnapshot(),
      adapter.currentUser(),
    ])
    setSnapshot(nextSnapshot)
    setUser(nextUser)
  }, [adapter])

  useEffect(() => {
    let active = true
    void Promise.all([adapter.getSnapshot(), adapter.currentUser()])
      .then(([nextSnapshot, nextUser]) => {
        if (!active) return
        setSnapshot(nextSnapshot)
        setUser(nextUser)
        setLoading(false)
      })
      .catch(() => {
        if (active) setLoading(false)
      })
    const unsubscribe = adapter.subscribe((nextSnapshot) => {
      if (active) setSnapshot(nextSnapshot)
    })
    return () => {
      active = false
      unsubscribe()
    }
  }, [adapter])

  const signIn = useCallback(
    async (email: string, password: string) => {
      const signedIn = await adapter.signIn(email, password)
      setUser(signedIn)
      return signedIn
    },
    [adapter],
  )

  const signOut = useCallback(async () => {
    await adapter.signOut()
    setUser(null)
  }, [adapter])

  const can = useCallback(
    (roles: UserRole[]) => {
      if (!user) return false
      if (user.role === 'super_admin') return true
      return roles.includes(user.role)
    },
    [user],
  )

  const value = useMemo<ArenaContextValue>(
    () => ({ snapshot, user, loading, adapter, signIn, signOut, refresh, can }),
    [snapshot, user, loading, adapter, signIn, signOut, refresh, can],
  )

  return <ArenaContext.Provider value={value}>{children}</ArenaContext.Provider>
}

export function useArena(): ArenaContextValue {
  const context = useContext(ArenaContext)
  if (!context) throw new Error('useArena must be used inside ArenaProvider.')
  return context
}

export function useEntityLookups() {
  const { snapshot } = useArena()
  return useMemo(() => {
    const games = new Map(snapshot.games.map((game) => [game.id, game]))
    const teams = new Map(snapshot.teams.map((team) => [team.id, team]))
    const players = new Map(snapshot.players.map((player) => [player.id, player]))
    const users = new Map(snapshot.users.map((item) => [item.id, item]))
    const tournaments = new Map(snapshot.tournaments.map((tournament) => [tournament.id, tournament]))
    return {
      game: (id: string | undefined): Game | undefined => (id ? games.get(id) : undefined),
      team: (id: string | null | undefined): Team | undefined => (id ? teams.get(id) : undefined),
      player: (id: string | undefined): Player | undefined => (id ? players.get(id) : undefined),
      user: (id: string | undefined): User | undefined => (id ? users.get(id) : undefined),
      tournament: (id: string | undefined): Tournament | undefined =>
        id ? tournaments.get(id) : undefined,
    }
  }, [snapshot])
}

export function useTournament(id: string | undefined): Tournament | undefined {
  const { snapshot } = useArena()
  return snapshot.tournaments.find((tournament) => tournament.id === id || tournament.slug === id)
}

export function useMatch(id: string | undefined): Match | undefined {
  const { snapshot } = useArena()
  return snapshot.matches.find((match) => match.id === id)
}

export function useDashboardMetrics(): DashboardMetrics {
  const { snapshot } = useArena()
  return useMemo(() => {
    const now = Date.now()
    const week = 7 * 24 * 60 * 60 * 1000
    return {
      activeTournaments: snapshot.tournaments.filter((item) => item.status === 'active').length,
      registeredTeams: snapshot.registrations.filter((item) => item.status === 'approved').length,
      totalPlayers: snapshot.players.length,
      matchesToday: snapshot.matches.filter((match) => {
        const time = new Date(match.scheduledAt).getTime()
        return time >= now - 24 * 60 * 60 * 1000 && time <= now + week
      }).length,
      pendingResults: snapshot.results.filter((item) => item.status === 'pending').length,
      pendingRegistrations: snapshot.registrations.filter((item) => item.status === 'pending').length,
      completedMatches: snapshot.matches.filter((match) => match.status === 'completed').length,
      prizePool: snapshot.tournaments
        .filter((item) => item.status === 'active')
        .reduce((sum, item) => sum + item.prizePool, 0),
    }
  }, [snapshot])
}
