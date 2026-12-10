# Stele — Executable Roadmap

This roadmap breaks Stele's evolution into self-contained, agent-ready tasks. To delegate work in a new session, reference a task ID (for example: *"Implement M1.1 from docs/ROADMAP.md"*).

See `docs/PLAN.md` for system architecture and `AGENTS.md` for repo invariants and verification commands.

---

## Status Legend
- `[x]` Done
- `[ ]` Planned / ready to pick up

---

## Milestone 0 — Core Scaffold & Vertical Slice (Completed)

- [x] **M0.1 — Monorepo & starter system**: pnpm workspace, `@stele/core`, `@stele/mcp`, `@stele/cli`, `@stele/web`, and shadcn-inspired starter system in `systems/starter/`.
- [x] **M0.2 — Deterministic core engine**: Zod schemas, 3-tier alias resolver, unrounded WCAG 2.1 contrast checks, multi-platform emitters (Web CSS/TS, iOS SwiftUI, Android Compose, Figma Variables), boundary-aware auditor, and GitHub PR/Issue proposal engine.
- [x] **M0.3 — MCP stdio server, CLI & Web browser**: 8 MCP tools, CLI commands (`validate`, `build`, `parity`, `audit`, `mcp`), and live React explorer with static fallback.

---

## Milestone 1 — Live Interactive Preview & Richer Design System Craft

Focus: Make the web browser feel like a real, living design system portal and expand canonical coverage.

### [x] M1.1 — Interactive Web Component Playground in `@stele/web`
- **Goal**: Render live interactive previews of starter components (`Button`, `Input`, `Card`, `Badge`, `Switch`, `Dialog`) inside `ComponentsView` styled directly by the active system's resolved tokens (reacting live to the Light/Dark theme toggle).
- **Scope**: `apps/web/src/components/ComponentsView.tsx`, new `apps/web/src/components/previews/*`
- **Acceptance criteria**:
  - Injects the active system's resolved CSS custom properties (`--ds-*`) onto the preview canvas for the selected theme (`light` / `dark` / any custom theme).
  - Supports toggling variants (`default`, `secondary`, `outline`, `ghost`, `destructive`), sizes, and states (`disabled`, `loading`, `error`) interactively.
  - Falls back gracefully for custom/unknown component IDs loaded from non-starter systems (never hardcodes errors when a user brings their own components).
  - Verified with `pnpm check` and visual check in dev server.

### [x] M1.2 — Expand Starter System & Multi-Platform Emitters (macOS + Windows/WinUI)
- **Goal**: Prove platform extensibility by adding emitter support for `macos` (SwiftUI/AppKit) and `windows` (WinUI `ResourceDictionary` XAML), plus optional typography/elevation/motion emission across all platforms.
- **Scope**: `packages/core/src/resolver.ts`, `packages/core/src/emitters.ts`, `packages/core/src/core.test.ts`
- **Acceptance criteria**:
  - `emitPlatformArtifacts` dispatches dynamically based on `system.config.platforms` instead of always emitting a fixed 4-platform list.
  - Adds a WinUI XAML emitter (`windows/SteleTokens.xaml`) and macOS SwiftUI support (`macos/SteleTokens.swift`).
  - Emits typography (`fontSize`, `fontWeight`, `fontFamily`) and motion (`duration`) tokens cleanly on Web, iOS, Android, and Windows.
  - Resolver ↔ emitter parity tests cover every supported platform.

### [x] M1.3 — Component & Pattern Authoring Proposals (`stele_propose_change`)
- **Goal**: Extend `ProposalOperationSchema` and `buildProposal` beyond tokens and platform bindings so agents can also propose new/updated component specs, UX patterns, and ADRs via GitHub PRs.
- **Scope**: `packages/core/src/schemas.ts`, `packages/core/src/proposals.ts`, `packages/mcp/src/server.ts`, `packages/core/src/core.test.ts`, `packages/mcp/src/server.test.ts`
- **Acceptance criteria**:
  - Adds `upsert_component`, `upsert_pattern`, and `upsert_decision` operations to `ProposalOperationSchema`.
  - Validates component token references, schema, and duplicate IDs in virtual snapshot before generating PR markdown.
  - Updates `ProposalsView` in `@stele/web` to preview component binding updates in addition to token edits.

---

## Milestone 2 — Bring Your Own Design System (Importers & Init)

Focus: Make it effortless for any team (DuckDuckGo or external OSS users) to load their real design system into Stele.

### [ ] M2.1 — `stele init` Scaffolding Command
- **Goal**: Add `stele init <dir>` to scaffold a fresh, valid Stele design system directory (minimal blank template or shadcn starter template) with interactive or flag-based configuration (`--name`, `--platforms`, `--themes`, `--template`).
- **Scope**: `packages/cli/src/index.ts`, new `packages/core/src/init.ts`, tests
- **Acceptance criteria**:
  - `stele init ./my-ds --platforms web,ios,android,figma` creates a valid `stele.config.json` + starter token/component files that pass `stele validate --system ./my-ds`.
  - Refuses to overwrite non-empty directories unless `--force` is passed.

### [ ] M2.2 — Token Importers (W3C DTCG, Figma Variables JSON, CSS/Tailwind)
- **Goal**: Add deterministic importers in `@stele/core` and CLI (`stele import --from <dtcg|figma|css> <file>`) so teams can bootstrap or sync real tokens into Stele without hand-authoring JSON.
- **Scope**: new `packages/core/src/importers/*`, `packages/cli/src/index.ts`, unit tests with realistic fixtures
- **Acceptance criteria**:
  - **W3C DTCG importer**: Converts nested `$value` / `$type` / `$description` token trees into flat dot-path Stele token files, preserving `{alias}` references.
  - **Figma Variables JSON importer**: Parses Figma Variables collections/modes (`Light`/`Dark`) into semantic/primitive Stele token files.
  - **CSS custom properties importer**: Extracts `:root` and `.dark` / `[data-theme="dark"]` variables from a CSS file (e.g., an existing shadcn `globals.css`) into semantic tokens.
  - Round-trip test: exporting with `emitFigmaVariables` and importing back produces equivalent tokens.

### [ ] M2.3 — Live System Switcher & Multi-System Config in `@stele/web`
- **Goal**: Allow running `@stele/web` against any local system directory (or switching between multiple systems in `systems/*`) and display the active `rootDir` clearly in the UI.
- **Scope**: `apps/web/vite-plugin-stele.ts`, `apps/web/src/App.tsx`
- **Acceptance criteria**:
  - `STELE_SYSTEM_DIR=/path/to/any/ds pnpm dev` loads and renders any compliant system cleanly.
  - File watcher triggers a live refresh in the browser when JSON files inside the active system directory change on disk.

---

## Milestone 3 — Live GitHub PR Workflow & Remote MCP

Focus: Productionize bidirectional push/pull for distributed cross-platform teams.

### [ ] M3.1 — GitHub App Auth, Visual PR Comments & PR Branch Preview
- **Goal**: Upgrade the GitHub integration from PAT-only to support GitHub App installation tokens, richer PR comments (rendered SVG/HTML color swatches + contrast tables + compiled diff summary), and live PR preview routes in `@stele/web` (`/proposals/pr/:number`).
- **Scope**: `packages/core/src/proposals.ts`, new `packages/core/src/github.ts`, `apps/web/vite-plugin-stele.ts`, `apps/web/src/components/ProposalsView.tsx`
- **Acceptance criteria**:
  - Supports both `GITHUB_TOKEN` and GitHub App credentials (`GITHUB_APP_ID`, `GITHUB_PRIVATE_KEY`, `GITHUB_INSTALLATION_ID`).
  - Lists open Stele PRs from GitHub in the Web UI with side-by-side before/after token swatch diffs and contrast deltas.
  - Clicking a PR loads its branch snapshot virtually so designers can visually inspect changes before approving on GitHub.

### [ ] M3.2 — Streamable HTTP MCP Server for Team Deployment
- **Goal**: Add an HTTP/Streamable MCP entrypoint alongside stdio in `@stele/mcp` so teams can host a shared internal Stele MCP server with bearer-token auth and per-author attribution on PR proposals.
- **Scope**: `packages/mcp/src/http.ts`, `packages/mcp/package.json`, integration tests
- **Acceptance criteria**:
  - Serves MCP over Streamable HTTP on configurable host/port with optional bearer auth.
  - Keeps stdio transport (`packages/mcp/src/index.ts`) unchanged for local Claude Code / Figma MCP setups.
  - Includes a `/health` endpoint reporting loaded system ID, version, and validation state.

### [ ] M3.3 — Audit Enhancements (AST/Platform-Aware Rules + Figma JSON Audit)
- **Goal**: Expand `stele_audit` beyond regex line checks to support:
  - Auditing raw spacing/radius magic numbers (e.g., `padding: 17px`, `.padding(13)` in SwiftUI, `13.dp` in Compose).
  - Auditing Figma node/selection JSON exported from Figma MCP (checking fill/stroke hexes, text sizes, spacing, and detached components against Stele tokens & Figma component keys).
- **Scope**: `packages/core/src/auditor.ts`, `packages/mcp/src/server.ts`, tests
- **Acceptance criteria**:
  - `stele_audit` supports `platform: "figma"` with structured JSON input, flagging detached colors/components and mapping them back to canonical Figma variable names and component keys.
  - Zero false positives on standard layout values (`0`, `1px` borders, `100%`).

---

## Milestone 4 — Drift Telemetry, Repo Scanning & Distribution

Focus: Keep Stele synchronized with production apps automatically so documentation never rots.

### [ ] M4.1 — App Repo Manifest Schema & Drift Scanner (`stele scan`)
- **Goal**: Define a lightweight `stele-manifest.json` contract that app repos (iOS, Android, macOS, Windows, Web) generate in CI, plus `stele scan` to detect component version drift, deprecated token usage, and off-system hardcoded values across repos.
- **Scope**: `packages/core/src/schemas.ts`, new `packages/core/src/scanner.ts`, `packages/cli/src/index.ts`, `apps/web/src/components/ParityView.tsx`
- **Acceptance criteria**:
  - `stele scan --platform ios ./path/to/app` produces a structured manifest of detected component symbols, token usages, and audit violations.
  - `stele sync-manifest` updates component platform bindings via a rolling PR preview (Lane 2 push workflow).

### [ ] M4.2 — Search & Semantic Indexing (SQLite FTS5)
- **Goal**: For large design systems (500+ tokens, 80+ components, dozens of patterns/ADRs), add an optional local SQLite FTS5 query index so MCP searches rank results accurately by intent without bloating LLM context windows.
- **Scope**: new `packages/core/src/search.ts`, `packages/mcp/src/server.ts`, tests
- **Acceptance criteria**:
  - Ranks exact path/symbol matches above description matches above ADR body matches.
  - Supports compact paginated MCP responses (`limit`, `fields`) for progressive disclosure.

### [ ] M4.3 — Automated Platform Package Publishing Templates
- **Goal**: Provide reusable GitHub Actions workflow templates in `templates/github-actions/` that validate PRs, post Stele visual diff comments, build platform artifacts on merge, and publish packages (npm, SwiftPM tag, Gradle/Maven, NuGet).
- **Scope**: `templates/github-actions/*`, `docs/PLAN.md`
- **Acceptance criteria**:
  - Copy-pasteable CI workflows using `stele validate`, `stele build`, and `stele parity` with zero proprietary dependencies.
