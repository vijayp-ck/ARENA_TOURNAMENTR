import { Link } from 'react-router-dom'
import { ArrowUpRight, CalendarDays, ClipboardList, FileCheck2, Trophy, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { ReportBarChart, ReportPieChart } from '@/components/Charts'
import { DataTable, EmptyState, PageHeader, StatCard, secondaryButtonClass } from '@/components/ui'
import type { DataTableColumn } from '@/components/ui'
import { useArena, useDashboardMetrics, useEntityLookups } from '@/hooks/useArena'
import { formatCurrency, formatDate, formatRelative, titleCase } from '@/lib/utils'
import type { AuditLog, ReportRow } from '@/types/domain'

const quickLinks: { to: string; label: string; description: string; icon: LucideIcon }[] = [
  {
    to: '/admin/tournaments',
    label: 'Manage tournaments',
    description: 'Create events, set rules, and open registration.',
    icon: Trophy,
  },
  {
    to: '/admin/results',
    label: 'Review results',
    description: 'Verify or reject submitted match scores.',
    icon: ClipboardList,
  },
  {
    to: '/admin/registrations',
    label: 'Decide registrations',
    description: 'Approve teams and players waiting for a decision.',
    icon: FileCheck2,
  },
]

export function DashboardPage() {
  const { snapshot } = useArena()
  const lookups = useEntityLookups()
  const metrics = useDashboardMetrics()

  const registrationsByTournament: ReportRow[] = (() => {
    const counts = new Map<string, ReportRow>()
    for (const registration of snapshot.registrations) {
      const tournament = lookups.tournament(registration.tournamentId)
      const label = tournament?.name ?? 'Unassigned'
      const row = counts.get(label)
      if (row) row.value += 1
      else counts.set(label, { label, value: 1 })
    }
    return [...counts.values()].slice(0, 8)
  })()

  const matchStatuses: ReportRow[] = (
    ['scheduled', 'live', 'completed', 'cancelled', 'walkover'] as const
  )
    .map((status) => ({
      label: titleCase(status),
      value: snapshot.matches.filter((match) => match.status === status).length,
    }))
    .filter((row) => row.value > 0)

  const recentActivity = [...snapshot.auditLogs]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 6)

  const activityColumns: DataTableColumn<AuditLog>[] = [
    {
      key: 'actor',
      header: 'Actor',
      render: (log) => (
        <span className="text-white">{lookups.user(log.actorId)?.displayName ?? log.actorId}</span>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (log) => <span className="font-mono text-xs text-arena-cyan">{log.action}</span>,
    },
    {
      key: 'entity',
      header: 'Entity',
      render: (log) => <span className="font-mono text-xs text-arena-muted">{log.entityId}</span>,
    },
    {
      key: 'when',
      header: 'When',
      render: (log) => (
        <span className="text-xs text-arena-muted">{formatRelative(log.createdAt)}</span>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations console"
        title="Command center"
        description="Live pulse across tournaments, registrations, fixtures, and match verification."
        actions={
          <Link to="/admin/fixtures" className={secondaryButtonClass}>
            <CalendarDays size={16} /> Generate fixtures
          </Link>
        }
      />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Active tournaments"
          value={metrics.activeTournaments}
          hint="Currently live"
          icon={Trophy}
          tone="cyan"
        />
        <StatCard
          label="Approved teams"
          value={metrics.registeredTeams}
          hint="Across all events"
          icon={Users}
          tone="violet"
        />
        <StatCard
          label="Total players"
          value={metrics.totalPlayers}
          hint="Registered profiles"
          icon={Users}
          tone="lime"
        />
        <StatCard
          label="Matches this week"
          value={metrics.matchesToday}
          hint="Upcoming schedule window"
          icon={CalendarDays}
          tone="rose"
        />
        <StatCard
          label="Pending results"
          value={metrics.pendingResults}
          hint="Awaiting verification"
          icon={ClipboardList}
          tone="rose"
        />
        <StatCard
          label="Pending registrations"
          value={metrics.pendingRegistrations}
          hint="Awaiting decision"
          icon={FileCheck2}
          tone="cyan"
        />
        <StatCard
          label="Completed matches"
          value={metrics.completedMatches}
          hint="Verified fixtures finished"
          icon={Trophy}
          tone="violet"
        />
        <StatCard
          label="Active prize pool"
          value={formatCurrency(metrics.prizePool)}
          hint="Across active events"
          icon={Trophy}
          tone="lime"
        />
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        {registrationsByTournament.length > 0 ? (
          <ReportBarChart data={registrationsByTournament} title="Registrations by tournament" />
        ) : (
          <EmptyState
            title="No registrations to chart"
            description="Registration volume will appear once teams and players apply."
          />
        )}
        {matchStatuses.length > 0 ? (
          <ReportPieChart data={matchStatuses} title="Match status distribution" />
        ) : (
          <EmptyState
            title="No matches to chart"
            description="Generate fixtures to see the live match status mix."
          />
        )}
      </section>

      <section className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">Recent audit activity</h2>
            <Link to="/admin/audit" className="text-xs text-arena-cyan hover:underline">
              Full log
            </Link>
          </div>
          {recentActivity.length > 0 ? (
            <DataTable
              rows={recentActivity}
              columns={activityColumns}
              emptyMessage="No audit activity recorded yet."
            />
          ) : (
            <EmptyState
              title="No activity yet"
              description="Administrative actions will be recorded here automatically."
            />
          )}
        </div>

        <div className="space-y-4">
          <h2 className="font-display text-lg font-semibold text-white">Quick links</h2>
          <div className="space-y-3">
            {quickLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="group flex items-start justify-between gap-3 rounded-2xl border border-arena-line bg-arena-panel p-4 transition hover:border-arena-cyan/50"
              >
                <div className="flex gap-3">
                  <span className="rounded-xl bg-arena-cyan/10 p-2 text-arena-cyan">
                    <link.icon size={18} />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{link.label}</p>
                    <p className="mt-1 text-xs text-arena-muted">{link.description}</p>
                  </div>
                </div>
                <ArrowUpRight size={16} className="mt-1 text-arena-muted group-hover:text-white" />
              </Link>
            ))}
          </div>
          <p className="text-xs text-arena-muted">
            Last refreshed data snapshot: {formatDate(new Date().toISOString(), 'MMM d, HH:mm')}
          </p>
        </div>
      </section>
    </div>
  )
}
