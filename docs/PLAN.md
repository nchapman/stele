# Stele — Architecture & Build Plan

Stele is an AI-native, cross-platform design system platform: a deterministic, Git-backed **source of truth**, a multi-platform **token compiler & validator**, an **MCP server** for design and engineering agents (Figma, Claude Code, IDEs), and an interactive **Web Browser & Inspector**.

The platform is intentionally decoupled from any specific brand's data. Point Stele at any compliant design system directory (via `STELE_SYSTEM_DIR` or `--system`), starting with the bundled shadcn-inspired multi-platform starter system in `systems/starter/`.

---

## Core Architectural Principle

**Keep truth deterministic and structured; use AI as the interface, not the database.**

Agents hallucinate when design rules live only in prose docs. Stele stores tokens, component contracts, platform bindings, accessibility rules, UX patterns, and architectural decisions (ADRs) as strictly validated JSON files in Git. Every read, audit, code emission, and contrast check is deterministic; agents query compact, platform-scoped slices via MCP and propose changes back through GitHub PRs.

---

## System Layers

```text
Clients:   Figma + MCP   |   Claude Code / IDE   |   Web Browser   |   CI
                |                    |                    |             |
                +--------------------+--------------------+-------------+
                                     |
         Layer 3: Interfaces (@stele/mcp, @stele/cli, @stele/web)
                  - Read/query tools, code/design audit, PR proposal engine
                  - Interactive browser & parity/drift inspector
                                     |
         Layer 2: Core Engine (@stele/core)
                  - Zod schemas, alias resolver, WCAG 2.1 contrast checks
                  - Multi-platform emitters (Web CSS/TS, iOS SwiftUI,
                    Android Compose, Figma Variables)
                  - Audit engine & GitHub PR/Issue payload generator
                                     |
         Layer 1: Canonical Design System Repo (e.g. systems/starter/)
                  - stele.config.json
                  - tokens/     (primitives -> semantic -> component)
                  - components/ (abstract spec + per-platform bindings)
                  - patterns/   (UX rules, content guidelines, platform idioms)
                  - decisions/  (ADRs, deprecations, migration paths)
```

---

## Representative Platforms (v1) & Extensibility

Platforms are data-driven in `stele.config.json`—not hardcoded into the UI or schema:

- **Representative code platforms (v1):**
  - `web` — React + CSS custom properties / Tailwind
  - `ios` — SwiftUI (`Color` / `CGFloat` / native controls)
  - `android` — Kotlin + Jetpack Compose (`Color` / `Dp` / Material3-aligned)
- **Design tool surface (v1):**
  - `figma` — Figma Variables JSON + component keys / node links
- **Planned expansion (zero schema changes):**
  - `macos` (SwiftUI/AppKit), `windows` (WinUI/XAML), `extension` (WebExtension)

---

## Push Workflow (GitHub PR-Backed Governance)

Pushes are split into three lanes so teams get GitHub governance without PR fatigue or making designers fight Git:

1. **Canonical Changes (Tokens, Component Specs, Patterns, ADRs) → GitHub Pull Requests**
   - An agent calls `stele_propose_change`.
   - Stele validates the proposal (schema, alias integrity, WCAG contrast checks), computes affected platforms/components, generates exact canonical file patches + compiled platform diffs, and creates a GitHub branch + PR via a GitHub App / token (or returns a complete dry-run preview when running locally).
   - `CODEOWNERS` + CI checks + PR preview in the Stele Web App handle review and approval.
2. **Platform Reality Syncs (Bindings & Drift) → Rolling Sync PR / Manifests**
   - App repos emit a lightweight `stele-manifest.json` in CI describing implemented components & versions, keeping the parity matrix aligned with production code.
3. **Missing Capabilities / Workarounds (`stele_report_gap`) → GitHub Issues**
   - Captures when a team had to break out of the system, feeding structured signal into the design system backlog without cluttering PRs.

---

## Phased Roadmap

> For detailed, agent-ready work packages with task IDs, file scopes, and acceptance criteria, see **[`docs/ROADMAP.md`](./ROADMAP.md)**.

### Phase 1 — Foundation, Core Engine, CLI & MCP (Scaffolded Now)
- [x] Monorepo architecture (`@stele/core`, `@stele/mcp`, `@stele/cli`, `@stele/web`)
- [x] Reusable starter design system (`systems/starter/`, shadcn-inspired, Web + iOS + Android + Figma)
- [x] Strict Zod schemas, 3-tier token alias resolver, WCAG 2.1 contrast validator, referential integrity checks
- [x] Multi-platform token emitters: Web CSS/TS, iOS SwiftUI, Android Compose, Figma Variables JSON
- [x] Deterministic auditor for code snippets (hardcoded hex colors, deprecated tokens, native replacement suggestions)
- [x] MCP server (`@stele/mcp`) over stdio with pull, audit, proposal (PR), and gap (Issue) tools
- [x] CLI (`@stele/cli`) for `validate`, `build`, `parity`, `audit`, `mcp`

### Phase 2 — Web Browser & Inspector (Scaffolded Now)
- [x] Live Vite + React + Tailwind browser backed directly by `@stele/core`
- [x] Overview dashboard (system health, platform coverage, MCP setup)
- [x] Interactive Token Explorer (Light/Dark toggle, platform native symbol switcher, alias chain trace, contrast matrix, compiled output viewer)
- [x] Component Catalog & Detail view (anatomy, variants, states, a11y contract, do/don't, cross-platform code snippets, intentional platform divergences)
- [x] Cross-Platform Parity Matrix (Web, iOS, Android, Figma)
- [x] Guidelines & Decisions (Patterns + ADRs filterable by platform)
- [x] Proposal & Push Preview sandbox (test proposing a token change and inspect the generated GitHub PR body, contrast report, and compiled platform diffs live)

### Phase 3 — Live GitHub & Figma Integration (Next)
- [ ] GitHub App authentication & live PR creation + visual diff PR comments
- [ ] PR branch preview mode in `@stele/web` (`/proposals/pr/:number`)
- [ ] Bidirectional Figma Variables / Components sync plugin or REST sync
- [ ] Remote Streamable HTTP MCP transport with auth for shared team deployment

### Phase 4 — Bring Your Own System & Ecosystem Automation
- [ ] `stele init` wizard & importers (Figma Variables JSON, W3C DTCG files, Tailwind/CSS variables, Swift/Compose token scrapers)
- [ ] Repo manifest scanner (`stele scan`) to detect real component/token drift across app repositories
- [ ] Automated release pipeline publishing SwiftPM, Gradle/Maven, npm, and NuGet token packages
- [ ] Semantic search index (SQLite FTS5 + optional local/hosted embeddings) for large multi-brand systems
