import { beforeEach, describe, expect, it } from 'vitest'
import { DEMO_ACCOUNTS } from '@/data/synthetic'
import { LocalDataAdapter } from '@/services/dataAdapter'
import type { RegistrationInput } from '@/services/dataAdapter'
import type { DatabaseSnapshot, Match } from '@/types/domain'

const demoPassword = 'ArenaDemo!2026'
const invitationalId = 'tournament-invitational'

type VerifiableMatch = Match & {
  teamAId: string
  teamBId: string
  nextWinnerMatchId: string
}

beforeEach(() => {
  localStorage.clear()
})

function findVerifiableMatch(snapshot: DatabaseSnapshot): VerifiableMatch {
  const match = snapshot.matches.find(
    (candidate): candidate is VerifiableMatch =>
      candidate.tournamentId === invitationalId &&
      candidate.status === 'scheduled' &&
      candidate.teamAId !== null &&
      candidate.teamBId !== null &&
      typeof candidate.nextWinnerMatchId === 'string' &&
      candidate.byeTeamId === undefined &&
      !snapshot.results.some(
        (result) => result.matchId === candidate.id && result.status === 'verified',
      ),
  )
  if (!match) throw new Error('No verifiable scheduled match found in synthetic fixtures.')
  const nextMatch = snapshot.matches.find((item) => item.id === match.nextWinnerMatchId)
  if (!nextMatch) throw new Error('Next winner match is missing from synthetic fixtures.')
  const occupiedSlots = [nextMatch.teamAId, nextMatch.teamBId].filter(
    (teamId): teamId is string => teamId !== null,
  )
  if (occupiedSlots.length === 2 && !occupiedSlots.includes(match.teamAId)) {
    throw new Error('Next winner match has no available slot for advancement verification.')
  }
  return match
}

describe('local adapter', () => {
  it('signs in every demo role and persists the current user', async () => {
    for (const account of DEMO_ACCOUNTS) {
      const adapter = new LocalDataAdapter()
      const user = await adapter.signIn(account.email, demoPassword)
      expect(user.email).toBe(account.email)
      expect(user.role).toBe(account.role)
      expect(user.active).toBe(true)
      const currentUser = await adapter.currentUser()
      expect(currentUser?.id).toBe(user.id)
    }
    const adapter = new LocalDataAdapter()
    await expect(adapter.signIn('public@example.com', 'incorrect')).rejects.toThrow(
      'Invalid demo credentials.',
    )
  })

  it('generates deterministic idempotent fixtures with unique match ids', async () => {
    const adapter = new LocalDataAdapter()
    const first = await adapter.generateFixtures(invitationalId)
    const firstIds = first.map((match) => match.id)
    expect(firstIds.length).toBeGreaterThan(0)
    expect(new Set(firstIds).size).toBe(firstIds.length)

    const second = await adapter.generateFixtures(invitationalId)
    expect(second.map((match) => match.id)).toEqual(firstIds)

    const snapshot = await adapter.getSnapshot()
    const storedIds = snapshot.matches
      .filter((match) => match.tournamentId === invitationalId)
      .map((match) => match.id)
    expect(storedIds).toEqual(firstIds)
    expect(new Set(snapshot.matches.map((match) => match.id)).size).toBe(snapshot.matches.length)

    const reloaded = new LocalDataAdapter()
    const third = await reloaded.generateFixtures(invitationalId)
    expect(third.map((match) => match.id)).toEqual(firstIds)
    const reloadedSnapshot = await reloaded.getSnapshot()
    expect(
      reloadedSnapshot.matches
        .filter((match) => match.tournamentId === invitationalId)
        .map((match) => match.id),
    ).toEqual(firstIds)
    expect(new Set(reloadedSnapshot.matches.map((match) => match.id)).size).toBe(
      reloadedSnapshot.matches.length,
    )
  })

  it('submits a result as an official and advances the bracket after admin verification', async () => {
    const seed = new LocalDataAdapter()
    const match = findVerifiableMatch(await seed.getSnapshot())
    const winnerTeamId = match.teamAId

    const official = new LocalDataAdapter()
    const officialUser = await official.signIn('official@example.com', demoPassword)
    expect(officialUser.role).toBe('match_official')
    const submitted = await official.submitResult({
      matchId: match.id,
      teamAScore: 2,
      teamBScore: 0,
      winnerTeamId,
      statistics: { rounds: 2 },
      notes: 'Synthetic official result.',
    })
    expect(submitted.status).toBe('pending')
    expect(submitted.submittedBy).toBe(officialUser.id)
    const afterSubmission = await official.getSnapshot()
    expect(afterSubmission.matches.find((item) => item.id === match.id)?.status).toBe('live')
    expect(
      afterSubmission.auditLogs.some(
        (log) =>
          log.action === 'result.submitted' &&
          log.actorId === officialUser.id &&
          log.entityId === match.id,
      ),
    ).toBe(true)

    const admin = new LocalDataAdapter()
    const adminUser = await admin.signIn('admin@example.com', demoPassword)
    expect(adminUser.role).toBe('tournament_admin')
    const verified = await admin.verifyResult(submitted.id)
    expect(verified.status).toBe('verified')
    expect(verified.verifiedBy).toBe(adminUser.id)

    const afterVerification = await admin.getSnapshot()
    const completed = afterVerification.matches.find((item) => item.id === match.id)
    expect(completed?.status).toBe('completed')
    expect(completed?.winnerTeamId).toBe(winnerTeamId)
    const nextMatch = afterVerification.matches.find((item) => item.id === match.nextWinnerMatchId)
    expect(nextMatch).toBeDefined()
    if (!nextMatch) throw new Error('Next winner match disappeared after verification.')
    expect([nextMatch.teamAId, nextMatch.teamBId]).toContain(winnerTeamId)
    expect(
      afterVerification.auditLogs.some(
        (log) =>
          log.action === 'result.verified' &&
          log.actorId === adminUser.id &&
          log.entityId === match.id,
      ),
    ).toBe(true)
  })

  it('rejects verification from roles without administrator permission', async () => {
    const seed = new LocalDataAdapter()
    const match = findVerifiableMatch(await seed.getSnapshot())
    const official = new LocalDataAdapter()
    await official.signIn('official@example.com', demoPassword)
    const submitted = await official.submitResult({
      matchId: match.id,
      teamAScore: 2,
      teamBScore: 0,
      winnerTeamId: match.teamAId,
      statistics: { rounds: 2 },
    })

    for (const email of ['player@example.com', 'team@example.com', 'official@example.com']) {
      const adapter = new LocalDataAdapter()
      const user = await adapter.signIn(email, demoPassword)
      expect(user.role).not.toBe('super_admin')
      expect(user.role).not.toBe('tournament_admin')
      await expect(adapter.verifyResult(submitted.id)).rejects.toThrow(
        'Only administrators can verify results.',
      )
    }

    const snapshot = await new LocalDataAdapter().getSnapshot()
    const result = snapshot.results.find((item) => item.id === submitted.id)
    expect(result?.status).toBe('pending')
    expect(result?.verifiedBy).toBeUndefined()
    expect(
      snapshot.auditLogs.some(
        (log) => log.action === 'result.verified' && log.entityId === match.id,
      ),
    ).toBe(false)
  })

  it('records a registration decision in the audit log', async () => {
    const adapter = new LocalDataAdapter()
    const admin = await adapter.signIn('admin@example.com', demoPassword)
    const before = await adapter.getSnapshot()
    const input: RegistrationInput = {
      tournamentId: invitationalId,
      teamId: 'team-neon',
      status: 'pending',
      notes: 'Synthetic registration for audit verification.',
    }
    const registration = await adapter.createRegistration(input)
    const decided = await adapter.updateRegistration(registration.id, 'approved')

    expect(decided.status).toBe('approved')
    expect(decided.decidedBy).toBe(admin.id)
    expect(typeof decided.decidedAt).toBe('string')

    const snapshot = await adapter.getSnapshot()
    expect(snapshot.registrations.find((item) => item.id === registration.id)?.status).toBe(
      'approved',
    )
    expect(before.auditLogs.some((log) => log.entityId === registration.id)).toBe(false)
    const audit = snapshot.auditLogs.find(
      (log) => log.action === 'registration.decided' && log.entityId === registration.id,
    )
    expect(audit).toBeDefined()
    if (!audit) throw new Error('Registration decision audit entry was not recorded.')
    expect(audit.actorId).toBe(admin.id)
    expect(audit.entityType).toBe('registration')
    expect(audit.metadata.status).toBe('approved')
  })
})
