---

title: Phase 3 - Execute
description: Run waves, delegate to specialists, verify results, and persist state.
navigation:
  icon: i-lucide-play-circle
seo:
  title: Execute - Gem Team
  description: "Phase 3: run waves, delegate to specialists, verify results, and handle failures."
  ogTitle: Execute - Gem Team
  ogDescription: Phase 3: run waves and delegate to specialists.
---

## Purpose

Execute the wave plan through ordered waves with parallel task execution, scoped delegation, and verification gates.

---

## Wave Loop (Single Loop for All Planned Work)

```
Load plan.yaml
       │
       ▼
┌──────────────────┐
│  Lowest Incomplete │──► Schedule eligible tasks
│      Wave          │     (plan order, max_concurrent)
└────────┬───────────┘
         │
         ▼
┌──────────────────┐
│  Delegate Each   │──► Specialist receives:
│     Task         │     plan_id, config_snapshot,
└────────┬───────────┘     cluster shared_context,
         │                 task_id, task_definition,
         ▼                 handoff (cache-lifetime order)
┌────────────────__┐
│  Persist State   │──► Update plan.yaml (single authoritative record)
│   & Evidence     │     Track task and gate state
└────────┬──────────┘
         │
         ▼
┌──────────────────┐
│  Gate & Accept   │──► Persist eligible gate state
│     Results      │     Delegate selected reviewer if eligible
└────────┬──────────┘
         │
         ▼
   Next wave or Done
```

:::tip[WAVE BARRIERS]
Each wave completes before next. Within a wave, independent tasks dispatch async in parallel when supported (sync fallback), up to `max_concurrent_agents` in-flight. Close wave only after all dispatched tasks/gates resolve (completion signal, no polling).
:::

---

## Delegation Payload (Cache-Lifetime Order)

Every task receives fields in **cache-lifetime order** for maximum prefix reuse:

```yaml
# Plan-constant (same for all tasks in plan)
plan_id: "20261121-user-search-api"
config_snapshot: { ... }

# Cluster-shared (same for tasks in cluster)
context_cluster: "api-search"
shared_context: "REST patterns: ...; Pagination: src/utils/pagination.ts"

# Per-task (differs per task)
task_id: "implement-search"
task_definition:
  objective: "Implement GET /api/users/search"
  acceptance_criteria: [...]
  handoff:
    constraints: [...]
    relevant_context:
      - "research-api-patterns: patterns=REST, pagination=src/utils/pagination.ts"
    plan_context:
      architectural_boundaries: ["api layer", "user module"]
      risk_decisions: ["stateless search", "cursor pagination"]
    global_findings:
      - finding: "Prisma case-insensitive: contains + mode: insensitive"
        confidence: 0.98
        source_task: "research-api-patterns"
    memory_injection:
      repo: ["API conventions: Zod for query validation"]
      session: []

# Per-attempt (only on retry)
retries_used: 1
```

---

## Scheduling Rules

| Rule                     | Description                                                                                              |
| ------------------------ | -------------------------------------------------------------------------------------------------------- |
| **Plan order**           | Waves run sequentially (1 → 2 → 3)                                                                       |
| **Parallel within wave** | Up to `orchestrator.max_concurrent_agents` in-flight (async when supported)                              |
| **Cluster contiguity**   | Same `context_cluster` runs back-to-back                                                                 |
| **Ownership protection** | Overlapping ownership -> never parallel                                                                  |
| **Retries count**        | Retry/follow-up consumes in-flight slot                                                                  |
| **Handle reuse**         | Same owner+scope/target retry/refinement/re-review -> same child handle (e.g. `sessionID`) + delta; else fresh dispatch |

---

## Specialist Delegation

| Agent                      | When Delegated                   | Key Handoff Fields                                         |
| -------------------------- | -------------------------------- | ---------------------------------------------------------- |
| `gem-implementer`          | Features, fixes, refactors (TDD) | `constraints`, `relevant_context`, `plan_context`          |
| `gem-debugger`             | Bug fixes (after diagnosis)      | `failure`, `expected_behavior`, `evidence`                 |
| `gem-researcher`           | Exploration tasks                | `exploration_mode`, `handoff`                              |
| `gem-reviewer`             | Review gates                     | `review_mode`, `review_target`, `review_scope`, `evidence` |
| `gem-browser-tester`       | UI/E2E testing                   | Test scope, visual regression config                       |
| `gem-devops`               | Infrastructure, CI/CD            | Deployment target, approval gates                          |
| `gem-documentation-writer` | Docs, API docs, diagrams         | Target audience, format, scope                             |
| `gem-code-simplifier`      | Refactoring, dead code removal   | Target files, preservation rules                           |

**All delegation via Orchestrator** - never direct agent-to-agent.

---

## Verification Gates

### Orchestrator-Selected Review Mode

The Orchestrator selects the review mode, target, scope, and gate eligibility.
Reviewer invocation is not automatic for every task. A reviewer is delegated
when the Orchestrator selects an eligible plan review, post-wave gate, or final
review and provides the matching mode, target, scope, criteria, and evidence.

Pre-execution plan review is eligible only when HIGH structural complexity,
`critic_signals` (`architecture`, `breaking_change`, `cross_domain_impact`), or
an explicit review request is present (non-critic `high_risk_signals` elevate
code/integration gates to `high` mode without forcing extra `plan` reviews). The
Orchestrator selects `high` mode for HIGH/high-risk work, `critic` mode for
architecture, breaking-change, or cross-domain signals, and `standard` mode for
an explicit review request that has no risk-specific signal.

### Review Handoff

```yaml
review_mode: "standard" # standard | high | critic
review_target: "code+integration" # plan | task | code | integration | code+integration | decision | docs | config
review_scope: "changed" # changed | affected | related | full
handoff:
  target_reference: "src/api/users/search.ts"
  criteria:
    - "API conventions followed"
    - "Contract integrity (request/response types)"
    - "Security: input validation"
  risk_ref: "api_change, contract_change"
  evidence:
    - "tests/api/users/search.test.ts"
    - "src/api/conventions.md"
```

**Reviewer evaluates what it's handed** - `plan`/`task`/`decision` reviews don't gather more; `code`/`config`/`integration`/`code+integration` reviews inspect handed targets and 1-hop contract boundaries, trusting passing static/test checks and stopping once material criteria hold with confidence.

### Post-Wave Quality Gate

Every mutating wave closes when its tasks complete: each mutating task runs its GATE step (LSP diagnostics, lint/typecheck, scoped tests) per the implementer contract and passes by completion status. If a wave's tasks carry no checks by declared intent (testless/doc-mixed), or the wave mixes documentation with code changes without checks, record the gap and route it to the owning specialist for a `needs_revision`/`blocked` record instead of closing the wave - do NOT send it to `gem-debugger` as if it were an execution defect. Only a genuinely failed check routes as `fixable` per classification before invoking `gem-reviewer`.

A post-wave `gem-reviewer` gate runs after all tasks in a wave complete and before the next wave starts only when the wave closes a cross-wave interface boundary that later waves depend on AND a `high_risk_signals` item applies to the wave or plan. Read-only-only, documentation-only, and zero-code/config waves never run a post-wave reviewer - they rely on each task's GATE step passing by completion status. Standard `MEDIUM` waves without `high_risk_signals` skip the post-wave `gem-reviewer`.

Integration signals (`architecture`, `contract_change`, `breaking_change`, `api_change`, `schema_change`, `data_flow_change`, `migration`, `shared_state`, `cross_domain_impact`, `HIGH` complexity, or multi-component/multi-specialist fan-in) determine whether integration checks run alongside code checks.

For an eligible wave, run one `gem-reviewer` task (`review_scope: changed`), never exceeding `orchestrator.max_concurrent_agents`:

| Condition                 | Target             | Scope     | Purpose                                                    |
| ------------------------- | ------------------ | --------- | ---------------------------------------------------------- |
| Code/security risk only   | `code`             | `changed` | Review modified files in wave (1-hop boundary checks)      |
| Integration signals apply | `code+integration` | `changed` | Single-pass code + boundary/contract review over wave diff |

`review_mode` follows risk/complexity:

- `standard` - MEDIUM, no high-risk signals
- `high` - HIGH complexity or high-risk signals
- `critic` - `architecture`, `breaking_change`, `cross_domain_impact` signals

The gate passes when the required reviewer passes. A `warning` verdict passes only when the reviewer reports no completion-blocking finding or blocker. Reviewers collect every material actionable finding in one pass rather than stopping at the first blocking finding.

Failure routing depends on each finding's `artifact_type` (or the review target). The Orchestrator records both the repair target and the owner in the durable gate state:

- `code` or `integration` -> target matching the finding's `artifact_type`; route concrete reviewer findings (`file` + `action`) directly to `owner` (`gem-implementer`), and use `gem-debugger` -> `gem-implementer` only for unexplained runtime/test failures or failed direct fixes
- `documentation` or `configuration` -> target matching the review target, owner is the owning specialist
- `plan` -> target `plan`, owner `gem-planner`

The next wave is blocked until the gate passes or the gate is blocked after its final attempt.

### Final Review Gate

The final review runs after all waves complete and before Phase 4 output. It runs for `MEDIUM`/`HIGH` complexity or when any `high_risk_signals` (or `critic_signals`) applies - and is skipped when no wave mutated code/config, when the final mutating wave already passed the same or broader target with no later code/config edits, or when the plan is `MEDIUM` with no `high_risk_signals` (and no `critic_signals`) and all mutating tasks completed with GATE passed.

Run one final `gem-reviewer` task with `review_scope: changed` (use `related` when HIGH complexity or critic_signals apply) (skipped if the final mutating wave already passed the same or broader target with no subsequent code or config edits):

| Condition                 | Target             | Scope     | Purpose                                                        |
| ------------------------- | ------------------ | --------- | -------------------------------------------------------------- |
| Code/security scope only  | `code`             | `changed` | Review all plan-modified files (1-hop boundary checks)         |
| Integration signals apply | `code+integration` | `changed` | Single-pass code + boundary/contract review across plan output |

Use `related` instead of `changed` for HIGH complexity or critic_signals.

There is no routine post-execution plan review. Add a `review_target: plan` reviewer only for `HIGH` or critic-risk work, after the code/integration reviewer finishes, and limit its scope to acceptance-criteria coverage. The plan reviewer is not run in parallel with the code/integration reviewer.

Failure routing uses the same target-based rules as the post-wave gate: concrete `code` or `integration` findings (`file` + `action`) -> `gem-implementer` directly (`gem-debugger` -> `gem-implementer` only for unexplained runtime/test failures); documentation or configuration -> the owning specialist; `plan` -> `gem-planner`. Phase 4 output is blocked until the gate passes or the gate is blocked after its final attempt.

### Gate Attempts and Persistence

Gate attempts are tracked in Orchestrator session state (one gate cycle = one attempt), avoiding extra `plan.yaml` writes before passing gates.

- A gate has at most **two total attempts** per run.
- If attempt one fails, route repair work and run attempt two.
- If attempt two fails, persist `status: blocked`, failure reason, and findings on the affected task/plan without invoking a third attempt.
- Task and wave status is persisted at wave completion or whenever a task/gate blocks.

### Task Retries Are Independent

A task result of `needs_retry` permits at most **three total task attempts**. Increment `retries_used` before retrying the same task with unchanged scope and evidence.

Task retry attempts are independent from quality-gate attempts: they do not consume, reset, or increment the gate counter, and gate attempts do not consume, reset, or increment `retries_used`.

---

## Persistence & State Tracking

### Persistent Plans (MEDIUM/HIGH)

```
docs/plan/{plan_id}/
├── plan.yaml              # Authoritative (mutable execution state + gates persisted under gates.*)
├── wave-1/
│   ├── task-a/
│   │   ├── output.md      # Agent output
│   │   ├── handoff.yaml   # Typed handoff for downstream
│   │   └── artifacts/     # Logs, traces, screenshots
│   └── ...
└── wave-2/
    └── ...
```

### plan.yaml (Updated at Wave Boundaries or Blocks)

`plan.yaml` is the single authoritative record at `docs/plan/{plan_id}/plan.yaml`. Task/wave completion, blocked reasons, and gate cycles are persisted there under `gates.wave_<n>` plus `gates.plan_review`/`gates.final_review`.

### Ephemeral Plans (TRIVIAL/LOW)

- No `docs/plan/` artifacts
- State tracked in memory only
- `plan_id` used for correlation

---

## Result Classification & Routing

After each task, Orchestrator classifies result:

| Classification                            | Meaning                  | Handler                                                                                                                                    |
| ----------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `completed`                               | Success, criteria met    | Continue to next task                                                                                                                      |
| `needs_retry`                             | Transient failure        | Retry same task (max 3 total task attempts; increment `retries_used`)                                                                      |
| `needs_revision` + `clarification_needed` | Scope ambiguous          | Ask user, no retry                                                                                                                         |
| `needs_revision` (plan)                   | Plan issue               | Planner with `revision_findings`                                                                                                           |
| `needs_revision` (code)                   | Code issue               | Owning specialist with `revision_findings`                                                                                                 |
| `failed`                                  | Execution failure        | Infer: `fixable` (code) or `needs_replan` (analysis)                                                                                       |
| `fixable` / `regression` / `new_failure`  | Code bug                 | Concrete finding (file + action) → `gem-implementer` directly; `gem-debugger` → `gem-implementer` only when root cause/evidence is missing |
| `needs_replan`                            | Scope/dependencies wrong | Planner (bounded replan)                                                                                                                   |
| `flaky`                                   | Intermittent             | Specialist re-runs once                                                                                                                    |
| `platform_specific`                       | Platform issue           | Specialist verifies criteria                                                                                                               |
| `test_bug`                                | Test defect              | Debugger → Implementer                                                                                                                     |
| `blocked` / `escalate`                    | External dependency      | Stop path, escalate to user                                                                                                                |

---

## Evidence Handling

### Task-Scoped Artifacts (Detailed Evidence)

```
wave-3/implement-search/
├── output.md              # Summary for Orchestrator
├── handoff.yaml           # Typed handoff for next wave
├── artifacts/
│   ├── test-results.xml   # Full test output
│   ├── lint-report.json   # Lint results
│   ├── typecheck.log      # TypeScript output
│   └── coverage/          # Coverage reports
└── handoff-relevant/      # Referenced by downstream tasks
    └── api-contract.json  # OpenAPI spec for reviewer
```

### Handoff References (Not Inlined)

```yaml
# In next task's handoff.relevant_context
- "implement-search: handoff=wave-3/implement-search/handoff.yaml"
- "implement-search: test_results=wave-3/implement-search/artifacts/test-results.xml"
```

**Exception**: `shared_context` findings (consumed by ≥2 tasks) inlined verbatim.

---

## Learning & Memory Promotion

After **final success** (all waves complete):

1. **Evaluate findings** for:
   - Stability (`stable: true`)
   - Reusability (applies beyond this task)
   - Repetition (seen in multiple tasks)
   - Persistence (durable pattern)

2. **Promote if confidence ≥ 0.95** to:
   - **Repo memory** (workspace-scoped, persists with repository)
   - **Session memory** (conversation-scoped, clears after)

3. **Package as skill** if workflow pattern is reusable:
   - `.apm/skills/new-skill/SKILL.md`
   - Scripts, references, assets as needed

---

## Scheduling Example: Wave 2 with Two Implementer Tasks

| Task               | Agent           | Files          | Can Run Parallel?                                    |
| ------------------ | --------------- | -------------- | ---------------------------------------------------- |
| implement-search   | gem-implementer | search.ts      | Yes (with write-search-tests)                        |
| write-search-tests | gem-implementer | search.test.ts | Yes (same agent, overlapping files) → **serialized** |

**Result**: Both coalesced into one task, single invocation, one context copy.

## Concurrency Math

With `max_concurrent_agents: 3`:

| Wave   | Tasks                           | Parallel Slots Used | Wall-Clock      |
| ------ | ------------------------------- | ------------------- | --------------- |
| Wave 1 | 1 researcher                    | 1                   | 1 task duration |
| Wave 2 | 2 implementers (coalesced to 1) | 1                   | 1 task duration |
| Wave 3 | 1 reviewer                      | 1                   | 1 task duration |

**Total**: 3 sequential waves = 3 task durations (no parallelism possible due to wave barriers).

With `max_concurrent_agents: 4` and independent tasks in a wave:

| Wave   | Tasks                            | Parallel Slots Used | Wall-Clock      |
| ------ | -------------------------------- | ------------------- | --------------- |
| Wave 1 | 2 researchers (independent)      | 2                   | 1 task duration |
| Wave 2 | 2 implementers (different files) | 2                   | 1 task duration |

**Total**: 2 sequential waves = 2 task durations.

## Post-Wave Quality Gate: Concrete Example

Wave 2 completes (implement-search + write-search-tests). Plan complexity is MEDIUM with risk signal `api_change`, and the wave changes code, so after the wave's tasks completed with the GATE step passed, the post-wave gate is eligible.

**One combined reviewer runs** (`api_change` is an integration signal):

| Review             | Target             | Scope     | Mode   | Purpose                                              |
| ------------------ | ------------------ | --------- | ------ | ---------------------------------------------------- |
| Code + Integration | `code+integration` | `changed` | `high` | Single-pass code and boundary/contract check on diff |

**If review fails**: route concrete findings (`file` + `action`) by `artifact_type` (`code` or `integration`) directly to `gem-implementer` (using `gem-debugger` -> `gem-implementer` only for unexplained test/runtime failures), then run gate attempt 2. Wave 3 remains blocked.

**If attempt 2 fails**: persist `status: blocked`, reason, and findings. Do not run attempt 3.

A read-only research wave, a documentation-only wave, or a standard `MEDIUM` wave with no `high_risk_signals` would skip the post-wave `gem-reviewer` call.

---

## Final Review Gate: Concrete Example

All waves complete. Plan complexity is MEDIUM with risk signal `api_change`.

**One final reviewer runs** with `review_scope: changed` (use `related` when HIGH complexity or critic_signals apply) (skipped if the final mutating wave already passed `code+integration` with no later code/config edits):

| Review             | Target             | Scope     | Mode   | Purpose                                                 |
| ------------------ | ------------------ | --------- | ------ | ------------------------------------------------------- |
| Code + Integration | `code+integration` | `changed` | `high` | Single-pass code and integration review across all diff |

There is no routine plan review for MEDIUM work. If the work were HIGH or critic-risk, a `review_target: plan` reviewer would run after this reviewer and check only acceptance-criteria coverage.

**If review fails**: route repair work and run final gate attempt 2. Phase 4 output remains blocked. If attempt 2 fails, persist `status: blocked`, reason, and findings without a third attempt.

---

## Evidence Handling Example

**Implementer output (minimal)**:

```yaml
status: "completed"
handoff:
  implemented_files:
    - "src/api/users/search.ts"
  test_files:
    - "tests/api/users/search.test.ts"
  api_contract_path: "wave-3/implement-search/artifacts/api-contract.json"
  test_results_path: "wave-3/implement-search/artifacts/test-results.xml"
```

**Next task's handoff.relevant_context**:

```yaml
relevant_context:
  - "implement-search: handoff=wave-3/implement-search/handoff.yaml"
  - "implement-search: test_results=wave-3/implement-search/artifacts/test-results.xml"
```

**Exception**: `shared_context` findings (consumed by ≥2 tasks) inlined verbatim, not referenced by path.

---

## Learning & Memory Promotion Example

After final success for plan `20261121-user-search-api`:

| Finding                                                      | Confidence | Source Task           | Memory Tier |
| ------------------------------------------------------------ | ---------- | --------------------- | ----------- |
| Pagination helper pattern reusable across endpoints          | 0.98       | implement-search      | repo        |
| Zod query validation convention for search params            | 0.96       | implement-search      | repo        |
| Prisma case-insensitive search: contains + mode: insensitive | 0.99       | research-api-patterns | repo        |

**Skill extraction**: If pagination pattern used in ≥2 tasks → gem-skill-creator packages `.apm/skills/api-pagination/SKILL.md`.

---

## Key Rules

1. **One wave loop** - Ordered waves, parallel within, clustered contiguously
2. **Cache-lifetime payload order** - Plan-constant → cluster → per-task → per-attempt
3. **Scoped delegation** - Each agent gets only what it needs
4. **Verification gates** - Every mutating wave closes when its tasks complete with each task's GATE step passed by completion status, per the implementer contract. Post-wave `gem-reviewer` gates skip read-only, docs-only, and standard `MEDIUM` waves without risk signals; `HIGH` or risk-flagged waves run one `code` or `code+integration` reviewer. The final review runs one `code` or `code+integration` reviewer (skipped if the last wave already passed it with no later edits), with a `plan` reviewer only for HIGH or critic-risk work.
5. **Persist at boundaries or blocks** - Task and wave state is persisted at wave completion or when a task/gate blocks, avoiding pre-gate ceremony writes.
6. **Classify every result** - No blind retries, route to correct handler
7. **Evidence by reference** - Artifacts in task paths, handoffs reference by path
8. **Learn after success** - Stable, check-verified cross-session findings only

---

## Next Phase

→ [Phase 4: Output](/guide/workflow-output) - Status reports, learnings, memory promotion
