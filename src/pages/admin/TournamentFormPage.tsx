import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Save } from 'lucide-react'
import {
  EmptyState,
  ErrorState,
  FormField,
  PageHeader,
  buttonClass,
  inputClass,
  secondaryButtonClass,
} from '@/components/ui'
import { useArena } from '@/hooks/useArena'
import type { TournamentInput } from '@/services/dataAdapter'
import type { Tournament } from '@/types/domain'

const formats: Tournament['format'][] = [
  'single_elimination',
  'double_elimination',
  'round_robin',
  'group_stage_knockout',
]
const statuses: Tournament['status'][] = [
  'draft',
  'registration',
  'active',
  'completed',
  'cancelled',
]
const visibilities: Tournament['visibility'][] = ['public', 'private']

function emptyForm(): TournamentInput {
  return {
    name: '',
    description: '',
    gameId: '',
    format: 'single_elimination',
    category: '',
    individual: false,
    logoUrl: '',
    bannerUrl: '',
    status: 'draft',
    visibility: 'public',
    registrationStart: '',
    registrationEnd: '',
    startAt: '',
    endAt: '',
    minTeams: 2,
    maxTeams: 16,
    prizePool: 0,
    rules: '',
    tieBreakers: ['points', 'score_difference', 'score_for', 'wins', 'name'],
  }
}

function toDateTimeInput(value: string): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function toIso(value: string): string {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString()
}

export function TournamentFormPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { snapshot, adapter, refresh } = useArena()
  const editing = id ? snapshot.tournaments.find((tournament) => tournament.id === id) : undefined
  const [form, setForm] = useState<TournamentInput>(emptyForm)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!editing) return
    setForm({
      name: editing.name,
      description: editing.description,
      gameId: editing.gameId,
      format: editing.format,
      category: editing.category,
      individual: editing.individual,
      logoUrl: editing.logoUrl,
      bannerUrl: editing.bannerUrl,
      status: editing.status,
      visibility: editing.visibility,
      registrationStart: editing.registrationStart,
      registrationEnd: editing.registrationEnd,
      startAt: editing.startAt,
      endAt: editing.endAt,
      minTeams: editing.minTeams,
      maxTeams: editing.maxTeams,
      prizePool: editing.prizePool,
      rules: editing.rules,
      tieBreakers: editing.tieBreakers,
      ...(editing.slug ? { slug: editing.slug } : {}),
    })
  }, [editing])

  function update<K extends keyof TournamentInput>(key: K, value: TournamentInput[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (!form.name.trim()) {
      setError('Tournament name is required.')
      return
    }
    if (!form.gameId) {
      setError('Select a game for this tournament.')
      return
    }
    if (form.minTeams < 1 || form.maxTeams < form.minTeams) {
      setError('Minimum teams must be at least 1 and maximum teams cannot be lower.')
      return
    }
    if (form.prizePool < 0) {
      setError('Prize pool cannot be negative.')
      return
    }

    const payload: TournamentInput = {
      ...form,
      name: form.name.trim(),
      description: form.description.trim(),
      category: form.category.trim(),
      logoUrl: form.logoUrl.trim(),
      bannerUrl: form.bannerUrl.trim(),
      registrationStart: toIso(form.registrationStart),
      registrationEnd: toIso(form.registrationEnd),
      startAt: toIso(form.startAt),
      endAt: toIso(form.endAt),
      rules: form.rules.trim(),
      tieBreakers: form.tieBreakers.map((item) => item.trim()).filter(Boolean),
    }

    setSubmitting(true)
    try {
      if (id && editing) {
        await adapter.updateTournament(id, payload)
      } else {
        await adapter.createTournament(payload)
      }
      await refresh()
      setSuccess(id ? 'Tournament updated successfully.' : 'Tournament created successfully.')
      navigate('/admin/tournaments', {
        state: {
          success: id ? 'Tournament updated successfully.' : 'Tournament created successfully.',
        },
      })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to save this tournament.')
    } finally {
      setSubmitting(false)
    }
  }

  if (id && !editing) {
    return (
      <EmptyState
        title="Tournament not found"
        description="This event may have been deleted. Return to the tournament list to continue."
        action={
          <button
            type="button"
            onClick={() => navigate('/admin/tournaments')}
            className={secondaryButtonClass}
          >
            <ArrowLeft size={16} /> Back to tournaments
          </button>
        }
      />
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={id ? 'Edit event' : 'New event'}
        title={id ? `Edit ${editing?.name ?? 'tournament'}` : 'Create tournament'}
        description="Configure every public detail, registration window, format rule, and tie-breaker for this competition."
        actions={
          <button
            type="button"
            onClick={() => navigate('/admin/tournaments')}
            className={secondaryButtonClass}
          >
            <ArrowLeft size={16} /> Back to tournaments
          </button>
        }
      />

      {error ? <ErrorState message={error} /> : null}
      {success ? (
        <div className="flex items-center gap-2 rounded-xl border border-arena-lime/30 bg-arena-lime/10 p-4 text-sm text-arena-lime">
          <CheckCircle2 size={16} /> {success}
        </div>
      ) : null}

      <form
        onSubmit={(event) => {
          void handleSubmit(event)
        }}
        className="space-y-6"
      >
        <section className="rounded-2xl border border-arena-line bg-arena-panel p-6">
          <h2 className="mb-5 font-display text-lg font-semibold text-white">Event identity</h2>
          <div className="grid gap-5 md:grid-cols-2">
            <FormField label="Name">
              <input
                value={form.name}
                onChange={(event) => update('name', event.target.value)}
                className={inputClass}
                required
              />
            </FormField>
            <FormField label="Category">
              <input
                value={form.category}
                onChange={(event) => update('category', event.target.value)}
                className={inputClass}
                placeholder="e.g. Regional Championship"
              />
            </FormField>
            <FormField label="Game">
              <select
                value={form.gameId}
                onChange={(event) => update('gameId', event.target.value)}
                className={inputClass}
                required
              >
                <option value="">Select a game</option>
                {snapshot.games.map((game) => (
                  <option key={game.id} value={game.id}>
                    {game.name}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Format">
              <select
                value={form.format}
                onChange={(event) => update('format', event.target.value as Tournament['format'])}
                className={inputClass}
              >
                {formats.map((format) => (
                  <option key={format} value={format}>
                    {format.replaceAll('_', ' ')}
                  </option>
                ))}
              </select>
            </FormField>
            <div className="md:col-span-2">
              <FormField label="Description">
                <textarea
                  value={form.description}
                  onChange={(event) => update('description', event.target.value)}
                  rows={3}
                  className={inputClass}
                />
              </FormField>
            </div>
            <FormField label="Logo URL">
              <input
                value={form.logoUrl}
                onChange={(event) => update('logoUrl', event.target.value)}
                className={inputClass}
              />
            </FormField>
            <FormField label="Banner URL">
              <input
                value={form.bannerUrl}
                onChange={(event) => update('bannerUrl', event.target.value)}
                className={inputClass}
              />
            </FormField>
            <label className="flex items-center gap-3 text-sm text-slate-200">
              <input
                type="checkbox"
                checked={form.individual}
                onChange={(event) => update('individual', event.target.checked)}
                className="h-4 w-4 accent-arena-cyan"
              />
              Individual event (players instead of teams)
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-arena-line bg-arena-panel p-6">
          <h2 className="mb-5 font-display text-lg font-semibold text-white">
            Scheduling and visibility
          </h2>
          <div className="grid gap-5 md:grid-cols-2">
            <FormField label="Status">
              <select
                value={form.status}
                onChange={(event) => update('status', event.target.value as Tournament['status'])}
                className={inputClass}
              >
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Visibility">
              <select
                value={form.visibility}
                onChange={(event) =>
                  update('visibility', event.target.value as Tournament['visibility'])
                }
                className={inputClass}
              >
                {visibilities.map((visibility) => (
                  <option key={visibility} value={visibility}>
                    {visibility}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Registration start">
              <input
                type="datetime-local"
                value={toDateTimeInput(form.registrationStart)}
                onChange={(event) => update('registrationStart', toIso(event.target.value))}
                className={inputClass}
              />
            </FormField>
            <FormField label="Registration end">
              <input
                type="datetime-local"
                value={toDateTimeInput(form.registrationEnd)}
                onChange={(event) => update('registrationEnd', toIso(event.target.value))}
                className={inputClass}
              />
            </FormField>
            <FormField label="Event start">
              <input
                type="datetime-local"
                value={toDateTimeInput(form.startAt)}
                onChange={(event) => update('startAt', toIso(event.target.value))}
                className={inputClass}
              />
            </FormField>
            <FormField label="Event end">
              <input
                type="datetime-local"
                value={toDateTimeInput(form.endAt)}
                onChange={(event) => update('endAt', toIso(event.target.value))}
                className={inputClass}
              />
            </FormField>
            <FormField label="Minimum teams">
              <input
                type="number"
                min={1}
                value={form.minTeams}
                onChange={(event) => update('minTeams', Number(event.target.value))}
                className={inputClass}
              />
            </FormField>
            <FormField label="Maximum teams">
              <input
                type="number"
                min={1}
                value={form.maxTeams}
                onChange={(event) => update('maxTeams', Number(event.target.value))}
                className={inputClass}
              />
            </FormField>
            <FormField label="Prize pool (USD)">
              <input
                type="number"
                min={0}
                value={form.prizePool}
                onChange={(event) => update('prizePool', Number(event.target.value))}
                className={inputClass}
              />
            </FormField>
          </div>
        </section>

        <section className="rounded-2xl border border-arena-line bg-arena-panel p-6">
          <h2 className="mb-5 font-display text-lg font-semibold text-white">
            Rules and tie-breakers
          </h2>
          <div className="grid gap-5">
            <FormField label="Rules" hint="Shown on the public tournament page.">
              <textarea
                value={form.rules}
                onChange={(event) => update('rules', event.target.value)}
                rows={6}
                className={inputClass}
              />
            </FormField>
            <FormField
              label="Tie-breakers"
              hint="Comma-separated list, evaluated in order by the standings engine."
            >
              <input
                value={form.tieBreakers.join(', ')}
                onChange={(event) =>
                  update(
                    'tieBreakers',
                    event.target.value
                      .split(',')
                      .map((item) => item.trim())
                      .filter(Boolean),
                  )
                }
                className={inputClass}
                placeholder="points, score_difference, score_for, wins, name"
              />
            </FormField>
          </div>
        </section>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/admin/tournaments')}
            className={secondaryButtonClass}
          >
            Cancel
          </button>
          <button type="submit" disabled={submitting} className={buttonClass}>
            <Save size={16} /> {submitting ? 'Saving…' : id ? 'Save changes' : 'Create tournament'}
          </button>
        </div>
      </form>
    </div>
  )
}
