import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const canonicalAgentsDir = path.join(root, '.opencode', 'agents')
const canonicalSkillsDir = path.join(root, '.opencode', 'skills')
const claudeAgentsDir = path.join(root, '.claude', 'agents')
const claudeSkillsDir = path.join(root, '.claude', 'skills')
const externalSkillsDir = path.join(root, '.agents', 'skills')

const generatedNotice = '> Generated compatibility adapter. Canonical source: `.opencode/`. Do not edit directly.'

type FrontmatterParts = {
  frontmatter: string
  body: string
}

async function main(): Promise<void> {
  const generatedFiles: string[] = []
  const sourceFiles: string[] = []

  await mkdir(claudeAgentsDir, { recursive: true })
  await mkdir(claudeSkillsDir, { recursive: true })
  await mkdir(externalSkillsDir, { recursive: true })

  const agents = (await readdir(canonicalAgentsDir))
    .filter((file) => file.endsWith('.md'))
    .sort()

  for (const file of agents) {
    const sourcePath = path.join(canonicalAgentsDir, file)
    const source = await readFile(sourcePath, 'utf8')
    const name = path.basename(file, '.md')
    const parts = splitFrontmatter(source)
    const description = readField(parts.frontmatter, 'description') ?? `ARENA LEAGUE ${name} agent.`
    const readOnly = /^\s+edit:\s*deny\s*$/m.test(parts.frontmatter)
    const tools = readOnly
      ? 'Read, Grep, Glob, Bash'
      : 'Read, Write, Edit, Grep, Glob, Bash'
    const output = [
      '---',
      `name: ${name}`,
      `description: ${description}`,
      `tools: ${tools}`,
      '---',
      '',
      generatedNotice,
      '',
      parts.body.trim(),
      '',
    ].join('\n')
    const target = path.join(claudeAgentsDir, file)
    await writeIfChanged(target, output)
    generatedFiles.push(path.relative(root, target).replaceAll(path.sep, '/'))
    sourceFiles.push(path.relative(root, sourcePath).replaceAll(path.sep, '/'))
  }

  const skillDirs = (await readdir(canonicalSkillsDir, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()

  for (const name of skillDirs) {
    const sourcePath = path.join(canonicalSkillsDir, name, 'SKILL.md')
    const source = await readFile(sourcePath, 'utf8')
    const output = injectNotice(source, generatedNotice)
    for (const base of [claudeSkillsDir, externalSkillsDir]) {
      const targetDir = path.join(base, name)
      const target = path.join(targetDir, 'SKILL.md')
      await mkdir(targetDir, { recursive: true })
      await writeIfChanged(target, output)
      generatedFiles.push(path.relative(root, target).replaceAll(path.sep, '/'))
    }
    sourceFiles.push(path.relative(root, sourcePath).replaceAll(path.sep, '/'))
  }

  const agentsInstructions = await readFile(path.join(root, 'AGENTS.md'), 'utf8')
  await writeIfChanged(
    path.join(root, 'CLAUDE.md'),
    [
      '# CLAUDE.md',
      '',
      generatedNotice,
      '',
      'Claude Code compatibility is unverified in this environment because the `claude` CLI is unavailable.',
      'OpenCode `AGENTS.md` and `.opencode/` remain canonical.',
      '',
      agentsInstructions.trim(),
      '',
      '## Generated adapter scope',
      '',
      '- `.claude/agents` mirrors canonical OpenCode agents with best-effort Claude frontmatter.',
      '- `.claude/skills` and `.agents/skills` mirror canonical OpenCode skills.',
      '- `.mcp.json` registers the read-only ARENA LEAGUE MCP server.',
      '- Global OAuth-backed MCP servers are not copied because credentials are not stored in the repository.',
      '',
    ].join('\n'),
  )
  generatedFiles.push('CLAUDE.md')

  const settings = {
    permissions: {
      allow: [
        'Bash(npm run lint)',
        'Bash(npm run typecheck)',
        'Bash(npm run test)',
        'Bash(npm run build)',
        'Bash(npm run mcp:check)',
        'Bash(npm run verify)',
      ],
      deny: [
        'Bash(git push --force*)',
        'Bash(git reset --hard*)',
        'Bash(rm -rf*)',
        'Bash(Remove-Item*)',
        'Bash(DROP TABLE*)',
        'Bash(TRUNCATE*)',
      ],
    },
    hooks: {
      PreToolUse: [
        {
          matcher: 'Bash',
          hooks: [
            {
              type: 'command',
              command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .claude/hooks/block-destructive.ps1',
            },
          ],
        },
      ],
    },
  }
  await writeIfChanged(
    path.join(root, '.claude', 'settings.json'),
    `${JSON.stringify(settings, null, 2)}\n`,
  )
  generatedFiles.push('.claude/settings.json')

  const hook = [
    '$ErrorActionPreference = "Stop"',
    '$payload = [Console]::In.ReadToEnd() | ConvertFrom-Json',
    '$command = ""',
    'if ($payload.tool_input -and $payload.tool_input.command) { $command = [string]$payload.tool_input.command }',
    '$blocked = @("git push --force", "git reset --hard", "DROP TABLE", "TRUNCATE", "rm -rf", "Remove-Item")',
    '$deny = $false',
    'foreach ($pattern in $blocked) { if ($command -like "*$pattern*") { $deny = $true } }',
    'if ($deny) {',
    '  [Console]::Out.Write(\'{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"ARENA LEAGUE policy blocks destructive commands."}}\')',
    '} else {',
    '  [Console]::Out.Write(\'{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow"}}\')',
    '}',
    '',
  ].join('\n')
  await writeIfChanged(path.join(root, '.claude', 'hooks', 'block-destructive.ps1'), hook)
  generatedFiles.push('.claude/hooks/block-destructive.ps1')

  const mcp = {
    mcpServers: {
      arena: {
        type: 'stdio',
        command: 'npm',
        args: ['run', 'mcp:start'],
      },
    },
  }
  await writeIfChanged(path.join(root, '.mcp.json'), `${JSON.stringify(mcp, null, 2)}\n`)
  generatedFiles.push('.mcp.json')

  const sourceHashes = await Promise.all(
    sourceFiles.sort().map(async (relativePath) => ({
      path: relativePath,
      sha256: createHash('sha256')
        .update(await readFile(path.join(root, relativePath)))
        .digest('hex'),
    })),
  )
  const manifest = {
    generator: 'scripts/automation/sync-agents.ts',
    canonicalRoot: '.opencode',
    generatedFiles: generatedFiles.sort(),
    sourceHashes,
  }
  await writeIfChanged(
    path.join(root, '.claude', 'generated-manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
  )
  generatedFiles.push('.claude/generated-manifest.json')

  console.log(`Generated ${new Set(generatedFiles).size} compatibility files from ${sourceFiles.length} canonical sources.`)
}

function splitFrontmatter(source: string): FrontmatterParts {
  const normalized = source.replaceAll('\r\n', '\n')
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(normalized)
  if (!match) return { frontmatter: '', body: normalized }
  return { frontmatter: match[1] ?? '', body: match[2] ?? '' }
}

function injectNotice(source: string, notice: string): string {
  const normalized = source.replaceAll('\r\n', '\n')
  const parts = splitFrontmatter(normalized)
  if (!parts.frontmatter) return `${notice}\n\n${normalized.trim()}\n`
  return [
    '---',
    parts.frontmatter,
    '---',
    '',
    notice,
    '',
    parts.body.trim(),
    '',
  ].join('\n')
}

function readField(frontmatter: string, field: string): string | undefined {
  const match = new RegExp(`^${field}:\\s*(.+)$`, 'm').exec(frontmatter)
  return match?.[1]?.trim()
}

async function writeIfChanged(target: string, content: string): Promise<void> {
  await mkdir(path.dirname(target), { recursive: true })
  let current: string | undefined
  try {
    current = await readFile(target, 'utf8')
  } catch {
    current = undefined
  }
  if (current !== content) await writeFile(target, content, 'utf8')
}

void main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error)
  console.error(`Failed to generate Claude compatibility files: ${message}`)
  process.exitCode = 1
})
