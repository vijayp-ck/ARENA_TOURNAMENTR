import fs from 'node:fs'
import path from 'node:path'
import {
  DUPLICATE_MATCH_FIXTURE_TASK,
  EXPECTED_ARMS,
  TASK_ID,
  type BenchmarkArm,
} from './task'

const UNAVAILABLE = 'UNAVAILABLE'
const root = process.cwd()
const resultsRoot = path.join(root, 'scripts', 'benchmark', 'results')
const reportPath = path.join(root, 'scripts', 'benchmark', 'report.md')

type RunStatus = 'COMPLETED' | 'FAILED' | 'BLOCKED' | 'UNAVAILABLE'
type CompareStatus = 'PASS' | 'FAIL' | 'UNAVAILABLE'
type CompareResult = { status: CompareStatus; detail: string }
type EvidenceKey =
  | 'sessionId'
  | 'model'
  | 'params'
  | 'export'
  | 'stats'
  | 'duration'
  | 'toolCalls'
  | 'filesInspected'
  | 'tests'
  | 'correctness'
type Evidence = Record<EvidenceKey, string>

type Manifest = {
  preparedAt: string
  status: RunStatus
  arm: string
  task: { id: string; text: string }
  repository: {
    snapshot: string
    worktreeStatus: string
    nodeVersion: string
    openCodeVersion: string
  }
  evidence: Evidence
  missingEvidence: readonly string[]
  errors: readonly string[]
  artifacts: readonly string[]
}

type LoadedManifest = { filePath: string; manifest: Manifest }
type LoadResult = { manifests: LoadedManifest[]; malformed: readonly string[] }

const EVIDENCE_LABELS: readonly { key: EvidenceKey; label: string }[] = [
  { key: 'sessionId', label: 'Session ID' },
  { key: 'model', label: 'Model' },
  { key: 'params', label: 'Params' },
  { key: 'duration', label: 'Duration' },
  { key: 'toolCalls', label: 'Tool calls' },
  { key: 'filesInspected', label: 'Files inspected' },
  { key: 'tests', label: 'Tests' },
  { key: 'correctness', label: 'Correctness' },
  { key: 'export', label: 'Export artifact' },
  { key: 'stats', label: 'Stats artifact' },
]

function relativeFromRoot(target: string): string {
  return path.relative(root, target).split(path.sep).join('/')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asText(value: unknown): string {
  return typeof value === 'string' && value.trim() !== '' ? value : UNAVAILABLE
}

function asTextArray(value: unknown): readonly string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string' && item !== '')
}

function asStatus(value: unknown): RunStatus {
  if (value === 'COMPLETED' || value === 'FAILED' || value === 'BLOCKED') return value
  return UNAVAILABLE
}

function parseEvidence(value: unknown): Evidence {
  const record = isRecord(value) ? value : {}
  return {
    sessionId: asText(record.sessionId),
    model: asText(record.model),
    params: asText(record.params),
    export: asText(record.export),
    stats: asText(record.stats),
    duration: asText(record.duration),
    toolCalls: asText(record.toolCalls),
    filesInspected: asText(record.filesInspected),
    tests: asText(record.tests),
    correctness: asText(record.correctness),
  }
}

function parseManifest(value: unknown, filePath: string): LoadedManifest | undefined {
  if (!isRecord(value)) return undefined
  const task = isRecord(value.task) ? value.task : {}
  const repository = isRecord(value.repository) ? value.repository : {}

  return {
    filePath: relativeFromRoot(filePath),
    manifest: {
      preparedAt: asText(value.preparedAt),
      status: asStatus(value.status),
      arm: asText(value.arm),
      task: {
        id: asText(task.id),
        text: asText(task.text),
      },
      repository: {
        snapshot: asText(repository.snapshot),
        worktreeStatus: asText(repository.worktreeStatus),
        nodeVersion: asText(repository.nodeVersion),
        openCodeVersion: asText(repository.openCodeVersion),
      },
      evidence: parseEvidence(value.evidence),
      missingEvidence: asTextArray(value.missingEvidence),
      errors: asTextArray(value.errors),
      artifacts: asTextArray(value.artifacts),
    },
  }
}

function manifestFiles(directory: string): string[] {
  if (!fs.existsSync(directory)) return []
  const found: string[] = []
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name)
    if (entry.isDirectory()) {
      found.push(...manifestFiles(fullPath))
    } else if (entry.isFile() && entry.name === 'manifest.json') {
      found.push(fullPath)
    }
  }
  return found.sort()
}

function loadManifests(): LoadResult {
  const manifests: LoadedManifest[] = []
  const malformed: string[] = []

  for (const filePath of manifestFiles(resultsRoot)) {
    try {
      const parsed: unknown = JSON.parse(fs.readFileSync(filePath, 'utf8'))
      const loaded = parseManifest(parsed, filePath)
      if (loaded === undefined) {
        malformed.push(relativeFromRoot(filePath))
      } else {
        manifests.push(loaded)
      }
    } catch {
      malformed.push(relativeFromRoot(filePath))
    }
  }

  manifests.sort((left, right) => right.manifest.preparedAt.localeCompare(left.manifest.preparedAt))
  return { manifests, malformed }
}

function latestPerArm(manifests: readonly LoadedManifest[]): Map<string, LoadedManifest> {
  const selected = new Map<string, LoadedManifest>()
  for (const item of [...manifests].reverse()) {
    selected.set(item.manifest.arm, item)
  }
  return selected
}

function armLabel(arm: string): string {
  if (arm === 'opencode-native') return 'OpenCode native'
  if (arm === 'claude-compatibility') return 'Claude compatibility'
  return arm
}

function listText(values: readonly string[]): string {
  return values.length === 0 ? 'none' : values.join(', ')
}

function cell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')
}

function compare(
  selected: ReadonlyMap<string, LoadedManifest>,
  selector: (manifest: Manifest) => string,
): CompareResult {
  const arms: BenchmarkArm[] = []
  for (const arm of EXPECTED_ARMS) {
    if (selected.has(arm)) arms.push(arm)
  }
  if (arms.length < 2) {
    return { status: 'UNAVAILABLE', detail: 'Fewer than two arms have manifests' }
  }

  const values = arms.map((arm) => ({
    arm,
    value: selector(selected.get(arm)?.manifest as Manifest),
  }))
  if (values.some((entry) => entry.value === UNAVAILABLE)) {
    return { status: 'UNAVAILABLE', detail: values.map((entry) => `${entry.arm}: ${entry.value}`).join('; ') }
  }
  if (values.every((entry) => entry.value === values[0]?.value)) {
    return { status: 'PASS', detail: values[0]?.value ?? UNAVAILABLE }
  }
  return {
    status: 'FAIL',
    detail: values.map((entry) => `${entry.arm}: ${entry.value}`).join('; '),
  }
}

function canonicalTaskCheck(selected: ReadonlyMap<string, LoadedManifest>): CompareResult {
  const arms: BenchmarkArm[] = []
  for (const arm of EXPECTED_ARMS) {
    if (selected.has(arm)) arms.push(arm)
  }
  if (arms.length < 2) {
    return { status: 'UNAVAILABLE', detail: 'Fewer than two arms have manifests' }
  }

  const values = arms.map((arm) => ({
    arm,
    value: selected.get(arm)?.manifest.task ?? { id: UNAVAILABLE, text: UNAVAILABLE },
  }))
  if (values.some((entry) => entry.value.id === UNAVAILABLE || entry.value.text === UNAVAILABLE)) {
    return { status: 'UNAVAILABLE', detail: 'One or more arms lack canonical task evidence' }
  }
  if (
    values.every(
      (entry) => entry.value.id === TASK_ID && entry.value.text === DUPLICATE_MATCH_FIXTURE_TASK,
    )
  ) {
    return { status: 'PASS', detail: TASK_ID }
  }
  return {
    status: 'FAIL',
    detail: values.map((entry) => `${entry.arm}: ${entry.value.id}`).join('; '),
  }
}

function comparabilityRows(selected: ReadonlyMap<string, LoadedManifest>): string[] {
  const checks: { label: string; result: CompareResult }[] = [
    {
      label: 'Repository snapshot identical between arms',
      result: compare(selected, (manifest) => manifest.repository.snapshot),
    },
    {
      label: 'Canonical task identical between arms',
      result: canonicalTaskCheck(selected),
    },
    {
      label: 'Task id and text identical between arms',
      result: compare(
        selected,
        (manifest) => `${manifest.task.id} :: ${manifest.task.text}`,
      ),
    },
    {
      label: 'Model identical between arms',
      result: compare(selected, (manifest) => manifest.evidence.model),
    },
    {
      label: 'Params identical between arms',
      result: compare(selected, (manifest) => manifest.evidence.params),
    },
  ]

  return checks.map((check) => `| ${check.label} | ${check.result.status} | ${cell(check.result.detail)} |`)
}

function armSections(selected: ReadonlyMap<string, LoadedManifest>): string[] {
  const arms = new Set<string>(selected.keys())
  for (const arm of EXPECTED_ARMS) arms.add(arm)
  const lines: string[] = []

  for (const arm of [...arms].sort()) {
    const loaded = selected.get(arm)
    lines.push(`### ${armLabel(arm)}`)
    if (loaded === undefined) {
      lines.push('- Manifest: UNAVAILABLE — not run')
      lines.push('')
      continue
    }

    const manifest = loaded.manifest
    lines.push(`- Manifest: \`${loaded.filePath}\``)
    lines.push(`- Status recorded in manifest: ${manifest.status}`)
    lines.push(`- Repository snapshot: ${manifest.repository.snapshot}`)
    lines.push(`- Worktree status: ${manifest.repository.worktreeStatus}`)
    lines.push(`- OpenCode version: ${manifest.repository.openCodeVersion}`)
    lines.push(`- Node version: ${manifest.repository.nodeVersion}`)
    for (const field of EVIDENCE_LABELS) {
      lines.push(`- ${field.label}: ${manifest.evidence[field.key]}`)
    }
    lines.push(`- Missing evidence: ${listText(manifest.missingEvidence)}`)
    lines.push(`- Errors: ${listText(manifest.errors)}`)
    lines.push(`- Artifacts: ${listText(manifest.artifacts)}`)
    lines.push('')
  }

  return lines
}

function buildReport(load: LoadResult, selected: ReadonlyMap<string, LoadedManifest>): string {
  const expectedArmCount = EXPECTED_ARMS.filter((arm) => selected.has(arm)).length
  const lines: string[] = []

  lines.push('# Benchmark report')
  lines.push('')
  lines.push(`Generated: ${new Date().toISOString()}`)
  lines.push('')
  lines.push(
    'This report is generated from captured manifests only. It does not execute, verify, or claim benchmark sessions.',
  )
  lines.push('')

  if (load.manifests.length === 0) {
    lines.push('Benchmark result: UNAVAILABLE — not run (no manifests found).')
  } else if (expectedArmCount < 2) {
    lines.push('Benchmark result: UNAVAILABLE — single-arm observation; no comparison.')
  } else {
    lines.push('Benchmark result: manifest-based observation; see comparability below.')
  }
  lines.push('')

  lines.push('## Source')
  lines.push('')
  lines.push(`- Manifest directory: \`${relativeFromRoot(resultsRoot)}\``)
  lines.push(`- Manifests read: ${load.manifests.length}`)
  lines.push(`- Malformed manifests: ${listText(load.malformed)}`)
  lines.push('')

  lines.push('## Comparability')
  lines.push('')
  lines.push('| Check | Status | Evidence |')
  lines.push('| --- | --- | --- |')
  lines.push(...comparabilityRows(selected))
  lines.push('')

  lines.push('## Arms')
  lines.push('')
  lines.push(...armSections(selected))

  return `${lines.join('\n').trimEnd()}\n`
}

function main(): void {
  const load = loadManifests()
  const selected = latestPerArm(load.manifests)
  const report = buildReport(load, selected)

  fs.mkdirSync(path.dirname(reportPath), { recursive: true })
  fs.writeFileSync(reportPath, report, 'utf8')

  const expectedArmCount = EXPECTED_ARMS.filter((arm) => selected.has(arm)).length
  console.log(`Wrote ${relativeFromRoot(reportPath)}`)
  console.log(`Manifests: ${load.manifests.length} | Comparable arms: ${expectedArmCount}`)
}

try {
  main()
} catch (error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  console.error(`Failed to generate benchmark report: ${message}`)
  process.exitCode = 1
}
