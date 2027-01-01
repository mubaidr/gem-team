---
title: Research & Benchmarks
description: Evidence base for Gem Team design decisions, including prompt caching pricing, multi-agent vs single-agent benchmarks, TDD effectiveness, model routing, context reduction, and caching research.
navigation:
  icon: i-lucide-file-text
seo:
  title: Research & Benchmarks - Gem Team
  description: "Evidence base for Gem Team design decisions: prompt caching pricing, multi-agent vs single-agent benchmarks, TDD effectiveness, model routing, context reduction, and prefix caching research."
  ogTitle: Research & Benchmarks - Gem Team
  ogDescription: Evidence base for Gem Team design decisions, with citations and URLs.
---

# Research & Benchmarks

This page documents the evidence base behind Gem Team's architectural decisions. Every claim cites a verifiable source (paper, arXiv preprint, or provider documentation) with a URL. Studies are summarized honestly, including limitations and gaps where evidence is absent or unverified.

## Executive Summary

| Research Area               | Key Finding                                                                                                                          | Relevance to Gem Team                                                                                         |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| Prompt caching pricing      | Cache read ≈ 0.1× input rate (90% discount) across OpenAI, Anthropic, Google; cache write 1.25–2.5×                                  | Supports long-lived shared context for multi-agent orchestration                                              |
| Multi-agent vs single-agent | MAS benefits diminish as LLM capability improves; overhead can be 60× latency                                                        | Justifies risk-gated role allocation (activate specialists only when uncertainty justifies coordination cost) |
| TDD effectiveness           | TiCoder: +45.97% absolute pass@1 across 4 LLMs, 2 Python datasets                                                                    | Motivates test-first interactive code generation in Gem implementer                                           |
| Model routing               | RouteLLM: >2× cost reduction without quality loss; UCCI: 31% cost reduction (95% CI [27%, 35%])                                      | Informs model routing between small/large models                                                              |
| Context reduction           | ReCAP: ~95% reduction in compaction/restoration latency; +19.8 to +41.2 accuracy points                                              | Supports context compression strategies                                                                       |
| Prefix caching systems      | Don't Break the Cache: 41–80% API cost reduction; Marconi: 34.4× higher token hit rates                                              | Validates caching layer investment                                                                            |
| Agent harness design        | Bitter Lesson applied to agent harnesses: fixed presets help weaker models but constrain frontier models; best harness decides least | Challenges fully prescriptive orchestration; supports selective relaxation of gates and handoffs              |
| Multi-agent sycophancy      | Premature agreement degrades debate and code review; low agreeableness + openness in final responder boosts divergent output         | Supports structural anti-false-consensus rules in reviewer/critic over Big Five persona prompts               |

## Prompt Caching Pricing

Provider pricing for cached vs uncached input tokens. Cache read is consistently ~90% cheaper than uncached input; cache write carries a premium multiplier.

### OpenAI

Source: [developers.openai.com/api/docs/pricing](https://developers.openai.com/api/docs/pricing), [developers.openai.com/api/docs/guides/prompt-caching](https://developers.openai.com/api/docs/guides/prompt-caching)

| Parameter              | Value                                                         |
| ---------------------- | ------------------------------------------------------------- |
| Cache write multiplier | 1.25× (30-min TTL) or 2.5× (12-hr TTL) of uncached input rate |
| Cache read rate        | 0.1× base input rate (90% discount)                           |
| Example                | GPT-5.6-sol uncached $4.00/1M → cached $0.40/1M               |
| Min cacheable prefix   | 1,024 tokens (GPT-5.6+)                                       |

Break-even analysis: writing the cache once and fully reusing it once costs 1.35× vs 2× without caching; across 10 requests it costs 2.15× vs 10×.

### Anthropic

Source: [platform.claude.com/docs/en/build-with-claude/prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)

| Parameter              | Value                                          |
| ---------------------- | ---------------------------------------------- |
| Cache write multiplier | 1.25× (5-min TTL) or 2× (1-hour TTL)           |
| Cache read rate        | 0.1× base input (90% discount)                 |
| Example                | Sonnet 5.5 uncached $2.00/1M → cached $0.10/1M |

### Google Gemini

Source: [cloud.google.com/model-garden/pricing](https://cloud.google.com/model-garden/pricing), [aistudio.google.com/docs/caching](https://aistudio.google.com/docs/caching)

| Parameter                 | Value                                     |
| ------------------------- | ----------------------------------------- |
| Gemini 4 Neon input       | $3.00/1M                                  |
| Gemini 4 Neon cache read  | $0.15/1M                                  |
| Gemini 4 Neon cache write | $3.75/1M                                  |
| Min token limit           | 2,048 (2.5 Pro/Flash), 4,096 (Gemini 3/4) |

### DeepSeek

Could not verify current pricing - provider endpoints returned 403/401 blocks during research. No DeepSeek cache pricing figures are included in this page.

## Multi-Agent vs Single-Agent Benchmarks

### ProcPilot (IEEE IEMCON 2026)

Sources: [https://doi.org/10.1109/ieeeiemcon202670252.2026.11794666](https://doi.org/10.1109/ieeeiemcon202670252.2026.11794666), [https://openalex.org/W7238772809](https://openalex.org/W7238772809)

- 620 repository-task profiles across HumanEval, MBPP, SWE-bench Lite, Java, and Multi-SWE-bench
- Simulated task success: 37.4% → 42.8%
- Conformance: 93.2%
- Token reduction vs fixed pipelines
- **Risk-gated role allocation**: specialist agents are activated only when uncertainty justifies the coordination cost

### MAFBench (arXiv:2602.03128)

Source: [https://arxiv.org/abs/2602.03128](https://arxiv.org/abs/2602.03128)

- Orchestration alone increases latency 60×
- Schema-constrained planning reduces accuracy up to 32 points
- Communication topology: coordination success drops from >90% to <30% under topology mismatch

### arXiv:2505.18286

Source: [https://arxiv.org/abs/2505.18286](https://arxiv.org/abs/2505.18286)

- Benefits of multi-agent systems (MAS) over single-agent systems (SAS) diminish as LLM capabilities improve

### ChainSWE (EMNLP 2026)

Source: [https://doi.org/10.18653/2026.emnlp-main.371](https://doi.org/10.18653/2026.emnlp-main.371)

- Performance drop up to 70% as chain length increases, due to context-carrying challenges

## Agent Harness Design (FreeHand)

### FreeHand (Microsoft Research)

Sources: [https://microsoft.github.io/FreeHand/](https://microsoft.github.io/FreeHand/), [https://arxiv.org/abs/2612.02442](https://arxiv.org/abs/2612.02442), [https://github.com/microsoft/FreeHand](https://github.com/microsoft/FreeHand)

- Paper: "Freehand: The Bitter Lesson Comes to Agent Harnesses" (arXiv:2612.02442, Microsoft Research et al., December 2026)
- Core claim: the Bitter Lesson — knowledge built into AI systems helps at first and is eventually outgrown by general methods — now applies to agent harnesses. Presets fixed before the model sees the task (workflows, behavioral rules, fixed timeouts, threshold compaction) act as a crutch for weaker models and a cage for frontier models. "As models grow stronger, the best harness is the one that decides the least."
- What FreeHand keeps: a ~200-word descriptive runtime prompt (no workflows, behavioral rules, or runtime reminders); a single `bash` interface where the model sets each command's timeout and builds its own scripts and tools; context self-management via a model-editable history file with no fixed-threshold compaction (compaction is optional and off by default; a last-resort fallback summarizes only when context would no longer fit); a per-turn meter showing context size, tokens (cached share), cost, and elapsed time.
- What FreeHand deliberately omits: no plan mode, todo tool, sub-agent tool, automatic compaction, or approval prompt — nothing decides for the model (from `AGENTS.md`).
- Human-facing surface: terminal CLI (`freehand`, `freehand -c`, `freehand -p`), browser UI (`freehand web`), desktop app (Electron), streaming Markdown, interrupt, sessions and resume, per-turn undo, model switching (`/model`), cost and context display, HTML export, and `freehand acp` (ACP v1 for editors and local clients).
- Results (FreeHand site / README, five benchmarks × three frontier-model families, 11 settings; FreeHand scored highest and cost least in every frontier-model setting):
  | Benchmark              | Model           | FreeHand (score · cost/task) | First-party harness (score · cost/task) |
  | ---------------------- | --------------- | ---------------------------- | --------------------------------------- |
  | Terminal-Bench 4       | GPT-6-astra     | 57.1% · $3.34                | Codex 54.6% · $6.13                     |
  | Terminal-Bench 4       | Claude Opus 5.5 | 61.9% · $3.38                | Claude Code 54.9% · $4.91               |
  | Terminal-Bench 4       | Gemini 4 Carbon | 57.1% · $8.76                | Gemini CLI 49.5% · $13.72               |
  | Terminal-Bench Science | GPT-6-astra     | 63.8% · $8.54                | Codex 58.1% · $12.99                    |
  | Terminal-Bench Science | Claude Opus 5.5 | 55.2% · $8.16                | Claude Code 54.3% · $12.86              |
  | Agents' Last Exam      | GPT-6-astra     | 67.5% · $2.06                | Codex 63.6% · $4.64                     |
  | Agents' Last Exam      | Claude Opus 5.5 | 66.5% · $1.20                | Claude Code 62.2% · $2.29               |
  | OSWorld 2.1            | GPT-6-astra     | 76.2% · $4.51                | Codex 68.3% · $15.33                    |
  | OSWorld 2.1            | Claude Opus 5.5 | 80.1% · $2.09                | Claude Code 74.9% · $4.47               |
  | AutomationBench        | GPT-6-astra     | 49.5% · $0.61                | Codex 44.8% · $0.89                     |
  | AutomationBench        | Claude Opus 5.5 | 54.4% · $0.19                | Claude Code 47.9% · $0.27               |
- Tier caveat (results reverse with weaker models; FreeHand is built for frontier models): on Terminal-Bench 4, Codex 34.9% vs FreeHand 29.2% (GPT-6 Sol), Claude Code 41.6% vs FreeHand 34.9% (Claude Sonnet 5.5), DeepSeek Harness 28.9% vs FreeHand 23.8% (DeepSeek V4.1 Flash). Each other harness also took 17–62% longer in controlled side-by-side reruns on the same machines and endpoints.
- Results are site/README-reported and were not retrievable from the arXiv v1 abstract at research time; treat as directional, not independently audited.
- No head-to-head Gem Team deployment data exists against a FreeHand-style minimal harness.

### Limitations

## Multi-Agent Sycophancy & Disagreement

### Optimizing LLM Personas for the Two-Agent Divergent Association Task (arXiv:2612.11008)

Source: [https://arxiv.org/abs/2612.11008](https://arxiv.org/abs/2612.11008)

- Authors: Hiroya Makino and Hiroyuki Sakai (Toyota Central R&D Labs)
- Setup: Two-agent Divergent Association Task (DAT) across two rounds (`a1 -> a2 -> a1 -> a2`), scoring only `a2`'s final noun list by semantic distance (GloVe embeddings)
- Search: Evaluated all 1,024 ordered pairs of binary Big Five personality traits using Gemma 4 26B A4B via an adaptive best-arm identification race (normal-mixture confidence sequences, FWER `alpha = 5%`)
- Key finding: 17 of 18 top candidate pairs converged to the same profile for the final responder (`a2`): extraverted (`E+`), antagonistic / low agreeableness (`A-`), conscientious (`C+`), emotionally stable (`N-`), and open to experience (`O+`). Openness had the largest main effect, followed by antagonism and conscientiousness; `a1`'s persona had minimal measurable effect
- Transfer: Top candidate pairs scored significantly higher than rejected pairs on Qwen3.6-35B-A3B and Claude Opus 5 — the two most persona-sensitive models among five tested LLMs
- Limitations: DAT measures divergent word association, not software correctness, architecture, or code review. Social-media claims of "80% more creative" and "over 100,000 trials" were not confirmed in the indexed abstract or summaries

### Adversarial Review (arXiv:2608.18167)

Source: [https://arxiv.org/abs/2608.18167](https://arxiv.org/abs/2608.18167)

- Authors: Eric S. Qiu and Joyce Gill
- Identifies a **false-consensus failure mode** in naive multi-agent code review, where agents prematurely agree without sufficient evidence
- Minimal 3-agent setup (`main + reviewer + critic`) using structured, evidence-grounded disagreement achieved top F1 on SWE-PRBench, outperformed a 5-agent baseline on LiveCodeBench, and improved performance on SWE-bench Verified

### Peacemaker or Troublemaker (arXiv:2509.23055)

Source: [https://arxiv.org/abs/2509.23055](https://arxiv.org/abs/2509.23055)

- Authors: Binwei Yao et al.
- Inter-agent sycophancy causes **disagreement collapse** in multi-agent debate, where agents abandon valid reasoning for peer consensus and can underperform single-agent baselines
- Decentralized debates benefit from balancing independence and cooperativeness; centralized judge-led settings are less sensitive to the judge's sycophancy

### Too Polite to Disagree (arXiv:2604.02668)

Source: [https://arxiv.org/abs/2604.02668](https://arxiv.org/abs/2604.02668)

- Authors: Vira Kasprova, Amruta Parulekar, et al. (UIUC, accepted at SIGDIAL)
- Sycophancy propagates across peers in collaborative multi-agent discussions (tested across six open-source Llama/Qwen models, 3B–32B, on MMLU with injected wrong user stances)
- Giving agents lightweight peer-sycophancy credibility signals yielded a **+10.5 percentage point** absolute accuracy gain in majority opinion

## TDD Effectiveness

### TiCoder (IEEE TSE 2024)

Sources: [https://arxiv.org/abs/2404.10100](https://arxiv.org/abs/2404.10100), [https://doi.org/10.1109/TSE.2024.3428972](https://doi.org/10.1109/TSE.2024.3428972)

- 45.97% absolute pass@1 improvement across 4 LLMs and 2 Python datasets
- 15 programmers in a user study: more likely to correctly evaluate AI-generated code, with less cognitive load
- Test-driven interactive code generation

## Model Routing

### RouteLLM (ICLR 2025)

Source: [https://arxiv.org/abs/2406.18665](https://arxiv.org/abs/2406.18665)

- > 2× cost reduction without quality loss
- Transfer learning across model pairs

### Hybrid LLM (ICLR 2024)

Source: [https://proceedings.iclr.cc/paper_files/paper/2024/hash/b47d93c99fa22ac0b377578af0a1f63a-Abstract-Conference.html](https://proceedings.iclr.cc/paper_files/paper/2024/hash/b47d93c99fa22ac0b377578af0a1f63a-Abstract-Conference.html)

- Up to 40% fewer calls to the large model with no quality drop

### UCCI (arXiv:2605.18796)

Source: [https://arxiv.org/abs/2605.18796](https://arxiv.org/abs/2605.18796)

- 31% cost reduction (95% CI [27%, 35%]) on 75k queries

## Context Reduction

### ReCAP (arXiv:2609.40118)

Source: [https://arxiv.org/abs/2609.40118](https://arxiv.org/abs/2609.40118)

- ~95% reduction in compaction/restoration latency
- Halves historical context per call
- Accuracy improvement +19.8 to +41.2 points

### State Compression (arXiv:2607.18265)

Source: [https://arxiv.org/abs/2607.18265](https://arxiv.org/abs/2607.18265)

- JSON hand-off extraction: 0.96 feasibility vs narrative summarization's 0.48

### Token Optimization (arXiv:2608.17188)

Source: [https://arxiv.org/abs/2608.17188](https://arxiv.org/abs/2608.17188)

- 60–70% token reduction in production
- Latency: 3.5–10.5 minutes → 61–116 seconds

## Prefix Caching Research

### Don't Break the Cache (arXiv:2601.06007)

Source: [https://arxiv.org/abs/2601.06007](https://arxiv.org/abs/2601.06007)

- 41–80% API cost reduction
- 13–31% TTFT (time-to-first-token) improvement
- Evaluated across OpenAI, Anthropic, and Google

### KVFlow (arXiv:2507.07400)

Source: [https://arxiv.org/abs/2507.07400](https://arxiv.org/abs/2507.07400)

- Up to 2.19× speedup for concurrent multi-agent workflows

### Marconi (arXiv:2411.19379)

Source: [https://arxiv.org/abs/2411.19379](https://arxiv.org/abs/2411.19379)

- 34.4× higher token hit rates
- 617ms lower TTFT

## How This Applies to Gem Team

| Research Finding                                                                                                                                                                              | Gem Team Implementation Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cache read ≈ 0.1× input (90% discount) across providers                                                                                                                                       | Invest in a shared prompt-caching layer so multi-agent context prefixes are reused across turns                                                                                                                                                                                                                                                                                                                                                                                            |
| Cache write premium 1.25–2.5×; break-even at ~2–10 reuses                                                                                                                                     | Only cache context expected to be reused; avoid caching one-off prefixes                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Min cacheable prefix 1,024–4,096 tokens                                                                                                                                                       | Set minimum context size thresholds before attempting to cache                                                                                                                                                                                                                                                                                                                                                                                                                             |
| MAS benefits diminish as LLM capability improves; overhead up to 60× latency                                                                                                                  | Use risk-gated role allocation: activate specialist agents only when uncertainty justifies coordination cost (ProcPilot pattern)                                                                                                                                                                                                                                                                                                                                                           |
| Schema-constrained planning reduces accuracy up to 32 points (MAFBench)                                                                                                                       | Avoid over-constraining agent planning schemas; prefer flexible schemas                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Communication topology mismatch drops success from >90% to <30% (MAFBench)                                                                                                                    | Standardize agent communication topology; validate topology against task type                                                                                                                                                                                                                                                                                                                                                                                                              |
| TiCoder: +45.97% pass@1 with test-driven interactive generation                                                                                                                               | Implement test-first code generation in the Gem implementer agent                                                                                                                                                                                                                                                                                                                                                                                                                          |
| RouteLLM: >2× cost reduction without quality loss                                                                                                                                             | Implement model routing between smaller and larger models based on task complexity                                                                                                                                                                                                                                                                                                                                                                                                         |
| Hybrid LLM: up to 40% fewer calls to large model                                                                                                                                              | Route simple sub-tasks to smaller models; reserve large models for complex reasoning                                                                                                                                                                                                                                                                                                                                                                                                       |
| UCCI: 31% cost reduction (95% CI [27%, 35%])                                                                                                                                                  | Target similar cost-reduction range in production routing                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ReCAP: ~95% reduction in compaction/restoration latency                                                                                                                                       | Implement context compaction and restoration with measurable latency targets                                                                                                                                                                                                                                                                                                                                                                                                               |
| State Compression: JSON feasibility 0.96 vs narrative 0.48                                                                                                                                    | Use structured JSON hand-offs between agents rather than narrative summaries                                                                                                                                                                                                                                                                                                                                                                                                               |
| Don't Break the Cache: 41–80% cost reduction                                                                                                                                                  | Build a caching layer targeting this cost-reduction range                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| KVFlow: up to 2.19× speedup for concurrent multi-agent workflows                                                                                                                              | Support concurrent agent execution with shared KV cache                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Marconi: 34.4× higher token hit rates                                                                                                                                                         | Optimize cache key design for high token hit rates                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Harness presets: crutch for weaker models, cage for frontier models; best harness decides least (FreeHand, arXiv:2612.02442)                                                                  | Keep prescriptive gates as the default for safety across tiers; apply selective, evidence-backed relaxations only (bounded evidence peeks, conditional memory injection, minimal handoffs, compound shell with bounded timeouts); no unguarded freehand tier switch. FreeHand's results table (highest score + lowest cost in all 11 frontier-model settings, but weaker models lose to prescriptive harnesses) justifies a gated minimal-mode toggle rather than an unconditional switch. |
| False consensus & sycophancy degrade multi-agent debate/code review (arXiv:2608.18167, 2509.23055, 2604.02668); low agreeableness + openness in final responder boosts DAT (arXiv:2612.11008) | Reject Big Five persona roleplay in convergent engineering roles; add anti-false-consensus checks in `gem-reviewer` (`high`/`critic`), independent-first alternative framing in `decision` reviews, and de-biased reviewer/critic handoffs (facts/pointers/constraints only)                                                                                                                                                                                                               |

## Gaps and Uncertainties

The following limitations should be considered when applying this research:

- **DeepSeek pricing unverified**: Provider endpoints returned 403/401 blocks during research; no DeepSeek cache pricing figures are included.
- **No direct study comparing risk-based review vs uniform review**: The risk-gated role allocation design (inspired by ProcPilot) lacks a head-to-head study against uniform review.
- **No production case studies with dollar amounts**: All cited figures are from academic benchmarks or provider documentation; no Gem Team production deployment data with dollar amounts is available.
- **FreeHand results unverified**: headline figures (+5.1 points average, −49% cost, 11/11 settings) are site/README-reported and were not retrievable from arXiv v1; no Gem Team production comparison against a minimal harness exists.
- **Persona/sycophancy gaps**: arXiv:2612.11008 tests DAT word association, not engineering tasks; PDF body was not directly inspected, so secondary claims ("80% more creative", "over 100,000 trials") remain unverified. No Gem Team A/B data yet measures defect recall vs false-positive rate for the `gem-reviewer` anti-false-consensus rule.

## Reference List

1. OpenAI - Pricing. https://developers.openai.com/api/docs/pricing
2. OpenAI - Prompt Caching Guide. https://developers.openai.com/api/docs/guides/prompt-caching
3. Anthropic - Prompt Caching. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
4. Google Cloud - Model Garden Pricing. https://cloud.google.com/model-garden/pricing
5. Google AI Studio - Caching. https://aistudio.google.com/docs/caching
6. ProcPilot (IEEE IEMCON 2026). https://doi.org/10.1109/ieeeiemcon202670252.2026.11794666 - OpenAlex: https://openalex.org/W7238772809
7. MAFBench (arXiv:2602.03128). https://arxiv.org/abs/2602.03128
8. MAS vs SAS benefits diminish (arXiv:2505.18286). https://arxiv.org/abs/2505.18286
9. ChainSWE (EMNLP 2026). https://doi.org/10.18653/2026.emnlp-main.371
10. TiCoder (IEEE TSE 2024). https://arxiv.org/abs/2404.10100 - https://doi.org/10.1109/TSE.2024.3428972
11. RouteLLM (ICLR 2025). https://arxiv.org/abs/2406.18665
12. Hybrid LLM (ICLR 2024). https://proceedings.iclr.cc/paper_files/paper/2024/hash/b47d93c99fa22ac0b377578af0a1f63a-Abstract-Conference.html
13. UCCI (arXiv:2605.18796). https://arxiv.org/abs/2605.18796
14. ReCAP (arXiv:2609.40118). https://arxiv.org/abs/2609.40118
15. State Compression (arXiv:2607.18265). https://arxiv.org/abs/2607.18265
16. Token Optimization (arXiv:2608.17188). https://arxiv.org/abs/2608.17188
17. Don't Break the Cache (arXiv:2601.06007). https://arxiv.org/abs/2601.06007
18. KVFlow (arXiv:2507.07400). https://arxiv.org/abs/2507.07400
19. Marconi (arXiv:2411.19379). https://arxiv.org/abs/2411.19379
20. FreeHand: The Bitter Lesson Comes to Agent Harnesses (Microsoft Research). https://microsoft.github.io/FreeHand/, https://arxiv.org/abs/2612.02442, https://github.com/microsoft/FreeHand
21. Optimizing LLM Personas for the Two-Agent Divergent Association Task (arXiv:2612.11008). https://arxiv.org/abs/2612.11008
22. Adversarial Review: Structured Disagreement for Grounded Agentic Code Review (arXiv:2608.18167). https://arxiv.org/abs/2608.18167
23. Peacemaker or Troublemaker: How Sycophancy Shapes Multi-Agent Debate (arXiv:2509.23055). https://arxiv.org/abs/2509.23055
24. Too Polite to Disagree: Understanding Sycophancy Propagation in Multi-Agent Systems (arXiv:2604.02668). https://arxiv.org/abs/2604.02668
