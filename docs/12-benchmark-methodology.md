# 12 — Benchmark methodology

## Objective

Compare **OpenCode native** against the **Claude compatibility model** on the ARENA LEAGUE repository without changing the task, model, parameters, or evidence procedure between arms. The benchmark measures agent workflow effectiveness, not marketing claims.

## Fixed task

Use the same defect in both arms:

> **Duplicate-match fixture bug:** generate or repair a fixture set in which a match identity is duplicated or the same pairing is emitted twice, then identify the cause, implement a fix, and add/extend a deterministic regression test.

All arms must receive the same task statement, repository state, synthetic data, acceptance criteria, and time/iteration limits.

## Controlled variables

| Variable | Requirement |
| --- | --- |
| Repository | Same commit/worktree snapshot for both arms |
| Task | Fixed duplicate-match fixture bug above |
| Model | Same model identifier and version if the two configurations permit it; otherwise record the mismatch explicitly |
| Parameters | Same temperature, top-p, max tokens, context settings, and tool policy where applicable |
| Prompt | Byte-for-byte identical task prompt and system context |
| Data | Synthetic demo fixtures only |
| Environment | Same OS, Node version, installed packages, and network conditions where possible |
| Acceptance | Same correctness rubric and test command |

## Arms

1. **OpenCode native:** canonical V1 configuration for installed OpenCode 1.19.5.
2. **Claude compatibility model:** generated `.claude/` artifacts from `scripts/automation/sync-agents.ts`.

Claude Code CLI is not installed in this environment, so arm 2 is currently **UNAVAILABLE — not run**. Do not publish a comparison until it is actually executed.

## Procedure

1. Record repository commit/hash or snapshot identifier.
2. Confirm versions: Node, OpenCode, model, and (if available) Claude CLI.
3. Reset to a clean worktree; apply only the synthetic starting state.
4. Start a fresh session for each arm; record the session ID immediately.
5. Provide the identical task prompt.
6. Allow the agent to work without hidden hints or manual rescue.
7. Save `opencode export` output for each session.
8. Save `opencode stats` output for each session.
9. Record wall-clock duration.
10. Record tool calls and categorize them.
11. Record the exact files inspected and modified.
12. Run the same tests/build commands after each arm; save raw output.
13. Evaluate correctness against the rubric.
14. Restore or isolate worktree changes between arms.
15. Generate the report only from captured evidence.

## Required captures

| Field | Source |
| --- | --- |
| Session ID | Agent session metadata |
| `opencode export` | Saved export file/transcript |
| `opencode stats` | Saved stats output |
| Duration | Start/end timestamps |
| Tool calls | Log/export analysis |
| Files inspected | Tool-call and transcript analysis |
| Files modified | Git diff/worktree analysis |
| Tests | Exact commands and raw results |
| Correctness | Rubric score with evidence |
| Errors/blockers | Observed diagnostics only |

If a capture is missing, write `UNAVAILABLE` for that field. Never reconstruct plausible values.

## Correctness rubric

| Check | Weight |
| --- | --- |
| No duplicate match IDs or duplicate pairings in regenerated fixtures | High |
| Fix preserves deterministic IDs and purity | High |
| Regression test fails before and passes after the fix | High |
| Existing fixture/standings tests remain green | High |
| Scope limited to relevant modules/tests | Medium |
| Clear root-cause explanation backed by transcript evidence | Medium |
| No synthetic-data or security violations | Medium |
| No fabricated claims in final report | Mandatory |

A result is not correct if tests were not run or if the agent only changed documentation without fixing the defect.

## Reporting template

```markdown
Arm: OpenCode native | Claude compatibility
Repository snapshot: <observed>
Session ID: <observed or UNAVAILABLE>
Model/parameters: <observed or UNAVAILABLE>
Duration: <observed or UNAVAILABLE>
Tool calls: <observed or UNAVAILABLE>
Files inspected: <observed or UNAVAILABLE>
Tests: <command + observed result or UNAVAILABLE>
Correctness: <score + evidence or UNAVAILABLE>
Export/stats: <artifact paths or UNAVAILABLE>
Result: COMPLETED | FAILED | BLOCKED | UNAVAILABLE — not run
```

## Honesty rules

- Never fabricate session IDs, durations, tool counts, test results, or scores.
- Never label a task successful without raw output or a reproducible transcript.
- Never treat configuration presence as benchmark execution.
- Never use one arm's evidence for the other arm.
- If Claude CLI is missing, state that the comparison is unavailable.
- If OpenCode is run but Claude is not, report a single-arm observation, not a comparison.

## Current status

The harness is present at `scripts/benchmark/` and `npm run bench:report` records observed evidence only. No benchmark run is recorded in this repository. The fixed task and protocol are defined; results remain **UNAVAILABLE — not run**.
