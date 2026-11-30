import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import {
  CONTROLLED_VARIABLES,
  DUPLICATE_MATCH_FIXTURE_TASK,
  EXPECTED_ARMS,
  TASK_ID,
  type BenchmarkArm,
} from './task'

const UNAVAILABLE = 'UNAVAILABLE'
const root = process.cwd()
const resultsRoot = path.join(root, 'scripts', 'benchmark', 'results')

const optionSpec = {
  arm: { type: 'string' },
  status: { type: 'string' },
  'session-id': { type: 'string' },
  model: { type: 'string' },
  params: { type: 'string' },
  export: { type: 'string' },
  stats: { type: 'string' },
  duration: { type: 'string' },
  'tool-calls': { type: 'string' },
  'files-inspected': { type: 'string' },
  tests: { type: 'string' },
  correctness: { type: 'string' },
  'repository-snapshot': { type: 'string' },
  help: { type: 'boolean' },
} as const

type OptionName = keyof typeof optionSpec
type ParsedValues = Record<string, string | boolean | (string | boolean)[] | undefined>
type RunStatus = 'COMPLETED' | 'FAILED' | 'BLOCKED'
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
type Observation = { ok: boolean; value: string }
type ArtifactCopy = { source: string; destination: string }

const EVIDENCE_FIELDS: readonly { key: EvidenceKey; flag: OptionName; label: string }[] = [
  { key: 'sessionId', flag: 'session-id', label: 'session id' },
  { key: 'model', flag: 'model', label: 'model' },
  { key: 'params', flag: 'params', label: 'params' },
  { key: 'export', flag: 'export', label: 'export artifact' },
  { key: 'stats', flag: 'stats', label: 'stats artifact' },
  { key: 'duration', flag: 'duration', label: 'duration' },
  { key: 'toolCalls', flag: 'tool-calls', label: 'tool calls' },
  { key: 'filesInspected', flag: 'files-inspected', label: 'files inspected' },
  { key: 'tests', flag: 'tests', label: 'tests' },
  { key: 'correctness', flag: 'correctness', label: 'correctness' },
]

type Manifest = {
  schemaVersion: number
  generator: string
  preparedAt: string
  status: RunStatus
  arm: BenchmarkArm
  evidenceSource: 'cli-args'
  task: {
    id: string
    text: string
    controlledVariables: typeof CONTROLLED_VARIABLES
  }
  repository: {
    snapshot: string
    worktreeStatus: string
    nodeVersion: string
    openCodeVersion: string
  }
  evidence: Evidence
  artifactSources: { export: string; stats: string }
  artifacts: readonly string[]
  missingEvidence: readonly string[]
  errors: readonly string[]
}

function readOption(values: ParsedValues, name: OptionName): string | undefined {
  const value = values[name]
  if (typeof value === 'string' && value.trim() !== '') return value.trim()
  return undefined
}

function parseArm(value: string | undefined): BenchmarkArm | undefined {
  return EXPECTED_ARMS.find((arm): boolean => arm === value)
}

function parseStatus(value: string | undefined): RunStatus | undefined {
  if (value === 'COMPLETED' || value === 'FAILED' || value === 'BLOCKED') return value
  return undefined
}

function relativeFromRoot(target: string): string {
  return path.relative(root, target).split(path.sep).join('/')
}

function observe(command: string, args: readonly string[]): Observation {
  const stdio: ['ignore', 'pipe', 'ignore'] = ['ignore', 'pipe', 'ignore']
  try {
    const output =
      process.platform === 'win32' && command === 'opencode'
        ? execFileSync(
            process.env.ComSpec ?? 'cmd.exe',
            ['/d', '/s', '/c', `opencode ${args.join(' ')}`],
            { cwd: root, encoding: 'utf8', stdio },
          )
        : execFileSync(command, [...args], { cwd: root, encoding: 'utf8', stdio })
    return { ok: true, value: output.trim() }
  } catch {
    return { ok: false, value: '' }
  }
}

function createRunDirectory(arm: BenchmarkArm): string {
  fs.mkdirSync(resultsRoot, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  let runDir = path.join(resultsRoot, `${stamp}-${arm}`)
  let suffix = 2
  while (fs.existsSync(runDir)) {
    runDir = path.join(resultsRoot, `${stamp}-${arm}-${suffix}`)
    suffix += 1
  }
  fs.mkdirSync(runDir)
  return runDir
}

function copyArtifact(
  sourcePath: string | undefined,
  kind: 'export' | 'stats',
  runDir: string,
  errors: string[],
): ArtifactCopy | undefined {
  if (sourcePath === undefined) return undefined
  const absoluteSource = path.resolve(root, sourcePath)
  try {
    const info = fs.statSync(absoluteSource)
    if (!info.isFile()) {
      errors.push(`Supplied ${kind} artifact is not a file: ${sourcePath}`)
      return undefined
    }
    const safeName = path.basename(absoluteSource).replace(/[^A-Za-z0-9._-]+/g, '-') || 'artifact'
    const destination = path.join(runDir, `${kind}-${safeName}`)
    fs.copyFileSync(absoluteSource, destination)
    return { source: sourcePath, destination }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    errors.push(`Could not copy ${kind} artifact '${sourcePath}': ${message}`)
    return undefined
  }
}

function printUsage(): void {
  console.log(
    'Usage: npx tsx scripts/benchmark/run-opencode-benchmark.ts --arm <opencode-native|claude-compatibility> [options]',
  )
  console.log(
    'Required for COMPLETED: --session-id --model --params --export --stats --duration --tool-calls --files-inspected --tests --correctness',
  )
  console.log('Optional: --status <COMPLETED|FAILED|BLOCKED> --repository-snapshot <observed-snapshot>')
}

function main(): void {
  const parsed = parseArgs({
    options: optionSpec,
    strict: true,
    allowPositionals: false,
  })
  const values: ParsedValues = parsed.values

  if (values.help === true) {
    printUsage()
    return
  }

  const armArgument = readOption(values, 'arm')
  const arm = parseArm(armArgument)
  if (arm === undefined) {
    console.error('Error: --arm is required and must be opencode-native or claude-compatibility.')
    process.exitCode = 1
    return
  }

  const statusArgument = readOption(values, 'status')
  const requestedStatus = parseStatus(statusArgument)
  if (statusArgument !== undefined && requestedStatus === undefined) {
    console.error('Error: --status must be COMPLETED, FAILED, or BLOCKED.')
    process.exitCode = 1
    return
  }

  const errors: string[] = []
  const runDir = createRunDirectory(arm)
  const exportCopy = copyArtifact(readOption(values, 'export'), 'export', runDir, errors)
  const statsCopy = copyArtifact(readOption(values, 'stats'), 'stats', runDir, errors)

  const evidence: Evidence = {
    sessionId: UNAVAILABLE,
    model: UNAVAILABLE,
    params: UNAVAILABLE,
    export: UNAVAILABLE,
    stats: UNAVAILABLE,
    duration: UNAVAILABLE,
    toolCalls: UNAVAILABLE,
    filesInspected: UNAVAILABLE,
    tests: UNAVAILABLE,
    correctness: UNAVAILABLE,
  }
  const missingEvidence: string[] = []

  for (const field of EVIDENCE_FIELDS) {
    let value: string | undefined
    if (field.key === 'export') {
      value = exportCopy === undefined ? undefined : relativeFromRoot(exportCopy.destination)
    } else if (field.key === 'stats') {
      value = statsCopy === undefined ? undefined : relativeFromRoot(statsCopy.destination)
    } else {
      value = readOption(values, field.flag)
    }

    if (value === undefined) {
      missingEvidence.push(field.label)
    } else {
      evidence[field.key] = value
    }
  }

  const gitSnapshot = observe('git', ['rev-parse', 'HEAD'])
  const gitStatus = observe('git', ['status', '--porcelain'])
  const openCodeVersion = observe('opencode', ['--version'])
  const repositorySnapshot = readOption(values, 'repository-snapshot') ?? observationText(gitSnapshot)
  const worktreeStatus = !gitStatus.ok
    ? UNAVAILABLE
    : gitStatus.value === ''
      ? 'clean'
      : gitStatus.value

  if (requestedStatus === 'COMPLETED' && (missingEvidence.length > 0 || errors.length > 0)) {
    errors.push('Refused to mark run COMPLETED because required evidence was missing or artifact capture failed.')
  }

  let status: RunStatus
  if (missingEvidence.length > 0 || errors.length > 0) {
    status = requestedStatus === 'FAILED' ? 'FAILED' : 'BLOCKED'
  } else {
    status = requestedStatus ?? 'COMPLETED'
  }

  const artifacts = [exportCopy, statsCopy]
    .filter((item): item is ArtifactCopy => item !== undefined)
    .map((item) => relativeFromRoot(item.destination))

  const manifest: Manifest = {
    schemaVersion: 1,
    generator: 'scripts/benchmark/run-opencode-benchmark.ts',
    preparedAt: new Date().toISOString(),
    status,
    arm,
    evidenceSource: 'cli-args',
    task: {
      id: TASK_ID,
      text: DUPLICATE_MATCH_FIXTURE_TASK,
      controlledVariables: CONTROLLED_VARIABLES,
    },
    repository: {
      snapshot: repositorySnapshot,
      worktreeStatus,
      nodeVersion: process.version,
      openCodeVersion: observationText(openCodeVersion),
    },
    evidence,
    artifactSources: {
      export: exportCopy?.source ?? UNAVAILABLE,
      stats: statsCopy?.source ?? UNAVAILABLE,
    },
    artifacts,
    missingEvidence,
    errors,
  }

  const manifestPath = path.join(runDir, 'manifest.json')
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')

  console.log(`Prepared ${relativeFromRoot(manifestPath)}`)
  console.log(
    `Status: ${status}${missingEvidence.length > 0 ? ` | Missing: ${missingEvidence.join(', ')}` : ''}`,
  )
  console.log(`Artifacts: ${artifacts.length === 0 ? UNAVAILABLE : artifacts.join(', ')}`)
  for (const error of errors) {
    console.error(error)
  }

  if (status !== 'COMPLETED') process.exitCode = 1
}

function observationText(observation: Observation): string {
  if (!observation.ok || observation.value === '') return UNAVAILABLE
  return observation.value
}

try {
  main()
} catch (error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  console.error(`Failed to prepare benchmark evidence: ${message}`)
  process.exitCode = 1
}
