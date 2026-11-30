import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react'
import {
  DataTable,
  ErrorState,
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
import { formatCurrency, formatDate, titleCase } from '@/lib/utils'
import type { Tournament, TournamentStatus } from '@/types/domain'

const statuses: TournamentStatus[] = ['draft', 'registration', 'active', 'completed', 'cancelled']

export function AdminTournamentsPage() {
  const { snapshot, adapter, refresh } = useArena()
  const lookups = useEntityLookups()
  const location = useLocation()
  const routeSuccess = (location.state as { success?: string } | null)?.success ?? ''
  const [success, setSuccess] = useState(routeSuccess)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Tournament | null>(null)

  async function handleStatus(tournament: Tournament, status: TournamentStatus) {
    if (status === tournament.status) return
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await adapter.updateTournament(tournament.id, { status })
      await refresh()
      setSuccess(`${tournament.name} moved to ${titleCase(status)}.`)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to change tournament status.')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await adapter.deleteTournament(deleteTarget.id)
      await refresh()
      setSuccess(`${deleteTarget.name} and its dependent records were deleted.`)
      setDeleteTarget(null)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to delete this tournament.')
    } finally {
      setBusy(false)
    }
  }

  const columns: DataTableColumn<Tournament>[] = [
    {
      key: 'name',
      header: 'Tournament',
      render: (tournament) => (
        <div>
          <p className="font-semibold text-white">{tournament.name}</p>
          <p className="font-mono text-xs text-arena-muted">/{tournament.slug}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (tournament) => (
        <div className="space-y-2">
          <StatusBadge status={tournament.status} />
          <select
            aria-label={`Change status for ${tournament.name}`}
            value={tournament.status}
            disabled={busy}
            onChange={(event) => {
              void handleStatus(tournament, event.target.value as TournamentStatus)
            }}
            className={`${inputClass} py-1 text-xs`}
          >
            {statuses.map((status) => (
              <option key={status} value={status}>
                {titleCase(status)}
              </option>
            ))}
          </select>
        </div>
      ),
    },
    {
      key: 'format',
      header: 'Format',
      render: (tournament) => (
        <span className="text-slate-200">{titleCase(tournament.format)}</span>
      ),
    },
    {
      key: 'game',
      header: 'Game',
      render: (tournament) => (
        <span className="text-slate-200">
          {lookups.game(tournament.gameId)?.name ?? 'Unknown game'}
        </span>
      ),
    },
    {
      key: 'teams',
      header: 'Teams',
      render: (tournament) => {
        const approved = snapshot.registrations.filter(
          (registration) =>
            registration.tournamentId === tournament.id && registration.status === 'approved',
        ).length
        return (
          <span className="font-mono text-slate-200">
            {approved}/{tournament.maxTeams}
          </span>
        )
      },
    },
    {
      key: 'prize',
      header: 'Prize pool',
      render: (tournament) => (
        <span className="font-mono text-arena-lime">{formatCurrency(tournament.prizePool)}</span>
      ),
    },
    {
      key: 'dates',
      header: 'Starts',
      render: (tournament) => (
        <span className="text-xs text-arena-muted">{formatDate(tournament.startAt)}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (tournament) => (
        <div className="flex gap-2">
          <Link
            to={`/admin/tournaments/${tournament.id}/edit`}
            className={`${secondaryButtonClass} px-3 py-1.5 text-xs`}
          >
            <Pencil size={14} /> Edit
          </Link>
          <button
            type="button"
            disabled={busy}
            onClick={() => setDeleteTarget(tournament)}
            className={`${dangerButtonClass} px-3 py-1.5 text-xs`}
          >
            <Trash2 size={14} /> Delete
          </button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Tournaments"
        title="Tournament management"
        description="Create events, adjust formats and status, and remove obsolete tournaments with all dependent records."
        actions={
          <Link to="/admin/tournaments/new" className={buttonClass}>
            <Plus size={16} /> New tournament
          </Link>
        }
      />

      {error ? <ErrorState message={error} /> : null}
      {success ? (
        <div className="flex items-center gap-2 rounded-xl border border-arena-lime/30 bg-arena-lime/10 p-4 text-sm text-arena-lime">
          <CheckCircle2 size={16} /> {success}
        </div>
      ) : null}

      <DataTable
        rows={snapshot.tournaments}
        columns={columns}
        emptyMessage="No tournaments found. Create your first event to get started."
      />

      <Modal
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Delete tournament"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className={secondaryButtonClass}
              disabled={busy}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                void handleDelete()
              }}
              className={dangerButtonClass}
              disabled={busy}
            >
              <Trash2 size={16} /> {busy ? 'Deleting…' : 'Delete tournament'}
            </button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-arena-muted">
          Deleting <span className="font-semibold text-white">{deleteTarget?.name}</span> will also
          remove its registrations, matches, results, and scorecards. This action cannot be undone.
        </p>
      </Modal>
    </div>
  )
}
