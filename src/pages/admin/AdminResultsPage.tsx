import { useState } from 'react'
import { CheckCircle2, Link as LinkIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  DataTable,
  ErrorState,
  FormField,
  Modal,
  PageHeader,
  StatusBadge,
  buttonClass,
  dangerButtonClass,
  inputClass,
  secondaryButtonClass,
} from '@/components/ui'
import type { DataTableColumn } from '@/components/ui'
import { useArena, useEntityLookups } from '@/hooks/useArena'
import { formatRelative, titleCase } from '@/lib/utils'
import type { MatchResult } from '@/types/domain'

export function AdminResultsPage() {
  const { snapshot, adapter, refresh } = useArena()
  const lookups = useEntityLookups()
  const [rejectTarget, setRejectTarget] = useState<MatchResult | null>(null)
  const [reason, setReason] = useState('')
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const rows = [...snapshot.results].sort(
    (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
  )

  function entityName(entityId: string | null | undefined): string {
    if (!entityId) return 'TBD'
    return lookups.team(entityId)?.name ?? lookups.player(entityId)?.displayName ?? entityId
  }

  async function verify(result: MatchResult) {
    setBusyId(result.id)
    setError('')
    setSuccess('')
    try {
      await adapter.verifyResult(result.id)
      await refresh()
      setSuccess('Result verified. Bracket progression and standings have been updated.')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to verify this result.')
    } finally {
      setBusyId('')
    }
  }

  async function reject() {
    if (!rejectTarget) return
    if (!reason.trim()) {
      setError('A rejection reason is required.')
      return
    }
    setBusyId(rejectTarget.id)
    setError('')
    setSuccess('')
    try {
      await adapter.rejectResult(rejectTarget.id, reason.trim())
      await refresh()
      setSuccess('Result rejected and the match was returned to scheduled status.')
      setRejectTarget(null)
      setReason('')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to reject this result.')
    } finally {
      setBusyId('')
    }
  }

  const columns: DataTableColumn<MatchResult>[] = [
    {
      key: 'match',
      header: 'Match',
      render: (result) => {
        const match = snapshot.matches.find((item) => item.id === result.matchId)
        return (
          <div>
            <Link
              to={`/matches/${result.matchId}`}
              className="inline-flex items-center gap-1 font-mono text-xs text-arena-cyan hover:underline"
            >
              {match ? `M${match.matchOrder}` : result.matchId} <LinkIcon size={12} />
            </Link>
            <p className="text-xs text-arena-muted">
              {match ? titleCase(match.stage) : 'Unknown stage'}
            </p>
          </div>
        )
      },
    },
    {
      key: 'tournament',
      header: 'Tournament',
      render: (result) => {
        const match = snapshot.matches.find((item) => item.id === result.matchId)
        return (
          <span className="text-white">
            {lookups.tournament(match?.tournamentId)?.name ?? 'Unknown tournament'}
          </span>
        )
      },
    },
    {
      key: 'score',
      header: 'Score',
      render: (result) => (
        <span className="font-mono text-sm text-white">
          {result.teamAScore} – {result.teamBScore}
        </span>
      ),
    },
    {
      key: 'winner',
      header: 'Winner',
      render: (result) => <span className="text-slate-200">{entityName(result.winnerTeamId)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (result) => <StatusBadge status={result.status} />,
    },
    {
      key: 'submittedBy',
      header: 'Submitted by',
      render: (result) => (
        <div>
          <p className="text-slate-200">
            {lookups.user(result.submittedBy)?.displayName ?? result.submittedBy}
          </p>
          <p className="text-xs text-arena-muted">{formatRelative(result.submittedAt)}</p>
        </div>
      ),
    },
    {
      key: 'decidedBy',
      header: 'Decided by',
      render: (result) => (
        <div>
          <p className="text-slate-200">
            {lookups.user(result.verifiedBy)?.displayName ?? result.verifiedBy ?? '—'}
          </p>
          {result.notes ? <p className="text-xs text-arena-muted">{result.notes}</p> : null}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (result) => (
        <div className="flex gap-2">
          <button
            type="button"
            disabled={busyId === result.id || result.status !== 'pending'}
            onClick={() => {
              void verify(result)
            }}
            className={`${buttonClass} px-3 py-1.5 text-xs`}
          >
            <CheckCircle2 size={14} /> Verify
          </button>
          <button
            type="button"
            disabled={busyId === result.id || result.status !== 'pending'}
            onClick={() => {
              setRejectTarget(result)
              setReason('')
              setError('')
              setSuccess('')
            }}
            className={`${dangerButtonClass} px-3 py-1.5 text-xs`}
          >
            Reject
          </button>
        </div>
      ),
    },
  ]

  const pendingCount = rows.filter((result) => result.status === 'pending').length

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Verification queue"
        title="Match results"
        description="Verify submitted scores to advance brackets and rankings, or reject them with an auditable reason."
      />

      {error ? <ErrorState message={error} /> : null}
      {success ? (
        <div className="flex items-center gap-2 rounded-xl border border-arena-lime/30 bg-arena-lime/10 p-4 text-sm text-arena-lime">
          <CheckCircle2 size={16} /> {success}
        </div>
      ) : null}

      <div className="rounded-xl border border-arena-cyan/30 bg-arena-cyan/10 p-4 text-sm text-arena-cyan">
        {pendingCount} result{pendingCount === 1 ? '' : 's'} awaiting verification
      </div>

      <DataTable
        rows={rows}
        columns={columns}
        emptyMessage="No results have been submitted for review."
      />

      <Modal
        open={rejectTarget !== null}
        onClose={() => setRejectTarget(null)}
        title="Reject submitted result"
        footer={
          <>
            <button
              type="button"
              onClick={() => setRejectTarget(null)}
              className={secondaryButtonClass}
              disabled={busyId === rejectTarget?.id}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                void reject()
              }}
              className={dangerButtonClass}
              disabled={busyId === rejectTarget?.id}
            >
              Reject result
            </button>
          </>
        }
      >
        <p className="mb-4 text-sm text-arena-muted">
          The match will return to scheduled status. The reason is recorded in the result notes and
          audit log.
        </p>
        <FormField label="Rejection reason">
          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={4}
            className={inputClass}
            placeholder="Explain why the submitted score cannot be verified"
            required
          />
        </FormField>
      </Modal>
    </div>
  )
}
