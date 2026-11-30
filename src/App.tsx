import { Navigate, Route, Routes } from 'react-router-dom'
import { AdminLayout, PublicLayout, RequireRole } from '@/components/Layout'
import { LoadingState } from '@/components/ui'
import { useArena } from '@/hooks/useArena'
import { HomePage } from '@/pages/public/HomePage'
import { TournamentsPage } from '@/pages/public/TournamentsPage'
import { TournamentDetailPage } from '@/pages/public/TournamentDetailPage'
import { MatchDetailPage } from '@/pages/public/MatchDetailPage'
import { TeamsPage } from '@/pages/public/TeamsPage'
import { TeamDetailPage } from '@/pages/public/TeamDetailPage'
import { PlayersPage } from '@/pages/public/PlayersPage'
import { PlayerDetailPage } from '@/pages/public/PlayerDetailPage'
import { LeaderboardPage } from '@/pages/public/LeaderboardPage'
import { LoginPage } from '@/pages/LoginPage'
import { DashboardPage } from '@/pages/admin/DashboardPage'
import { AdminTournamentsPage } from '@/pages/admin/AdminTournamentsPage'
import { TournamentFormPage } from '@/pages/admin/TournamentFormPage'
import { AdminGamesPage } from '@/pages/admin/AdminGamesPage'
import { AdminTeamsPage } from '@/pages/admin/AdminTeamsPage'
import { AdminPlayersPage } from '@/pages/admin/AdminPlayersPage'
import { AdminRegistrationsPage } from '@/pages/admin/AdminRegistrationsPage'
import { AdminFixturesPage } from '@/pages/admin/AdminFixturesPage'
import { AdminMatchesPage } from '@/pages/admin/AdminMatchesPage'
import { AdminResultsPage } from '@/pages/admin/AdminResultsPage'
import { AdminScorecardsPage } from '@/pages/admin/AdminScorecardsPage'
import { AdminReportsPage } from '@/pages/admin/AdminReportsPage'
import { AdminAuditPage } from '@/pages/admin/AdminAuditPage'
import { AdminSettingsPage } from '@/pages/admin/AdminSettingsPage'
import { NotFoundPage } from '@/pages/NotFoundPage'

const adminRoles = ['super_admin', 'tournament_admin', 'match_official', 'team_manager', 'player'] as const
const managerRoles = ['super_admin', 'tournament_admin'] as const
const operationsRoles = ['super_admin', 'tournament_admin', 'match_official'] as const
const managerExtendedRoles = ['super_admin', 'tournament_admin', 'team_manager'] as const

export default function App() {
  const { loading } = useArena()
  if (loading) return <LoadingState />

  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/tournaments" element={<TournamentsPage />} />
        <Route path="/tournaments/:id" element={<TournamentDetailPage />} />
        <Route path="/matches/:id" element={<MatchDetailPage />} />
        <Route path="/teams" element={<TeamsPage />} />
        <Route path="/teams/:id" element={<TeamDetailPage />} />
        <Route path="/players" element={<PlayersPage />} />
        <Route path="/players/:id" element={<PlayerDetailPage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/admin"
        element={
          <RequireRole roles={[...adminRoles]}>
            <AdminLayout />
          </RequireRole>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="tournaments" element={<RequireRole roles={[...managerRoles]}><AdminTournamentsPage /></RequireRole>} />
        <Route path="tournaments/new" element={<RequireRole roles={[...managerRoles]}><TournamentFormPage /></RequireRole>} />
        <Route path="tournaments/:id/edit" element={<RequireRole roles={[...managerRoles]}><TournamentFormPage /></RequireRole>} />
        <Route path="games" element={<RequireRole roles={[...managerRoles]}><AdminGamesPage /></RequireRole>} />
        <Route path="teams" element={<RequireRole roles={[...managerExtendedRoles]}><AdminTeamsPage /></RequireRole>} />
        <Route path="players" element={<RequireRole roles={[...managerExtendedRoles]}><AdminPlayersPage /></RequireRole>} />
        <Route path="registrations" element={<RequireRole roles={[...managerExtendedRoles]}><AdminRegistrationsPage /></RequireRole>} />
        <Route path="fixtures" element={<RequireRole roles={[...managerRoles]}><AdminFixturesPage /></RequireRole>} />
        <Route path="matches" element={<RequireRole roles={[...operationsRoles, 'team_manager']}> <AdminMatchesPage /> </RequireRole>} />
        <Route path="results" element={<RequireRole roles={[...operationsRoles]}><AdminResultsPage /></RequireRole>} />
        <Route path="scorecards" element={<RequireRole roles={[...operationsRoles]}><AdminScorecardsPage /></RequireRole>} />
        <Route path="reports" element={<RequireRole roles={[...managerRoles]}><AdminReportsPage /></RequireRole>} />
        <Route path="audit" element={<RequireRole roles={[...managerRoles]}><AdminAuditPage /></RequireRole>} />
        <Route path="settings" element={<AdminSettingsPage />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  )
}
