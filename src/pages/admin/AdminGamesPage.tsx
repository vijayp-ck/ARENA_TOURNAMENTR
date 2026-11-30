import { useState } from 'react'
import type { FormEvent } from 'react'
import { CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react'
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
import { useArena } from '@/hooks/useArena'
import type { GameInput } from '@/services/dataAdapter'
import type { Game } from '@/types/domain'

type GameForm = {
  name: string
  description: string
  developer: string
  category: string
  mode: string
  minTeamSize: string
  maxTeamSize: string
  active: boolean
}

function emptyForm(): GameForm {
  return {
    name: '',
    description: '',
    developer: '',
    category: '',
    mode: '',
    minTeamSize: '1',
    maxTeamSize: '5',
    active: true,
  }
}

function formFromGame(game: Game): GameForm {
  return {
    name: game.name,
    description: game.description,
    developer: game.developer,
    category: game.category,
    mode: game.mode,
    minTeamSize: String(game.minTeamSize),
    maxTeamSize: String(game.maxTeamSize),
    active: game.active,
  }
}

export function AdminGamesPage() {
  const { snapshot, adapter, refresh } = useArena()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Game | null>(null)
  const [form, setForm] = useState<GameForm>(emptyForm)
  const [deleteTarget, setDeleteTarget] = useState<Game | null>(null)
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

  function openEdit(game: Game) {
    setEditing(game)
    setForm(formFromGame(game))
    setError('')
    setSuccess('')
    setModalOpen(true)
  }

  function update<K extends keyof GameForm>(key: K, value: GameForm[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const minTeamSize = Number(form.minTeamSize)
    const maxTeamSize = Number(form.maxTeamSize)
    if (!form.name.trim()) {
      setError('Game name is required.')
      return
    }
    if (
      !Number.isInteger(minTeamSize) ||
      !Number.isInteger(maxTeamSize) ||
      minTeamSize < 1 ||
      maxTeamSize < minTeamSize
    ) {
      setError('Team sizes must be integers, with a maximum greater than or equal to the minimum.')
      return
    }

    setBusy(true)
    setError('')
    setSuccess('')
    const input: GameInput = {
      name: form.name.trim(),
      description: form.description.trim(),
      developer: form.developer.trim(),
      category: form.category.trim(),
      mode: form.mode.trim(),
      minTeamSize,
      maxTeamSize,
      active: form.active,
      logoUrl: editing?.logoUrl ?? '',
      scoringConfig: editing?.scoringConfig ?? {},
      statistics: editing?.statistics ?? [],
    }
    try {
      if (editing) await adapter.updateGame(editing.id, input)
      else await adapter.createGame(input)
      await refresh()
      setSuccess(editing ? 'Game updated successfully.' : 'Game created successfully.')
      setModalOpen(false)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to save this game.')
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
      await adapter.deleteGame(deleteTarget.id)
      await refresh()
      setSuccess(`${deleteTarget.name} was deleted.`)
      setDeleteTarget(null)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to delete this game.')
    } finally {
      setBusy(false)
    }
  }

  const columns: DataTableColumn<Game>[] = [
    {
      key: 'name',
      header: 'Game',
      render: (game) => (
        <div>
          <p className="font-semibold text-white">{game.name}</p>
          <p className="text-xs text-arena-muted">{game.developer || 'Developer not set'}</p>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category / mode',
      render: (game) => (
        <div>
          <p className="text-slate-200">{game.category || '—'}</p>
          <p className="text-xs text-arena-muted">{game.mode || '—'}</p>
        </div>
      ),
    },
    {
      key: 'teamSize',
      header: 'Team size',
      render: (game) => (
        <span className="font-mono text-slate-200">
          {game.minTeamSize}–{game.maxTeamSize}
        </span>
      ),
    },
    {
      key: 'statistics',
      header: 'Statistics',
      render: (game) => (
        <span className="font-mono text-xs text-arena-cyan">{game.statistics.length} defined</span>
      ),
    },
    {
      key: 'active',
      header: 'Active',
      render: (game) => <StatusBadge status={game.active ? 'active' : 'inactive'} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (game) => (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => openEdit(game)}
            className={`${secondaryButtonClass} px-3 py-1.5 text-xs`}
          >
            <Pencil size={14} /> Edit
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setDeleteTarget(game)}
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
        eyebrow="Catalog"
        title="Games"
        description="Manage the game catalog, team sizes, and statistic definitions used by scorecards."
        actions={
          <button type="button" onClick={openCreate} className={buttonClass}>
            <Plus size={16} /> New game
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
        rows={snapshot.games}
        columns={columns}
        emptyMessage="No games configured yet. Add a game to enable tournaments and scorecards."
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Create game'}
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
            <button type="submit" form="game-form" disabled={busy} className={buttonClass}>
              {busy ? 'Saving…' : editing ? 'Save changes' : 'Create game'}
            </button>
          </>
        }
      >
        <form
          id="game-form"
          onSubmit={(event) => {
            void handleSubmit(event)
          }}
          className="grid gap-5 sm:grid-cols-2"
        >
          <FormField label="Name">
            <input
              value={form.name}
              onChange={(event) => update('name', event.target.value)}
              className={inputClass}
              required
            />
          </FormField>
          <FormField label="Developer">
            <input
              value={form.developer}
              onChange={(event) => update('developer', event.target.value)}
              className={inputClass}
            />
          </FormField>
          <FormField label="Category">
            <input
              value={form.category}
              onChange={(event) => update('category', event.target.value)}
              className={inputClass}
            />
          </FormField>
          <FormField label="Mode">
            <input
              value={form.mode}
              onChange={(event) => update('mode', event.target.value)}
              className={inputClass}
            />
          </FormField>
          <FormField label="Minimum team size">
            <input
              type="number"
              min={1}
              value={form.minTeamSize}
              onChange={(event) => update('minTeamSize', event.target.value)}
              className={inputClass}
            />
          </FormField>
          <FormField label="Maximum team size">
            <input
              type="number"
              min={1}
              value={form.maxTeamSize}
              onChange={(event) => update('maxTeamSize', event.target.value)}
              className={inputClass}
            />
          </FormField>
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
          <label className="flex items-center gap-3 text-sm text-slate-200 sm:col-span-2">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(event) => update('active', event.target.checked)}
              className="h-4 w-4 accent-arena-cyan"
            />
            Active and selectable for new tournaments
          </label>
          {editing ? (
            <p className="text-xs text-arena-muted sm:col-span-2">
              {editing.statistics.length} statistic definitions are preserved by this editor.
            </p>
          ) : null}
        </form>
      </Modal>

      <Modal
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Delete game"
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
              <Trash2 size={16} /> {busy ? 'Deleting…' : 'Delete game'}
            </button>
          </>
        }
      >
        <p className="text-sm text-arena-muted">
          Delete <span className="font-semibold text-white">{deleteTarget?.name}</span>? Existing
          tournaments may still reference this game.
        </p>
      </Modal>
    </div>
  )
}
