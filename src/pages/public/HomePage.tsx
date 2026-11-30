import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Gamepad2,
  ShieldCheck,
  Swords,
  Trophy,
  Users,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { TournamentCard } from '@/components/TournamentCard'
import {
  EmptyState,
  LoadingState,
  StatCard,
  buttonClass,
  secondaryButtonClass,
} from '@/components/ui'
import { useArena, useDashboardMetrics } from '@/hooks/useArena'
import { formatCurrency } from '@/lib/utils'

const steps: { title: string; description: string; icon: LucideIcon }[] = [
  {
    title: 'Register your squad',
    description: 'Teams submit once and managers track approval across every public event.',
    icon: Users,
  },
  {
    title: 'Get a locked fixture',
    description: 'Brackets and schedules are generated from the approved field and event format.',
    icon: CalendarDays,
  },
  {
    title: 'Report every result',
    description: 'Officials submit scores and statistics from the match page in a few clicks.',
    icon: Swords,
  },
  {
    title: 'Crown the champion',
    description: 'Verified results drive live standings, scorecards, and tournament progression.',
    icon: Trophy,
  },
]

export function HomePage() {
  const { snapshot, loading } = useArena()
  const metrics = useDashboardMetrics()

  const featured = snapshot.tournaments
    .filter(
      (tournament) =>
        tournament.visibility === 'public' &&
        (tournament.status === 'active' || tournament.status === 'registration'),
    )
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'active' ? -1 : 1
      return new Date(a.startAt).getTime() - new Date(b.startAt).getTime()
    })
    .slice(0, 3)

  if (loading) return <LoadingState label="Loading the arena…" />

  return (
    <div className="space-y-14">
      <section className="relative overflow-hidden rounded-3xl border border-arena-line bg-gradient-to-br from-arena-panel via-arena-ink to-arena-violet/10 px-6 py-14 sm:px-12 sm:py-20">
        <div className="grid-bg absolute inset-0 opacity-40" />
        <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-arena-cyan/20 blur-3xl" />
        <div className="absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-arena-violet/20 blur-3xl" />
        <div className="relative max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-arena-cyan/30 bg-arena-cyan/10 px-3 py-1 font-mono text-[11px] uppercase tracking-widest text-arena-cyan">
            <Gamepad2 size={14} /> Competitive operations, simplified
          </span>
          <h1 className="mt-6 font-display text-4xl font-black leading-tight text-white sm:text-6xl">
            Every match. Every bracket. One arena.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-arena-muted sm:text-lg">
            Run registrations, fixtures, live results, scorecards, and standings from a single
            command center built for serious competition.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/tournaments" className={buttonClass}>
              Explore tournaments <ArrowRight size={16} />
            </Link>
            <Link to="/login" className={secondaryButtonClass}>
              Sign in to console
            </Link>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs text-arena-muted">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 size={15} className="text-arena-lime" /> Verified results
            </span>
            <span className="inline-flex items-center gap-2">
              <ShieldCheck size={15} className="text-arena-cyan" /> Role-based access
            </span>
            <span className="inline-flex items-center gap-2">
              <Swords size={15} className="text-arena-violet" /> Live bracket progression
            </span>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Active tournaments"
          value={metrics.activeTournaments}
          hint="Live and ready for play"
          icon={Trophy}
          tone="cyan"
        />
        <StatCard
          label="Registered teams"
          value={metrics.registeredTeams}
          hint="Approved across all events"
          icon={Users}
          tone="violet"
        />
        <StatCard
          label="Matches scheduled"
          value={metrics.matchesToday}
          hint="Upcoming in the next seven days"
          icon={CalendarDays}
          tone="lime"
        />
        <StatCard
          label="Active prize pool"
          value={formatCurrency(metrics.prizePool)}
          hint="Across active tournaments"
          icon={Gamepad2}
          tone="rose"
        />
      </section>

      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-arena-cyan">
              Featured events
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-white">
              Active and upcoming tournaments
            </h2>
          </div>
          <Link
            to="/tournaments"
            className="inline-flex items-center gap-2 text-sm text-arena-muted hover:text-white"
          >
            View all tournaments <ArrowRight size={15} />
          </Link>
        </div>
        {featured.length === 0 ? (
          <EmptyState
            title="No featured tournaments yet"
            description="New events will appear here as soon as registration opens."
            action={
              <Link to="/tournaments" className={secondaryButtonClass}>
                Browse all events
              </Link>
            }
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {featured.map((tournament) => (
              <TournamentCard key={tournament.id} tournament={tournament} />
            ))}
          </div>
        )}
      </section>

      <section className="rounded-3xl border border-arena-line bg-arena-panel/60 p-6 sm:p-10">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-arena-cyan">How it works</p>
        <h2 className="mt-2 max-w-2xl font-display text-2xl font-bold text-white">
          From signup to champion, without the spreadsheet chaos.
        </h2>
        <div className="mt-8 grid gap-5 md:grid-cols-4">
          {steps.map((step, index) => (
            <div
              key={step.title}
              className="rounded-2xl border border-arena-line bg-arena-panel p-5"
            >
              <div className="flex items-center justify-between">
                <span className="rounded-xl bg-arena-cyan/10 p-2.5 text-arena-cyan">
                  <step.icon size={20} />
                </span>
                <span className="font-mono text-xs text-arena-muted">
                  {String(index + 1).padStart(2, '0')}
                </span>
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-white">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-arena-muted">{step.description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
