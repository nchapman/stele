# Stele

**An AI-native, cross-platform design system platform** — Git-backed source of truth, deterministic multi-platform token compiler & WCAG validator, stdio MCP server for coding/design agents, CLI, and interactive web browser.

**[Live Demo (GitHub Pages) →](https://nchapman.github.io/stele/)**

Stele keeps the **engine** (`packages/*`, `apps/*`) completely separate from your **design system data** (`systems/*`). Point it at any design system directory with `STELE_SYSTEM_DIR`—zero hardcoded brands, themes, or platforms.

---

## Why Stele?

Multi-platform teams ship the same product across Web, iOS, macOS, Android, Windows, and Figma, yet design tokens, component contracts, and platform exceptions drift across wikis, Figma files, and repos.

Stele turns your design system into a **validated, machine-readable Git repository** that:
- **Compiles** one semantic token graph into Web (CSS + TS), iOS (SwiftUI/UIKit), macOS (SwiftUI/AppKit), Android (Jetpack Compose), Windows (WinUI 3 XAML), and Figma Variables JSON.
- **Validates** schemas, alias cycles, theme coverage, platform references, and WCAG 2.1 contrast ratios on every change.
- **Serves AI agents** over MCP (`@stele/mcp`) so Claude Code, Cursor, or Figma workflows pull exact native symbols, audit code for hardcoded values, and open validated GitHub PRs or gap Issues.
- **Renders a live browser** (`@stele/web`) with a token-driven interactive component playground, cross-platform parity matrix, compiled artifact inspector, and multi-system switcher.

### Scope & Honest Boundaries
- **Does:** deterministic token resolution, WCAG contrast checks, multi-platform codegen, cross-platform parity & divergence docs, code auditing, GitHub PR/Issue proposal generation, and live HTML/CSS token-driven previews.
- **Does not (yet):** execute native UIKit/AppKit/Compose/WinUI controls inside the browser or automatically publish SwiftPM/Maven/NuGet packages (see [`docs/ROADMAP.md`](docs/ROADMAP.md) for Milestone 3–4).

---

## Quick Start

Requires **Node.js ≥ 22** and **pnpm**.

```bash
pnpm install
pnpm check          # build, typecheck, run tests, and validate systems/starter
pnpm dev            # launch the Design System Browser (http://localhost:5173)
```

Two sample systems are included out of the box—switch between them live in the top-left header of the web browser:
- **`systems/starter/`** — Shadcn-inspired system (99 tokens, 10 components, Light/Dark, 6 platforms: Web, iOS, macOS, Android, Windows, Figma)
- **`systems/ember/`** — Ember Editorial system (24 tokens, 5 components, Light/Dark/High-Contrast, 4 platforms)

---

## CLI Usage

Build once (`pnpm build`), then run any command via `pnpm stele`:

```bash
# Scaffold a brand-new design system
pnpm stele init ./my-ds --name "My Design System" --platforms web,ios,macos,android,windows,figma

# Import existing tokens from W3C DTCG, Figma Variables JSON, or CSS custom properties
pnpm stele import ./tokens.css --from css --tier semantic --system ./my-ds --dry-run
pnpm stele import ./figma-vars.json --from figma --tier semantic --system ./my-ds

# Validate schemas, aliases, theme keys, platform refs, and WCAG contrast
pnpm stele validate
pnpm stele validate --system ./my-ds

# Compile native platform token artifacts (CSS/TS, SwiftUI, Compose, WinUI XAML, Figma JSON)
pnpm stele build --out ./dist-tokens

# Print cross-platform component parity matrix
pnpm stele parity

# Audit a source file against design tokens
pnpm stele audit --platform ios path/to/View.swift

# Export JSON Schemas (Draft 2020-12) for VS Code / Cursor autocomplete
pnpm stele schemas --out ./schemas
```

Point the web browser at your own system:

```bash
STELE_SYSTEM_DIR=/absolute/path/to/my-ds pnpm dev
```

---

## Connect an AI Agent (MCP)

Build once (`pnpm build`), then register `@stele/mcp` in Claude Code, Cursor, or any stdio MCP client:

```json
{
  "mcpServers": {
    "stele": {
      "command": "node",
      "args": ["/absolute/path/to/stele/packages/mcp/dist/index.js"],
      "env": {
        "STELE_SYSTEM_DIR": "/absolute/path/to/stele/systems/starter"
      }
    }
  }
}
```

### Available MCP Tools
- **Pull:** `stele_overview`, `stele_resolve_tokens`, `stele_get_component`, `stele_get_parity`, `stele_search_guidelines`
- **Verify:** `stele_audit`
- **Push (GitHub PR / Issue workflow):** `stele_propose_change`, `stele_report_gap` *(set `GITHUB_TOKEN` to publish PRs/Issues directly; otherwise returns a full dry-run preview)*

---

## Monorepo Structure

```text
packages/
  core/       @stele/core — Zod schemas, loader, resolver, WCAG contrast checks,
                            multi-platform emitters, importers, auditor, PR/Issue builders
  mcp/        @stele/mcp  — stdio MCP server exposing 8 tools for AI agents
  cli/        @stele/cli  — CLI (init, import, validate, build, parity, audit, schemas, mcp)
apps/
  web/        @stele/web  — React + shadcn/ui Design System Browser & Proposal Sandbox
systems/
  starter/    Shadcn Multi-Platform Starter (Web, iOS, macOS, Android, Windows, Figma)
  ember/      Ember Editorial System (Light, Dark, High-Contrast)
docs/
  PLAN.md     Full architecture & design rationale
  ROADMAP.md  Executable milestones (M0–M4)
```

---

## Documentation

- [`docs/PLAN.md`](docs/PLAN.md) — Architecture, data model, and AI-agent pull/push loop
- [`docs/ROADMAP.md`](docs/ROADMAP.md) — Milestone tracker and upcoming work
