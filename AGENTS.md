# AGENTS.md

## Project Overview

Gem Team turns AI coding into an engineering process. It provides focused agent definitions and reusable skills that enforce good software engineering: optimizing cost, time, and quality.

These are just agent definitions and system instructions - nothing complex, nothing hidden, no magic.

### Key Features

- **Quality by Default**: TDD, code reviews, and security audits happen automatically
- **Smart & Efficient**: Fewer tokens, lower costs, no context bloat. Subagents return incidental `findings` (facts, symbols, commands, dead ends) which the orchestrator harvests into a shared context chain and injects into dependent tasks' `handoff.relevant_context`, so later tasks reuse what earlier ones already discovered instead of re-reading from scratch.
- **Orchestrator does not review subagent workings**: it harvests and forwards context only; verification stays with `gem-reviewer`'s gate.
- **Works With Your Tools**: Copilot, Claude, Cursor, Codex, Gemini, Windsurf
- **Learns & Improves**: Remembers what works and packages reusable skills

## Setup Commands

```bash
# Install APM (Agent Package Manager)
curl -sSL https://aka.ms/apm-unix | sh

# Install gem-team into current project
apm install mubaidr/gem-team --target copilot,claude,cursor,opencode,codex,gemini,windsurf

# Documentation site development
cd docs/src
npm install
npm run dev
```

## Build and Test Commands

### Documentation Site

```bash
cd docs/src

# Development server
npm run dev

# Build for production
npm run build

# Generate static site
npm run generate

# Preview production build
npm run preview

# Linting
npm run lint

# Type checking
npm run typecheck

# Format code
npm run format
```

### Agent Changes

```bash
# Edit agent definitions in
.apm/agents/<agent-name>.agent.md

# Edit packaged skills in
.apm/skills/<skill-name>/SKILL.md
```

### APM Package

```bash
# Validate marketplace resolution, generated metadata, versions, and audit
apm run check

# Build a release ZIP under build/
apm run pack
```

### Agent file structure

```text
---                    # Frontmatter: name, description, args
# Role / # Expertise   # Identity & core competencies
# Knowledge Sources    # Prioritized references
# Workflow             # Init -> Analyze -> Self-Critique -> Handle Failure -> Output
# Output Format        # Return JSON schema
# Tool Policy          # Discovery, batching, output limits, handoff-first exploration
# Execution Protocol   # Task-specific MUSTs, boundaries, verification, learnings
# Output Constraints   # ASCII-only, minimal payload, no filler prose
```

Minimal output is informational only: agents return only the required minimal output; this adds no work and omits no required completion reporting.

### Agent Documentation

Agent documentation lives in `docs/src/content/3.agents/`:

```bash
# Edit agent docs
docs/src/content/3.agents/1.index.md    # Main agent catalog
```

#### Documentation guidelines

- Update `1.index.md` when adding/modifying agents
- Include agent name, role, and key capabilities
- Add model routing recommendations
- Reference workflow phases and integration points
- Document removed agents and merged responsibilities when agent boundaries change
- Document every packaged skill, its activation scope, and its source path under `.apm/skills/`

### Skill Documentation

Skills are standard `SKILL.md` playbooks stored under `.apm/skills/<skill-name>/`.
Keep each skill focused and progressively disclosed:

- Frontmatter `name` must match the directory name
- `description` must state the capability and activation context
- Include workflow, validation checks, and relevant edge cases
- Keep reusable guidance in the skill; keep task execution in agents
- Use `references/`, `scripts/`, or `assets/` only when needed
- Do not include secrets, private task data, or one-off workarounds
- Rebuild or repack with APM after source changes to validate generated targets

### Research & Evidence Documentation

Gem Team maintains a public research & evidence base that documents the verifiable sources behind design decisions:

- **Location**: `docs/src/content/5.resources/research.md`
- **Navigation entry**: Added to `.navigation.yml` under Resources with label "Research & Benchmarks" and link `/resources/research`
- **Contents**: Prompt caching pricing (OpenAI, Anthropic, Google Gemini), multi-agent vs single-agent benchmarks (ProcPilot, MAFBench, ChainSWE), TDD effectiveness (TiCoder), model routing (RouteLLM, Hybrid LLM, UCCI), context reduction (ReCAP, State Compression), prefix caching research (Don't Break the Cache, KVFlow, Marconi), agent harness design (FreeHand: presets as crutch for weaker models and cage for frontier models; best harness decides least), plus an explicit mapping of each finding to Gem Team implementation decisions

**Guidelines for adding research**:

- Every claim must cite a verifiable source (paper, arXiv preprint, or provider documentation) with a URL
- Do not fabricate statistics; attribute all numbers to their source
- Include limitations and gaps where evidence is absent or unverified (e.g., DeepSeek pricing unverified, no risk-based vs uniform review study)
- Use professional, evidence-based tone - no marketing fluff
- Update the navigation file (`.navigation.yml`) when adding new research pages
- Cross-reference from README.md when adding high-impact proof points for promotion/reassurance

## Code Style Guidelines

- **TypeScript**: Strict mode enabled
- **Formatting**: Prettier with default settings
- **Linting**: ESLint with @nuxt/eslint config
- **Vue**: Follow Nuxt UI conventions

### Commit Messages (Conventional Commits)

```text
<type>(<scope>): <description>

[optional body]
```

| Type                             | Release Impact |
| -------------------------------- | -------------- |
| `feat`                           | Minor release  |
| `fix` / `perf`                   | Patch release  |
| `BREAKING CHANGE`                | Major release  |
| `docs`/`refactor`/`test`/`chore` | No release     |

**Rules:**

- Use imperative mood
- Lowercase
- ≤72 characters
- Specific scope (e.g., `gem-implementer`)

## Testing Instructions

### Documentation Site Testing

1. Run `npm run lint` to check code style
2. Run `npm run typecheck` to verify TypeScript
3. Run `npm run build` to ensure production build works
4. Test responsive design on different screen sizes
5. Verify accessibility with screen readers

## Security Considerations

- **API Keys**: Never commit API keys or secrets
- **Dependencies**: Regularly update dependencies for security patches
- **Input Validation**: Validate all user inputs in agent interactions
- **Rate Limiting**: Implement rate limiting for API calls
- **Secrets Management**: Use environment variables for sensitive data

## Dev Environment Tips

- **Node.js**: Use Node.js 26+ for development
- **Package Manager**: Use npm for documentation site
- **IDE**: VS Code recommended with Vue extensions
- **Git**: Use conventional commits for automated releases
- **APM**: Use `apm install` for agent package management

## PR Instructions

### Title Format

```text
[<project_name>] <Title>
```

Example: `[gem-team] Add new debugger agent`

### Checklist

1. Complete the applicable checks in **Testing Instructions**
2. Add tests for new functionality
3. Update documentation if needed
4. Use conventional commit messages

### Review Process

1. Automated CI checks must pass
2. Code review required for all changes
3. Test coverage must be maintained
4. Documentation must be updated for new features

## Release Automation

- **Release Please** on `main` branch
- PR titles become squash-merge commits
- Version auto-bumps in `apm.yml` and `version.txt`
- Conventional commits trigger automated releases
- `microsoft/apm-action` validates tags and attaches ZIP/checksum assets
- `Publish Release Assets` can retry packaging and upload for an existing tag
- `.claude-plugin/marketplace.json` is committed; `build/` is generated

## Troubleshooting

### Common Issues

1. **Build fails**: Check Node.js version (26+ required)
2. **Lint errors**: Run `npm run format` then `npm run lint`
3. **Type errors**: Run `npm run typecheck` to identify issues
4. **Dev server issues**: Clear `.nuxt` cache and restart

### Getting Help

- Check GitHub Issues for known problems
- Review documentation at <https://mubaidr.github.io/gem-team/>
- Follow contribution guidelines in CONTRIBUTING.md
