# Stele

AI-native, cross-platform design system platform: Git-backed source of truth, multi-platform token compiler & validator, MCP server, CLI, and React web browser. pnpm TypeScript monorepo (`packages/core`, `packages/mcp`, `packages/cli`, `apps/web`) decoupled from design system data (`systems/starter/`).

- Architecture & principles: `docs/PLAN.md`
- Executable milestones & task specs: `docs/ROADMAP.md`

## Commands

- Install: `pnpm install`
- Full gate (build, typecheck, tests, starter validation): `pnpm check`
- Build all workspaces: `pnpm build`
- Typecheck all workspaces: `pnpm typecheck`
- Run all tests: `pnpm test`
- Single test file: `pnpm vitest run packages/core/src/core.test.ts`
- Web browser dev server: `pnpm dev`
- CLI commands (after `pnpm build`):
  - `pnpm stele validate [--system <dir>]`
  - `pnpm stele build [--system <dir>] [--out <dir>] [--platform <id>]`
  - `pnpm stele parity [--system <dir>]`
  - `pnpm stele audit --platform <id> <file> [--system <dir>]`
- Run MCP server over stdio: `pnpm mcp` (or `STELE_SYSTEM_DIR=<dir> node packages/mcp/dist/index.js`)

## Conventions & Invariants

- **Engine vs. data separation**: Never hardcode brand names, theme names (`light`/`dark`), or platform lists inside `@stele/core`, `@stele/mcp`, or `@stele/web`. Read them from `stele.config.json`.
- **Deterministic truth**: All token resolution, contrast checks, audits, and code emission live in `@stele/core` as deterministic functions. MCP tools and Vite middleware are thin adapters over `@stele/core`.
- **Resolver ↔ emitter parity**: Every non-deprecated semantic/component token symbol formatted by `formatNativeTokenSymbol` (`packages/core/src/resolver.ts`) must exist verbatim in its platform's emitted artifact (`packages/core/src/emitters.ts`).
- **Sanitized codegen**: Never interpolate raw token descriptions, values, theme names, or package names into emitted CSS/Swift/Kotlin without sanitization/validation.
- **Unrounded WCAG checks**: Compare unrounded WCAG 2.1 ratios against `minRatio` before flooring display values (`packages/core/src/contrast.ts`).
- **Static + live web builds**: `apps/web` serves live data from `/api/*` in dev/preview and falls back to build-time `/stele-snapshot.json` and `/stele-artifacts.json` on static hosts. Always check `res.ok` and JSON `content-type` before accepting `/api/*`.
- **Workspace builds before CLI/MCP**: `@stele/cli` and `@stele/mcp` execute from `dist/`. Run `pnpm build` (or `pnpm check`) before running `pnpm stele` or `pnpm mcp`.

## Boundaries

- Never commit `.env*`, GitHub tokens, or generated `systems/*/dist/` artifacts.
- Never silently mutate canonical design system files from MCP read/proposal tools; canonical writes go through validated proposals / GitHub PRs (`buildProposal` / `publishProposalToGitHub`).
- Validate external URLs to `http://` or `https://` before accepting in schemas or rendering links.
- Definition of done: `pnpm check` passes and new behavior has tests in the relevant workspace.
