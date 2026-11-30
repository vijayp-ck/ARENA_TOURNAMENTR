import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CalendarDays, ClipboardList, ShieldCheck, Swords } from 'lucide-react'
import { ScorecardTable } from '@/components/ScorecardTable'
import {
  DataTable,
  EmptyState,
  ErrorState,
  FormField,
  LoadingState,
  PageHeader,
  StatusBadge,
  buttonClass,
  inputClass,
  secondaryButtonClass,
} from '@/components/ui'
import type { DataTableColumn } from '@/components/ui'
import { useArena, useEntityLookups, useMatch } from '@/hooks/useArena'
import { cn, formatDate, formatRelative, titleCase } from '@/lib/utils'
import type { MatchResult } from '@/types/domain'

export function MatchDetailPage() {
  const { id } = useParams<{ id: string }>()
  const match = useMatch(id)
  const { snapshot, loading, user, adapter, refresh } = useArena()
  const lookups = useEntityLookups()
  const [teamAScore, setTeamAScore] = useState('0')
  const [teamBScore, setTeamBScore] = useState('0')
  const [winnerTeamId, setWinnerTeamId] = useState('')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const results = snapshot.results
    .filter((result) => result.matchId === match?.id)
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
  const scorecards = snapshot.scorecards.filter((card) => card.matchId === match?.id)
  const tournament = lookups.tournament(match?.tournamentId)

  const canSubmit = match
    ? user?.role === 'super_admin' ||
      user?.role === 'tournament_admin' ||
      (user?.role === 'match_official' && Boolean(match.officialId) && user.id === match.officialId)
    : false

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!match) return

    setError('')
    setSuccess('')
    const scoreA = Number(teamAScore)
    const scoreB = Number(teamBScore)
    if (
      !teamAScore.trim() ||
      !teamBScore.trim() ||
      !Number.isFinite(scoreA) ||
      !Number.isFinite(scoreB) ||
      scoreA < 0 ||
      scoreB < 0
    ) {
      setError('Enter valid non-negative scores for both teams.')
      return
    }
    if (!winnerTeamId || (winnerTeamId !== match.teamAId && winnerTeamId !== match.teamBId)) {
      setError('Select a winner from the two match participants.')
      return
    }

    setSubmitting(true)
    try {
      await adapter.submitResult({
        matchId: match.id,
        teamAScore: scoreA,
        teamBScore: scoreB,
        winnerTeamId,
        statistics: {},
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      })
      await refresh()
      setSuccess('Result submitted for administrator verification.')
      setNotes('')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to submit this result.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <LoadingState label="Loading match…" />
  if (!match) {
    return (
      <EmptyState
        title="Match not found"
        description="This match may have been removed or replaced by a newer fixture."
        action={
          <Link to="/tournaments" className={secondaryButtonClass}>
            Browse tournaments
          </Link>
        }
      />
    )
  }

  const entityName = (entityId: string | null | undefined) => {
    if (!entityId) return 'TBD'
    return lookups.team(entityId)?.name ?? lookups.player(entityId)?.displayName ?? entityId
  }

  const resultColumns: DataTableColumn<MatchResult>[] = [
    {
      key: 'score',
      header: 'Score',
      render: (result) => (
        <span className="font-mono text-white">
          {result.teamAScore} – {result.teamBScore}
        </span>
      ),
    },
    {
      key: 'winner',
      header: 'Winner',
      render: (result) => <span className="text-slate-200">{entityName(result.winnerTeamId)}</span>,
    },
    { key: 'status', header: 'Status', render: (result) => <StatusBadge status={result.status} /> },
    {
      key: 'submitted',
      header: 'Submitted',
      render: (result) => (
        <div>
          <p className="text-sm text-slate-200">
            {lookups.user(result.submittedBy)?.displayName ?? result.submittedBy}
          </p>
          <p className="text-xs text-arena-muted">{formatRelative(result.submittedAt)}</p>
        </div>
      ),
    },
    {
      key: 'notes',
      header: 'Notes',
      render: (result) => <span className="text-xs text-arena-muted">{result.notes ?? '—'}</span>,
    },
  ]

  const renderTeam = (teamId: string | null, label: string) => {
    const team = lookups.team(teamId)
    const player = lookups.player(teamId ?? undefined)
    const isWinner = Boolean(teamId && match.winnerTeamId === teamId)
    return (
      <div
        className={cn(
          'flex flex-1 items-center justify-between gap-4 rounded-2xl border p-5 transition',
          isWinner ? 'border-arena-lime/50 bg-arena-lime/10' : 'border-arena-line bg-arena-panel',
        )}
      >
        <div className="flex items-center gap-4">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-arena-elevated font-mono text-sm font-bold text-arena-cyan">
            {(team?.tag ?? player?.username ?? 'TBD').slice(0, 4).toUpperCase()}
          </span>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-arena-muted">
              {label}
            </p>
            <p className="mt-1 font-display text-lg font-bold text-white">
              {team?.name ?? player?.displayName ?? 'TBD'}
            </p>
            {team ? <p className="text-xs text-arena-muted">{team.tag}</p> : null}
          </div>
        </div>
        {isWinner ? <Swords size={18} className="text-arena-lime" /> : null}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Match center"
        title={`${entityName(match.teamAId)} vs ${entityName(match.teamBId)}`}
        description={`${tournament?.name ?? 'Tournament'} · ${titleCase(match.stage)} · ${match.roundLabel}`}
        actions={
          tournament ? (
            <Link to={`/tournaments/${tournament.slug}`} className={secondaryButtonClass}>
              View tournament
            </Link>
          ) : (
            <Link to="/tournaments" className={secondaryButtonClass}>
              All tournaments
            </Link>
          )
        }
      />

      <section className="rounded-2xl border border-arena-line bg-arena-panel/60 p-6">
        <div className="grid gap-4 text-sm sm:grid-cols-3">
          <span className="flex items-center gap-2 text-arena-muted">
            <CalendarDays size={16} className="text-arena-cyan" />
            {formatDate(match.scheduledAt, 'MMM d, yyyy HH:mm')}
          </span>
          <span className="flex items-center gap-2 text-arena-muted">
            <ShieldCheck size={16} className="text-arena-violet" />
            {lookups.user(match.officialId)?.displayName ?? 'Official not assigned'}
          </span>
          <span className="flex items-center justify-start gap-2 sm:justify-end">
            <StatusBadge status={match.status} />
            {match.streamUrl ? (
              <span className="rounded-full border border-arena-line px-2.5 py-1 text-[11px] text-arena-muted">
                Stream available
              </span>
            ) : null}
          </span>
        </div>
        <div className="mt-6 flex flex-col gap-3 md:flex-row">
          {renderTeam(match.teamAId, 'Team A')}
          <span className="grid place-items-center font-mono text-xs uppercase tracking-widest text-arena-muted">
            vs
          </span>
          {renderTeam(match.teamBId, 'Team B')}
        </div>
      </section>

      {canSubmit ? (
        <section className="rounded-2xl border border-arena-cyan/30 bg-arena-panel p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-arena-cyan">
                Official tools
              </p>
              <h2 className="mt-1 font-display text-xl font-bold text-white">
                Submit match result
              </h2>
            </div>
            <StatusBadge status="authorized" />
          </div>
          <p className="mt-2 text-sm text-arena-muted">
            Submitted scores stay pending until a tournament administrator verifies them.
          </p>
          {error ? (
            <div className="mt-4">
              <ErrorState message={error} />
            </div>
          ) : null}
          {success ? (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-arena-lime/30 bg-arena-lime/10 p-4 text-sm text-arena-lime">
              <ShieldCheck size={16} /> {success}
            </div>
          ) : null}
          <form
            className="mt-5 grid gap-4 md:grid-cols-2"
            onSubmit={(event) => {
              void handleSubmit(event)
            }}
          >
            <FormField label={`${entityName(match.teamAId)} score`}>
              <input
                type="number"
                min={0}
                value={teamAScore}
                onChange={(event) => setTeamAScore(event.target.value)}
                className={inputClass}
                required
              />
            </FormField>
            <FormField label={`${entityName(match.teamBId)} score`}>
              <input
                type="number"
                min={0}
                value={teamBScore}
                onChange={(event) => setTeamBScore(event.target.value)}
                className={inputClass}
                required
              />
            </FormField>
            <FormField label="Winner" hint="Select the winning participant.">
              <select
                value={winnerTeamId}
                onChange={(event) => setWinnerTeamId(event.target.value)}
                className={inputClass}
                required
              >
                <option value="">Select winner</option>
                {match.teamAId ? (
                  <option value={match.teamAId}>{entityName(match.teamAId)}</option>
                ) : null}
                {match.teamBId ? (
                  <option value={match.teamBId}>{entityName(match.teamBId)}</option>
                ) : null}
              </select>
            </FormField>
            <FormField label="Notes" hint="Optional context for administrators.">
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={3}
                placeholder="Map scores, tiebreak details, or incidents"
                className={inputClass}
              />
            </FormField>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={submitting || !match.teamAId || !match.teamBId}
                className={buttonClass}
              >
                {submitting ? 'Submitting…' : 'Submit result'}
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <ClipboardList size={18} className="text-arena-cyan" />
          <h2 className="font-display text-lg font-semibold text-white">Submitted results</h2>
        </div>
        <DataTable
          rows={results}
          columns={resultColumns}
          emptyMessage="No results have been submitted for this match."
        />
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Swords size={18} className="text-arena-violet" />
          <h2 className="font-display text-lg font-semibold text-white">Scorecards</h2>
        </div>
        {scorecards.length === 0 ? (
          <EmptyState
            title="No scorecards recorded"
            description="Player and team statistics will appear here once officials submit them."
          />
        ) : (
          <ScorecardTable scorecards={scorecards} />
        )}
      </section>
    </div>
  )
}
