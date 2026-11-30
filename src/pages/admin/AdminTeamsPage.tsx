import { useState } from 'react'
import type { FormEvent } from 'react'
import { CheckCircle2, Pencil, Plus } from 'lucide-react'
import {
  DataTable,
  ErrorState,
  FormField,
  Modal,
  PageHeader,
  StatusBadge,
  buttonClass,
  inputClass,
  secondaryButtonClass,
} from '@/components/ui'
import type { DataTableColumn } from '@/components/ui'
import { useArena, useEntityLookups } from '@/hooks/useArena'
import type { TeamInput } from '@/services/dataAdapter'
import type { Team } from '@/types/domain'

type TeamForm = {
  name: string
  tag: string
  description: string
  logoUrl: string
  captainId: string
  gameIds: string[]
  status: Team['status']
}

function emptyForm(): TeamForm {
  return {
    name: '',
    tag: '',
    description: '',
    logoUrl: '',
    captainId: '',
    gameIds: [],
    status: 'active',
  }
}

function formFromTeam(team: Team): TeamForm {
  return {
    name: team.name,
    tag: team.tag,
    description: team.description,
    logoUrl: team.logoUrl,
    captainId: team.captainId,
    gameIds: team.gameIds,
    status: team.status,
  }
}

export function AdminTeamsPage() {
  const { snapshot, adapter, refresh } = useArena()
  const lookups = useEntityLookups()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Team | null>(null)
  const [form, setForm] = useState<TeamForm>(emptyForm)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  function openCreate() {
    setEditing(null)
    setForm(emptyForm())
    setError('')
    setSuccess('')
    setModalOpen(true)
  }

  function openEdit(team: Team) {
    setEditing(team)
    setForm(formFromTeam(team))
    setError('')
    setSuccess('')
    setModalOpen(true)
  }

  function update<K extends keyof TeamForm>(key: K, value: TeamForm[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function toggleGame(gameId: string) {
    setForm((current) => ({
      ...current,
      gameIds: current.gameIds.includes(gameId)
        ? current.gameIds.filter((id) => id !== gameId)
        : [...current.gameIds, gameId],
    }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!form.name.trim() || !form.tag.trim()) {
      setError('Team name and tag are required.')
      return
    }

    const input: TeamInput = {
      name: form.name.trim(),
      tag: form.tag.trim().toUpperCase(),
      description: form.description.trim(),
      logoUrl: form.logoUrl.trim(),
      captainId: form.captainId,
      gameIds: form.gameIds,
      status: form.status,
    }

    setBusy(true)
    setError('')
    setSuccess('')
    try {
      if (editing) await adapter.updateTeam(editing.id, input)
      else await adapter.createTeam(input)
      await refresh()
      setSuccess(editing ? 'Team updated successfully.' : 'Team created successfully.')
      setModalOpen(false)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to save this team.')
    } finally {
      setBusy(false)
    }
  }

  const columns: DataTableColumn<Team>[] = [
    {
      key: 'team',
      header: 'Team',
      render: (team) => (
        <div>
          <p className="font-semibold text-white">{team.name}</p>
          <p className="font-mono text-xs text-arena-cyan">{team.tag}</p>
        </div>
      ),
    },
    {
      key: 'captain',
      header: 'Captain',
      render: (team) => (
        <span className="text-slate-200">
          {lookups.player(team.captainId)?.displayName ?? 'Unassigned'}
        </span>
      ),
    },
    {
      key: 'games',
      header: 'Games',
      render: (team) =>
        team.gameIds.length === 0
          ? '—'
          : team.gameIds.map((id) => lookups.game(id)?.name ?? id).join(', '),
    },
    {
      key: 'status',
      header: 'Status',
      render: (team) => <StatusBadge status={team.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (team) => (
        <button
          type="button"
          onClick={() => openEdit(team)}
          className={`${secondaryButtonClass} px-3 py-1.5 text-xs`}
        >
          <Pencil size={14} /> Edit
        </button>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Rosters"
        title="Teams"
        description="Maintain team identity, captain assignments, game eligibility, and roster status."
        actions={
          <button type="button" onClick={openCreate} className={buttonClass}>
            <Plus size={16} /> New team
          </button>
        }
      />

      {error ? <ErrorState message={error} /> : null}
      {success ? (
        <div className="flex items-center gap-2 rounded-xl border border-arena-lime/30 bg-arena-lime/10 p-4 text-sm text-arena-lime">
          <CheckCircle2 size={16} /> {success}
        </div>
      ) : null}

      <DataTable
        rows={snapshot.teams}
        columns={columns}
        emptyMessage="No teams registered yet. Create one to begin building rosters."
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Create team'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className={secondaryButtonClass}
              disabled={busy}
            >
              Cancel
            </button>
            <button type="submit" form="team-form" disabled={busy} className={buttonClass}>
              {busy ? 'Saving…' : editing ? 'Save changes' : 'Create team'}
            </button>
          </>
        }
      >
        <form
          id="team-form"
          onSubmit={(event) => {
            void handleSubmit(event)
          }}
          className="grid gap-5 sm:grid-cols-2"
        >
          <FormField label="Team name">
            <input
              value={form.name}
              onChange={(event) => update('name', event.target.value)}
              className={inputClass}
              required
            />
          </FormField>
          <FormField label="Tag">
            <input
              value={form.tag}
              onChange={(event) => update('tag', event.target.value)}
              className={inputClass}
              maxLength={8}
              required
            />
          </FormField>
          <FormField label="Captain">
            <select
              value={form.captainId}
              onChange={(event) => update('captainId', event.target.value)}
              className={inputClass}
            >
              <option value="">Unassigned</option>
              {snapshot.players.map((player) => (
                <option key={player.id} value={player.id}>
                  {player.displayName} ({player.username})
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Status">
            <select
              value={form.status}
              onChange={(event) => update('status', event.target.value as Team['status'])}
              className={inputClass}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="suspended">Suspended</option>
            </select>
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Logo URL">
              <input
                value={form.logoUrl}
                onChange={(event) => update('logoUrl', event.target.value)}
                className={inputClass}
              />
            </FormField>
          </div>
          <div className="sm:col-span-2">
            <FormField label="Description">
              <textarea
                value={form.description}
                onChange={(event) => update('description', event.target.value)}
                rows={3}
                className={inputClass}
              />
            </FormField>
          </div>
          <div className="sm:col-span-2">
            <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-arena-muted">
              Eligible games
            </span>
            <div className="grid gap-2 rounded-xl border border-arena-line bg-arena-ink p-3 sm:grid-cols-2">
              {snapshot.games.length === 0 ? (
                <p className="text-sm text-arena-muted">No games available. Create a game first.</p>
              ) : (
                snapshot.games.map((game) => (
                  <label key={game.id} className="flex items-center gap-2 text-sm text-slate-200">
                    <input
                      type="checkbox"
                      checked={form.gameIds.includes(game.id)}
                      onChange={() => toggleGame(game.id)}
                      className="h-4 w-4 accent-arena-cyan"
                    />
                    {game.name}
                  </label>
                ))
              )}
            </div>
          </div>
        </form>
      </Modal>
    </div>
  )
}
