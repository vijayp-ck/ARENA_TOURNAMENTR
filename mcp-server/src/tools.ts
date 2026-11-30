import { z } from 'zod'
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import fs from 'node:fs/promises'
import path from 'node:path'
import {
  generateDoubleElimination,
  generateGroupStageKnockout,
  generateRoundRobin,
  generateSingleElimination,
  type FixtureOptions,
  type FixtureTeam,
  type TournamentFormat,
} from '../../src/modules/tournament/index'
import { calculateStandings } from '../../src/modules/standings/standings'

export const TOOL_NAMES = [
  'list_tournaments',
  'generate_fixtures',
  'calculate_standings',
  'check_migrations',
  'inspect_project',
] as const

const tournamentFormatSchema = z.enum([
  'single_elimination',
  'double_elimination',
  'round_robin',
  'group_stage_knockout',
])

const tournaments = [
  { id: 'tournament-invitational', name: 'Arena Invitational', format: 'single_elimination', status: 'active', game: 'Valorant', maxTeams: 8 },
  { id: 'tournament-neon-league', name: 'Neon Circuit League', format: 'round_robin', status: 'active', game: 'Counter-Strike 2', maxTeams: 6 },
  { id: 'tournament-worlds', name: 'World Circuit Championship', format: 'group_stage_knockout', status: 'registration', game: 'Valorant', maxTeams: 16 },
  { id: 'tournament-duel', name: 'Duel for Destiny', format: 'double_elimination', status: 'draft', game: 'Rocket League', maxTeams: 8 },
] as const

export function registerTools(server: McpServer): void {
  server.registerTool(
    'list_tournaments',
    {
      title: 'List ARENA LEAGUE tournaments',
      description: 'Lists synthetic tournaments from the local project dataset. Read-only.',
      inputSchema: {
        status: z.string().optional().describe('Optional status filter.'),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ status }) => {
      const rows = status
        ? tournaments.filter((tournament) => tournament.status === status)
        : tournaments
      return jsonResult({ tournaments: rows, count: rows.length })
    },
  )

  server.registerTool(
    'generate_fixtures',
    {
      title: 'Generate deterministic fixtures',
      description: 'Generates fixtures with the project engine. Does not write to the database.',
      inputSchema: {
        tournamentId: z.string().min(1),
        format: tournamentFormatSchema,
        teamIds: z.array(z.string().min(1)).min(2),
        groupCount: z.number().int().min(2).optional(),
        advancePerGroup: z.number().int().min(1).optional(),
        thirdPlaceMatch: z.boolean().optional(),
        bracketReset: z.boolean().optional(),
        homeAndAway: z.boolean().optional(),
        startTime: z.string().optional(),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      const teams: FixtureTeam[] = args.teamIds.map((id, index) => ({
        id,
        name: `Team ${index + 1}`,
        seed: index + 1,
      }))
      const options: FixtureOptions = {
        tournamentId: args.tournamentId,
        format: args.format as TournamentFormat,
        ...(args.groupCount !== undefined ? { groupCount: args.groupCount } : {}),
        ...(args.advancePerGroup !== undefined ? { advancePerGroup: args.advancePerGroup } : {}),
        ...(args.thirdPlaceMatch !== undefined ? { thirdPlaceMatch: args.thirdPlaceMatch } : {}),
        ...(args.bracketReset !== undefined ? { bracketReset: args.bracketReset } : {}),
        ...(args.homeAndAway !== undefined ? { homeAndAway: args.homeAndAway } : {}),
        ...(args.startTime ? { startTime: args.startTime } : {}),
      }
      let generated
      switch (args.format) {
        case 'single_elimination':
          generated = generateSingleElimination(teams, options)
          break
        case 'double_elimination':
          generated = generateDoubleElimination(teams, options)
          break
        case 'round_robin':
          generated = generateRoundRobin(teams, options)
          break
        case 'group_stage_knockout':
          generated = generateGroupStageKnockout(teams, options)
          break
      }
      return jsonResult({
        tournamentId: args.tournamentId,
        format: args.format,
        matchCount: generated.matches.length,
        byeTeams: generated.byeTeams,
        warnings: generated.warnings,
        matches: generated.matches,
      })
    },
  )

  server.registerTool(
    'calculate_standings',
    {
      title: 'Calculate tournament standings',
      description: 'Calculates standings from supplied participants and verified fixtures. Read-only.',
      inputSchema: {
        participants: z.array(
          z.object({
            id: z.string(),
            name: z.string(),
            groupId: z.string().optional(),
          }),
        ),
        matches: z.array(
          z.object({
            teamAId: z.string().nullable(),
            teamBId: z.string().nullable(),
            teamAScore: z.number().optional(),
            teamBScore: z.number().optional(),
            winnerTeamId: z.string().nullable().optional(),
            resultStatus: z.enum(['pending', 'verified', 'rejected']).optional(),
          }),
        ),
        winPoints: z.number().optional(),
        drawPoints: z.number().optional(),
        lossPoints: z.number().optional(),
        tieBreakers: z.array(z.string()).optional(),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      const standings = calculateStandings(args.participants, args.matches, {
        ...(args.winPoints !== undefined ? { winPoints: args.winPoints } : {}),
        ...(args.drawPoints !== undefined ? { drawPoints: args.drawPoints } : {}),
        ...(args.lossPoints !== undefined ? { lossPoints: args.lossPoints } : {}),
        ...(args.tieBreakers ? { tieBreakers: args.tieBreakers } : {}),
      })
      return jsonResult({ standings })
    },
  )

  server.registerTool(
    'check_migrations',
    {
      title: 'Check Supabase migration files',
      description: 'Checks migration file presence and ordering. Does not connect to a database.',
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => {
      const directory = path.resolve(process.cwd(), 'supabase/migrations')
      const files = (await fs.readdir(directory)).filter((file) => file.endsWith('.sql')).sort()
      const required = ['0001_initial_schema.sql', '0002_rls_policies.sql', '0003_functions_and_triggers.sql']
      const missing = required.filter((file) => !files.includes(file))
      return jsonResult({
        directory,
        files,
        required,
        missing,
        ready: missing.length === 0,
      })
    },
  )

  server.registerTool(
    'inspect_project',
    {
      title: 'Inspect ARENA LEAGUE project structure',
      description: 'Lists top-level project directories and source file counts. Read-only.',
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => {
      const root = process.cwd()
      const entries = await fs.readdir(root, { withFileTypes: true })
      const directories = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort()
      const srcCounts = await countFiles(path.resolve(root, 'src'))
      return jsonResult({ root, directories, sourceFiles: srcCounts })
    },
  )
}

export async function runSmokeChecks(): Promise<Record<string, unknown>> {
  const fixtureTeams = ['team-a', 'team-b', 'team-c', 'team-d', 'team-e', 'team-f', 'team-g', 'team-h']
  const fixtures = generateSingleElimination(
    fixtureTeams.map((id, index) => ({ id, name: id, seed: index + 1 })),
    { tournamentId: 'smoke', format: 'single_elimination' },
  )
  const standings = calculateStandings(
    [
      { id: 'team-a', name: 'Team A' },
      { id: 'team-b', name: 'Team B' },
    ],
    [{ teamAId: 'team-a', teamBId: 'team-b', teamAScore: 2, teamBScore: 0, winnerTeamId: 'team-a', resultStatus: 'verified' }],
  )
  const migrationDirectory = path.resolve(process.cwd(), 'supabase/migrations')
  const migrations = (await fs.readdir(migrationDirectory)).filter((file) => file.endsWith('.sql')).sort()
  return {
    toolNames: TOOL_NAMES,
    fixtureMatchCount: fixtures.matches.length,
    fixtureWarningCount: fixtures.warnings.length,
    standingsTopTeam: standings[0]?.entityId ?? null,
    migrations,
  }
}

async function countFiles(directory: string): Promise<Record<string, number>> {
  const counts: Record<string, number> = {}
  const entries = await fs.readdir(directory, { withFileTypes: true })
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name)
    if (entry.isDirectory()) {
      Object.assign(counts, await countFiles(fullPath))
    } else {
      const extension = path.extname(entry.name) || 'none'
      counts[extension] = (counts[extension] ?? 0) + 1
    }
  }
  return counts
}

function jsonResult(value: unknown): CallToolResult {
  return {
    content: [{ type: 'text', text: JSON.stringify(value, null, 2) }],
  }
}
