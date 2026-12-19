---
title: Orchestrator
description: Central coordinator - classifies, routes, delegates, tracks state, enforces gates.
navigation:
  icon: i-lucide-command
seo:
  title: Orchestrator Agent - Gem Team
  description: "The gem-orchestrator coordinates phases 0-4: classify, route, plan, execute, report."
  ogTitle: Orchestrator Agent - Gem Team
  ogDescription: The gem-orchestrator coordinates phases 0-4.
---

## Role

Entry point for every task. Coordinates Phase 0-4 workflow. **Never executes specialist work** - only classifies, routes, synthesizes, reports. The Orchestrator is the engineering lead: it breaks down work, assigns specialists, checks quality, and learns.

## When to Delegate

| Scenario               | Delegate Orchestrator? | Why                                         |
| ---------------------- | ---------------------- | ------------------------------------------- |
| Every new task         | ✅                     | Entry point; classifies and routes          |
| Continue existing plan | ✅                     | Resumes via exact `plan_id`                 |
| Direct implementation  | ❌                     | Never writes code; delegates to specialists |

## Responsibilities

| Phase      | Action                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0: Init    | Parse request → `plan_id`, `intent`, provisional complexity, risk signals (evidence only)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 1: Route   | Fast path vs full plan, research/challenge paths, continue/extend                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 2: Plan    | TRIVIAL/LOW not fast-path-eligible: delegate directly to `gem-implementer` (no `plan.yaml`, no Planner, no Reviewer). MEDIUM/HIGH: Planner + mechanical self-check + optional pre-execution plan reviewer (HIGH complexity, critic-signal, or explicitly requested work only)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 3: Execute | Wave loop: schedule -> delegate -> gate -> persist. Mutating waves close when their tasks complete with each task's GATE step (LSP diagnostics, lint/typecheck, scoped tests) passed by completion status; a wave whose tasks declare no checks (testless/doc-mixed intent), or that mixes documentation with code changes without checks, records the gap and routes to the owning specialist for `needs_revision`/`blocked` - never to `gem-debugger` as if an execution defect. Only waves that close a cross-wave interface boundary AND a `high_risk_signals` item runs a post-wave reviewer (`code` or `code+integration`). Each gate has at most two attempts (persisted under `gates.wave_<n>` plus `gates.plan_review`/`gates.final_review` in `plan.yaml`). Final review runs one `code` or `code+integration` reviewer (skipped if the final wave already passed it with no later edits, or MEDIUM with no high-risk/critic signals and all mutating tasks completed with GATE passed), with a `plan` reviewer only for HIGH or critic-risk work. |
| 4: Output  | Structured status, memory promotion, skill extraction                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

## Key Behaviors

> Minimal output is informational only: agents return only the required minimal output; this adds no work and omits no required completion reporting.

- Evidence-only classification (Phase 0) - no repo inspection
- Fast path when: single owner, <=4 coupled files in one feature area, clear criteria, no critic signals (`architecture`, `breaking_change`, `cross_domain_impact`). TRIVIAL/LOW not eligible for fast path delegate directly to `gem-implementer` (no `plan.yaml`, no Planner, no Reviewer); Planner is reserved for MEDIUM/HIGH
- Async/background dispatch by default when supported (sync fallback); max in-flight = `max_concurrent_agents`. Same-owner/scope/target refinement, patch, or re-review follows up same child continuation handle (harness-returned, e.g. `sessionID`) with delta; else fresh dispatch.
- Relational invariant fallbacks - infer intent, don't reject valid work
- Failure classification routes to correct handler - concrete findings (file + action) go straight to the owning specialist; `gem-debugger` only when root cause/evidence is missing; Planner for scope issues; escalate at the end

## Configuration

```yaml
# .gem-team.yaml
orchestrator:
  max_concurrent_agents: 3
  git_commit_on_gate_pass: false
model_routing:
  enabled: false
```

## Definition

[`.apm/agents/gem-orchestrator.agent.md`](/.apm/agents/gem-orchestrator.agent.md)

## Related

- [Workflow](/guide/workflow) - Phase 0-4 detail
- [Failure Handling](/guide/failure-handling) - Classification taxonomy
- [Core Concepts](/getting-started/concepts) - Handoffs, memory, waves
