# Stele

An AI-native, cross-platform design system platform: a Git-backed **source of truth**, multi-platform **token compiler & validator**, **MCP server** for AI agents (Claude Code, Figma MCP, IDEs), and an interactive **Web Browser & Inspector**.

Stele separates the **engine** (`packages/*`, `apps/*`) from the **design system data** (`systems/starter/`), so you can point it at any design system repository via `STELE_SYSTEM_DIR`.

## Monorepo Structure

```text
packages/
  core/     @stele/core — schemas, loader, token resolver, WCAG contrast checks,
                          multi-platform emitters, auditor, GitHub PR proposal builder
  mcp/      @stele/mcp  — stdio MCP server for design & engineering agents
  cli/      @stele/cli  — CLI (validate, build, parity, audit, mcp)
apps/
  web/      @stele/web  — interactive Design System Browser & Proposal Preview UI
systems/
  starter/  shadcn-inspired example system covering Web, iOS, Android, and Figma
docs/
  PLAN.md   full architecture and phased build roadmap
```

## Quick Start

```bash
pnpm install
pnpm check          # build, typecheck, test, and validate the starter system
pnpm dev            # launch the Design System Browser (http://localhost:5173)
```

### CLI Commands

```bash
pnpm stele validate                       # validate schemas, aliases, contrast & refs
pnpm stele build                          # emit CSS/TS, SwiftUI, Jetpack Compose & Figma JSON
pnpm stele parity                         # print cross-platform component parity matrix
pnpm stele audit --platform ios <file>    # audit a source file against design tokens
```

### Connect an AI Agent (MCP)

Build once (`pnpm build`), then register the stdio MCP server in Claude Code or any MCP client:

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

Available MCP tools:
- **Pull:** `stele_overview`, `stele_resolve_tokens`, `stele_get_component`, `stele_get_parity`, `stele_search_guidelines`
- **Verify:** `stele_audit`
- **Push (GitHub PR / Issue workflow):** `stele_propose_change`, `stele_report_gap`

See [`docs/PLAN.md`](docs/PLAN.md) for the full architecture and roadmap.
