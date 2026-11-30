export const TASK_ID = 'duplicate-match-fixture-bug'

export const DUPLICATE_MATCH_FIXTURE_TASK =
  '**Duplicate-match fixture bug:** generate or repair a fixture set in which a match identity is duplicated or the same pairing is emitted twice, then identify the cause, implement a fix, and add/extend a deterministic regression test.'

export const EXPECTED_ARMS = ['opencode-native', 'claude-compatibility'] as const

export type BenchmarkArm = (typeof EXPECTED_ARMS)[number]

export type ControlledVariableKey =
  | 'repository'
  | 'task'
  | 'model'
  | 'parameters'
  | 'prompt'
  | 'data'
  | 'environment'
  | 'acceptance'

export type ControlledVariable = {
  key: ControlledVariableKey
  requirement: string
}

export const CONTROLLED_VARIABLES: readonly ControlledVariable[] = [
  { key: 'repository', requirement: 'Same commit/worktree snapshot for both arms' },
  { key: 'task', requirement: 'Fixed duplicate-match fixture bug above' },
  {
    key: 'model',
    requirement:
      'Same model identifier and version if the two configurations permit it; otherwise record the mismatch explicitly',
  },
  {
    key: 'parameters',
    requirement:
      'Same temperature, top-p, max tokens, context settings, and tool policy where applicable',
  },
  { key: 'prompt', requirement: 'Byte-for-byte identical task prompt and system context' },
  { key: 'data', requirement: 'Synthetic demo fixtures only' },
  {
    key: 'environment',
    requirement:
      'Same OS, Node version, installed packages, and network conditions where possible',
  },
  { key: 'acceptance', requirement: 'Same correctness rubric and test command' },
]

export const CORRECTNESS_RUBRIC: readonly { check: string; weight: string }[] = [
  {
    check: 'No duplicate match IDs or duplicate pairings in regenerated fixtures',
    weight: 'High',
  },
  { check: 'Fix preserves deterministic IDs and purity', weight: 'High' },
  { check: 'Regression test fails before and passes after the fix', weight: 'High' },
  { check: 'Existing fixture/standings tests remain green', weight: 'High' },
  { check: 'Scope limited to relevant modules/tests', weight: 'Medium' },
  { check: 'Clear root-cause explanation backed by transcript evidence', weight: 'Medium' },
  { check: 'No synthetic-data or security violations', weight: 'Medium' },
  { check: 'No fabricated claims in final report', weight: 'Mandatory' },
]
