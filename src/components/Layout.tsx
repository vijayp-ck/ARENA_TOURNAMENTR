import type { ReactNode, SVGProps } from 'react'
import { Link, NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Bell,
  CalendarDays,
  Clapperboard,
  FileCheck2,
  Gamepad2,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  Settings,
  ShieldCheck,
  Swords,
  Trophy,
  Users,
} from 'lucide-react'
import { useArena } from '@/hooks/useArena'
import type { UserRole } from '@/types/domain'
import { cn, titleCase } from '@/lib/utils'

const adminNav = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, roles: ['super_admin', 'tournament_admin'] },
  { to: '/admin/tournaments', label: 'Tournaments', icon: Trophy, roles: ['super_admin', 'tournament_admin'] },
  { to: '/admin/games', label: 'Games', icon: Gamepad2, roles: ['super_admin', 'tournament_admin'] },
  { to: '/admin/teams', label: 'Teams', icon: Users, roles: ['super_admin', 'tournament_admin', 'team_manager'] },
  { to: '/admin/players', label: 'Players', icon: ShieldCheck, roles: ['super_admin', 'tournament_admin', 'team_manager'] },
  { to: '/admin/registrations', label: 'Registrations', icon: FileCheck2, roles: ['super_admin', 'tournament_admin', 'team_manager'] },
  { to: '/admin/fixtures', label: 'Fixtures', icon: CalendarDays, roles: ['super_admin', 'tournament_admin'] },
  { to: '/admin/matches', label: 'Matches', icon: Swords, roles: ['super_admin', 'tournament_admin', 'match_official', 'team_manager'] },
  { to: '/admin/results', label: 'Results', icon: ClipboardIcon, roles: ['super_admin', 'tournament_admin', 'match_official'] },
  { to: '/admin/scorecards', label: 'Scorecards', icon: ScrollText, roles: ['super_admin', 'tournament_admin', 'match_official'] },
  { to: '/admin/reports', label: 'Reports', icon: BarChart3, roles: ['super_admin', 'tournament_admin'] },
  { to: '/admin/audit', label: 'Audit Log', icon: Clapperboard, roles: ['super_admin', 'tournament_admin'] },
  { to: '/admin/settings', label: 'Settings', icon: Settings, roles: ['super_admin', 'tournament_admin', 'match_official', 'team_manager', 'player'] },
] as const

function ClipboardIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="8" y="3" width="8" height="4" rx="1" />
      <path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2" />
      <path d="m9 14 2 2 4-4" />
    </svg>
  )
}

export function PublicLayout() {
  const { user, signOut } = useArena()
  return (
    <div className="min-h-screen bg-arena-ink text-slate-100">
      <header className="sticky top-0 z-40 border-b border-arena-line bg-arena-ink/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <Link to="/" className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-arena-cyan to-arena-violet text-arena-ink">
              <Trophy size={19} />
            </span>
            <span className="font-display text-lg font-bold tracking-wide text-white">ARENA LEAGUE</span>
          </Link>
          <nav className="hidden items-center gap-6 text-sm text-arena-muted md:flex">
            <NavLink to="/tournaments" className={({ isActive }) => (isActive ? 'text-white' : 'hover:text-white')}>Tournaments</NavLink>
            <NavLink to="/teams" className={({ isActive }) => (isActive ? 'text-white' : 'hover:text-white')}>Teams</NavLink>
            <NavLink to="/players" className={({ isActive }) => (isActive ? 'text-white' : 'hover:text-white')}>Players</NavLink>
            <NavLink to="/leaderboard" className={({ isActive }) => (isActive ? 'text-white' : 'hover:text-white')}>Leaderboard</NavLink>
          </nav>
          <div className="flex items-center gap-3">
            {user ? (
              <>
                <Link to="/admin" className="hidden rounded-lg border border-arena-line px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-arena-cyan sm:block">
                  Console
                </Link>
                <button type="button" onClick={() => void signOut()} className="rounded-lg p-2 text-arena-muted hover:text-white" aria-label="Sign out">
                  <LogOut size={18} />
                </button>
              </>
            ) : (
              <Link to="/login" className="rounded-lg bg-arena-cyan px-3 py-1.5 text-xs font-bold text-arena-ink">
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <Outlet />
      </main>
      <footer className="border-t border-arena-line px-6 py-8 text-center text-xs text-arena-muted">
        ARENA LEAGUE · Synthetic demonstration platform · Built for deterministic tournament operations
      </footer>
    </div>
  )
}

export function AdminLayout() {
  const { user, snapshot, adapter, signOut } = useArena()
  const navigate = useNavigate()
  const unread = snapshot.notifications.filter((item) => item.userId === user?.id && !item.read).length
  const visibleNav = adminNav.filter((item) => user && (item.roles as readonly UserRole[]).includes(user.role))

  return (
    <div className="min-h-screen bg-arena-ink text-slate-100">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-arena-line bg-arena-panel lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-arena-line px-5">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-arena-cyan to-arena-violet text-arena-ink">
            <Trophy size={18} />
          </span>
          <div>
            <p className="font-display text-sm font-bold tracking-wide text-white">ARENA LEAGUE</p>
            <p className="font-mono text-[10px] uppercase tracking-widest text-arena-cyan">Operations Console</p>
          </div>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {visibleNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/admin'}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition',
                  isActive
                    ? 'bg-arena-cyan/10 font-semibold text-arena-cyan'
                    : 'text-arena-muted hover:bg-arena-elevated hover:text-white',
                )
              }
            >
              <item.icon size={17} />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-arena-line p-4">
          <Link to="/" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-arena-muted hover:text-white">
            <Menu size={16} /> Public site
          </Link>
        </div>
      </aside>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-arena-line bg-arena-ink/90 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <span className="font-mono text-[11px] uppercase tracking-widest text-arena-muted">
              Mode: <span className={adapter.mode === 'supabase' ? 'text-arena-violet' : 'text-arena-lime'}>{adapter.mode}</span>
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span className="relative text-arena-muted">
              <Bell size={19} />
              {unread > 0 ? (
                <span className="absolute -right-2 -top-2 grid h-4 w-4 place-items-center rounded-full bg-arena-rose text-[9px] font-bold text-white">
                  {unread}
                </span>
              ) : null}
            </span>
            <div className="text-right">
              <p className="text-xs font-semibold text-white">{user?.displayName ?? 'Guest'}</p>
              <p className="font-mono text-[10px] uppercase text-arena-cyan">{user ? titleCase(user.role) : 'No role'}</p>
            </div>
            <button
              type="button"
              onClick={() => void signOut().then(() => navigate('/login'))}
              className="rounded-lg border border-arena-line p-2 text-arena-muted hover:border-arena-rose hover:text-arena-rose"
              aria-label="Sign out"
            >
              <LogOut size={17} />
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export function RequireRole({ roles, children }: { roles: UserRole[]; children: ReactNode }) {
  const { user, loading } = useArena()
  if (loading) return null
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== 'super_admin' && !roles.includes(user.role)) return <Navigate to="/admin" replace />
  return <>{children}</>
}
