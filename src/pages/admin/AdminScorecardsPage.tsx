import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { CheckCircle2, ClipboardList } from 'lucide-react'
import {
  DataTable,
  EmptyState,
  ErrorState,
  FormField,
  PageHeader,
  buttonClass,
  inputClass,
} from '@/components/ui'
import type { DataTableColumn } from '@/components/ui'
import { useArena, useEntityLookups } from '@/hooks/useArena'
import { formatDate, titleCase } from '@/lib/utils'
import type { GameStatisticDefinition, Scorecard } from '@/types/domain'

export function AdminScorecardsPage() {
  const { snapshot, user, adapter, refresh } = useArena()
  const lookups = useEntityLookups()
  const [matchId, setMatchId] = useState(snapshot.matches[0]?.id ?? '')
  const [gameId, setGameId] = useState('')
  const [entityType, setEntityType] = useState<'team' | 'player'>('team')
  const [entityId, setEntityId] = useState('')
  const [values, setValues] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    const exists = snapshot.matches.some((match) => match.id === matchId)
    if (!exists) setMatchId(snapshot.matches[0]?.id ?? '')
  }, [snapshot.matches, matchId])

  const selectedMatch = snapshot.matches.find((match) => match.id === matchId)
  const selectedGame = snapshot.games.find((game) => game.id === gameId)
  const tournament = lookups.tournament(selectedMatch?.tournamentId)

  useEffect(() => {
    const tournamentGameId = tournament?.gameId ?? ''
    if (tournamentGameId && snapshot.games.some((game) => game.id === tournamentGameId)) {
      setGameId(tournamentGameId)
    } else if (!snapshot.games.some((game) => game.id === gameId)) {
      setGameId(snapshot.games[0]?.id ?? '')
    }
  }, [tournament?.gameId, snapshot.games, gameId])

  const definitions = useMemo<GameStatisticDefinition[]>(() => {
    if (!selectedGame) return []
    return selectedGame.statistics.filter((definition) => definition.appliesTo === entityType)
  }, [selectedGame, entityType])

  const entityOptions = useMemo(() => {
    if (!selectedMatch) return []
    const ids =
      entityType === 'team'
        ? [selectedMatch.teamAId, selectedMatch.teamBId]
        : [selectedMatch.teamAId, selectedMatch.teamBId]
    return ids.flatMap((id) => {
      if (!id) return []
      const team = lookups.team(id)
      const player = lookups.player(id)
      if (entityType === 'team' && team)
        return [{ id: team.id, label: `${team.name} (${team.tag})` }]
      if (entityType === 'player' && player) {
        return [{ id: player.id, label: `${player.displayName} (@${player.username})` }]
      }
      return []
    })
  }, [selectedMatch, entityType, lookups])

  const existing = snapshot.scorecards.filter((card) => card.matchId === matchId)

  function handleMatchChange(id: string) {
    setMatchId(id)
    setEntityId('')
    setValues({})
    setError('')
    setSuccess('')
  }

  function handleEntityTypeChange(type: 'team' | 'player') {
    setEntityType(type)
    setEntityId('')
    setValues({})
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!matchId || !gameId || !entityId) {
      setError('Select a match, game, and team or player before saving a scorecard.')
      return
    }

    const numericValues: Record<string, number> = {}
    for (const definition of definitions) {
      const raw = values[definition.key] ?? ''
      if (definition.required && !raw.trim()) {
        setError(`${definition.label} is required for this scorecard.`)
        return
      }
      if (raw.trim()) {
        const parsed = Number(raw)
        if (!Number.isFinite(parsed)) {
          setError(`${definition.label} must be a number.`)
          return
        }
        numericValues[definition.key] = parsed
      }
    }

    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await adapter.createScorecard({
        matchId,
        gameId,
        ...(entityType === 'team' ? { teamId: entityId } : { playerId: entityId }),
        values: numericValues,
        createdBy: user?.id ?? 'system',
      })
      await refresh()
      setValues({})
      setSuccess('Scorecard saved successfully.')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to save this scorecard.')
    } finally {
      setBusy(false)
    }
  }

  const columns: DataTableColumn<Scorecard>[] = [
    {
      key: 'entity',
      header: 'Entity',
      render: (card) => (
        <span className="text-white">
          {lookups.team(card.teamId)?.name ??
            lookups.player(card.playerId)?.displayName ??
            card.teamId ??
            card.playerId ??
            '—'}
        </span>
      ),
    },
    {
      key: 'game',
      header: 'Game',
      render: (card) => (
        <span className="text-slate-200">{lookups.game(card.gameId)?.name ?? card.gameId}</span>
      ),
    },
    {
      key: 'values',
      header: 'Statistics',
      render: (card) => {
        const entries = Object.entries(card.values)
        return entries.length === 0 ? (
          <span className="text-arena-muted">—</span>
        ) : (
          <span className="font-mono text-xs text-arena-cyan">
            {entries.map(([key, value]) => `${key}: ${value}`).join(' · ')}
          </span>
        )
      },
    },
    {
      key: 'created',
      header: 'Created',
      render: (card) => (
        <div>
          <p className="text-xs text-slate-200">{formatDate(card.createdAt)}</p>
          <p className="text-xs text-arena-muted">
            {lookups.user(card.createdBy)?.displayName ?? card.createdBy}
          </p>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Match statistics"
        title="Scorecards"
        description="Record team and player statistics using the statistic definitions configured for a game."
      />

      {error ? <ErrorState message={error} /> : null}
      {success ? (
        <div className="flex items-center gap-2 rounded-xl border border-arena-lime/30 bg-arena-lime/10 p-4 text-sm text-arena-lime">
          <CheckCircle2 size={16} /> {success}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-arena-line bg-arena-panel p-6">
          <h2 className="mb-5 flex items-center gap-2 font-display text-lg font-semibold text-white">
            <ClipboardList size={18} className="text-arena-cyan" /> New scorecard
          </h2>
          {snapshot.matches.length === 0 ? (
            <EmptyState
              title="No matches available"
              description="Generate fixtures before recording scorecards."
            />
          ) : (
            <form
              onSubmit={(event) => {
                void handleSubmit(event)
              }}
              className="space-y-5"
            >
              <FormField label="Match">
                <select
                  value={matchId}
                  onChange={(event) => handleMatchChange(event.target.value)}
                  className={inputClass}
                >
                  {snapshot.matches.map((match) => (
                    <option key={match.id} value={match.id}>
                      {lookups.tournament(match.tournamentId)?.name ?? 'Tournament'} · M
                      {match.matchOrder} · {match.roundLabel}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label="Game">
                <select
                  value={gameId}
                  onChange={(event) => setGameId(event.target.value)}
                  className={inputClass}
                >
                  <option value="">Select a game</option>
                  {snapshot.games.map((game) => (
                    <option key={game.id} value={game.id}>
                      {game.name}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label="Entity type">
                <select
                  value={entityType}
                  onChange={(event) =>
                    handleEntityTypeChange(event.target.value as 'team' | 'player')
                  }
                  className={inputClass}
                >
                  <option value="team">Team</option>
                  <option value="player">Player</option>
                </select>
              </FormField>
              <FormField label={entityType === 'team' ? 'Team' : 'Player'}>
                <select
                  value={entityId}
                  onChange={(event) => setEntityId(event.target.value)}
                  className={inputClass}
                >
                  <option value="">Select {entityType}</option>
                  {entityOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </FormField>
              <div className="space-y-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-arena-muted">
                  Statistic definitions
                </p>
                {definitions.length === 0 ? (
                  <p className="text-sm text-arena-muted">
                    No {entityType} statistic definitions are configured for this game.
                  </p>
                ) : (
                  definitions.map((definition) => (
                    <FormField
                      key={definition.id}
                      label={`${definition.label}${definition.required ? ' *' : ''}`}
                      hint={`${definition.valueType} · ${definition.key}`}
                    >
                      <input
                        type="number"
                        step={definition.valueType === 'boolean' ? '1' : 'any'}
                        value={values[definition.key] ?? ''}
                        onChange={(event) =>
                          setValues((current) => ({
                            ...current,
                            [definition.key]: event.target.value,
                          }))
                        }
                        className={inputClass}
                        placeholder={definition.valueType === 'boolean' ? '0 or 1' : '0'}
                      />
                    </FormField>
                  ))
                )}
              </div>
              <button type="submit" disabled={busy} className={buttonClass}>
                {busy ? 'Saving…' : 'Save scorecard'}
              </button>
            </form>
          )}
        </section>

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">Scorecards for match</h2>
            <span className="font-mono text-xs text-arena-cyan">
              {titleCase(selectedMatch?.stage ?? 'no match')}
            </span>
          </div>
          {existing.length === 0 ? (
            <EmptyState
              title="No scorecards yet"
              description="Statistics saved for the selected match will appear here."
            />
          ) : (
            <DataTable rows={existing} columns={columns} emptyMessage="No scorecards found." />
          )}
        </section>
      </div>
    </div>
  )
}
