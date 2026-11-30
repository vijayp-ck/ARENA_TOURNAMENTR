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
import type { PlayerInput } from '@/services/dataAdapter'
import type { Player } from '@/types/domain'

type PlayerForm = {
  userId: string
  username: string
  displayName: string
  teamId: string
  gameIds: string[]
  gameUserId: string
  country: string
  verified: boolean
  email: string
  phone: string
}

function emptyForm(): PlayerForm {
  return {
    userId: '',
    username: '',
    displayName: '',
    teamId: '',
    gameIds: [],
    gameUserId: '',
    country: '',
    verified: false,
    email: '',
    phone: '',
  }
}

function formFromPlayer(player: Player): PlayerForm {
  return {
    userId: player.userId ?? '',
    username: player.username,
    displayName: player.displayName,
    teamId: player.teamId ?? '',
    gameIds: player.gameIds,
    gameUserId: player.gameUserId,
    country: player.country,
    verified: player.verified,
    email: player.email ?? '',
    phone: player.phone ?? '',
  }
}

export function AdminPlayersPage() {
  const { snapshot, adapter, refresh } = useArena()
  const lookups = useEntityLookups()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Player | null>(null)
  const [form, setForm] = useState<PlayerForm>(emptyForm)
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

  function openEdit(player: Player) {
    setEditing(player)
    setForm(formFromPlayer(player))
    setError('')
    setSuccess('')
    setModalOpen(true)
  }

  function update<K extends keyof PlayerForm>(key: K, value: PlayerForm[K]) {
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
    if (!form.username.trim() || !form.displayName.trim()) {
      setError('Username and display name are required.')
      return
    }

    const input: PlayerInput = {
      userId: form.userId || undefined,
      username: form.username.trim(),
      displayName: form.displayName.trim(),
      avatarUrl: editing?.avatarUrl ?? '',
      country: form.country.trim(),
      gameIds: form.gameIds,
      gameUserId: form.gameUserId.trim(),
      teamId: form.teamId || undefined,
      verified: form.verified,
      email: form.email.trim() || undefined,
      phone: form.phone.trim() || undefined,
    }

    setBusy(true)
    setError('')
    setSuccess('')
    try {
      if (editing) await adapter.updatePlayer(editing.id, input)
      else await adapter.createPlayer(input)
      await refresh()
      setSuccess(editing ? 'Player updated successfully.' : 'Player created successfully.')
      setModalOpen(false)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to save this player.')
    } finally {
      setBusy(false)
    }
  }

  const columns: DataTableColumn<Player>[] = [
    {
      key: 'player',
      header: 'Player',
      render: (player) => (
        <div>
          <p className="font-semibold text-white">{player.displayName}</p>
          <p className="font-mono text-xs text-arena-cyan">@{player.username}</p>
        </div>
      ),
    },
    {
      key: 'team',
      header: 'Team',
      render: (player) => (
        <span className="text-slate-200">{lookups.team(player.teamId)?.name ?? 'Free agent'}</span>
      ),
    },
    {
      key: 'games',
      header: 'Games',
      render: (player) =>
        player.gameIds.length === 0
          ? '—'
          : player.gameIds.map((id) => lookups.game(id)?.name ?? id).join(', '),
    },
    {
      key: 'country',
      header: 'Country',
      render: (player) => <span className="text-slate-200">{player.country || '—'}</span>,
    },
    {
      key: 'verified',
      header: 'Verified',
      render: (player) => <StatusBadge status={player.verified ? 'verified' : 'unverified'} />,
    },
    {
      key: 'private',
      header: 'Admin-only data',
      render: (player) => (
        <span className="font-mono text-xs text-arena-muted">
          {[player.userId, player.gameUserId, player.email, player.phone].filter(Boolean).length}{' '}
          fields
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (player) => (
        <button
          type="button"
          onClick={() => openEdit(player)}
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
        eyebrow="Player registry"
        title="Players"
        description="Manage public player identities and restricted contact or account links used only by administrators."
        actions={
          <button type="button" onClick={openCreate} className={buttonClass}>
            <Plus size={16} /> New player
          </button>
        }
      />

      {error ? <ErrorState message={error} /> : null}
      {success ? (
        <div className="flex items-center gap-2 rounded-xl border border-arena-lime/30 bg-arena-lime/10 p-4 text-sm text-arena-lime">
          <CheckCircle2 size={16} /> {success}
        </div>
      ) : null}

      <div className="rounded-xl border border-arena-rose/30 bg-arena-rose/10 p-4 text-xs text-arena-rose">
        Private fields marked admin-only are never rendered on public team or player pages.
      </div>

      <DataTable
        rows={snapshot.players}
        columns={columns}
        emptyMessage="No players registered yet. Add a player to populate rosters and individual events."
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.displayName}` : 'Create player'}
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
            <button type="submit" form="player-form" disabled={busy} className={buttonClass}>
              {busy ? 'Saving…' : editing ? 'Save changes' : 'Create player'}
            </button>
          </>
        }
      >
        <form
          id="player-form"
          onSubmit={(event) => {
            void handleSubmit(event)
          }}
          className="grid gap-5 sm:grid-cols-2"
        >
          <FormField label="Username">
            <input
              value={form.username}
              onChange={(event) => update('username', event.target.value)}
              className={inputClass}
              required
            />
          </FormField>
          <FormField label="Display name">
            <input
              value={form.displayName}
              onChange={(event) => update('displayName', event.target.value)}
              className={inputClass}
              required
            />
          </FormField>
          <FormField label="Team">
            <select
              value={form.teamId}
              onChange={(event) => update('teamId', event.target.value)}
              className={inputClass}
            >
              <option value="">Free agent</option>
              {snapshot.teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Country">
            <input
              value={form.country}
              onChange={(event) => update('country', event.target.value)}
              className={inputClass}
            />
          </FormField>
          <FormField
            label="User account (admin only)"
            hint="Optional login link. Restricted to administrators."
          >
            <select
              value={form.userId}
              onChange={(event) => update('userId', event.target.value)}
              className={inputClass}
            >
              <option value="">No linked account</option>
              {snapshot.users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.email}
                </option>
              ))}
            </select>
          </FormField>
          <FormField
            label="Game user ID (admin only)"
            hint="External platform identifier used by match officials."
          >
            <input
              value={form.gameUserId}
              onChange={(event) => update('gameUserId', event.target.value)}
              className={inputClass}
            />
          </FormField>
          <FormField label="Email (admin only)" hint="Never shown on public pages.">
            <input
              type="email"
              value={form.email}
              onChange={(event) => update('email', event.target.value)}
              className={inputClass}
            />
          </FormField>
          <FormField label="Phone (admin only)" hint="Never shown on public pages.">
            <input
              type="tel"
              value={form.phone}
              onChange={(event) => update('phone', event.target.value)}
              className={inputClass}
            />
          </FormField>
          <div className="sm:col-span-2">
            <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-arena-muted">
              Games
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
          <label className="flex items-center gap-3 text-sm text-slate-200 sm:col-span-2">
            <input
              type="checkbox"
              checked={form.verified}
              onChange={(event) => update('verified', event.target.checked)}
              className="h-4 w-4 accent-arena-cyan"
            />
            Verified player identity
          </label>
        </form>
      </Modal>
    </div>
  )
}
