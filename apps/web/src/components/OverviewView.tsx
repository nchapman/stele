import { CheckCircle2, AlertTriangle, Terminal, Layers, Box, BookOpen, GitPullRequest } from "lucide-react";
import type { SystemApiPayload } from "../types.js";

interface OverviewViewProps {
  data: SystemApiPayload;
  onNavigate: (tab: string) => void;
}

export function OverviewView({ data, onNavigate }: OverviewViewProps) {
  const passedContrast = data.contrastChecks.filter((c) => c.passes).length;
  const stableBindings = data.parity.reduce((acc, row) => {
    return (
      acc +
      Object.values(row.platforms).filter((p) => p.status === "stable").length
    );
  }, 0);
  const totalBindings = data.parity.length * data.config.platforms.length;

  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        stele: {
          command: "node",
          args: ["packages/mcp/dist/index.js"],
          env: { STELE_SYSTEM_DIR: "systems/starter" },
        },
      },
    },
    null,
    2,
  );

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-zinc-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">
                {data.config.name}
              </h1>
              <span className="rounded-full border border-zinc-200 bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-700">
                v{data.config.version}
              </span>
            </div>
            <p className="max-w-2xl text-sm text-zinc-600">
              {data.config.description}
            </p>
          </div>
          <div
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
              data.validation.valid
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                : "bg-red-50 text-red-700 ring-1 ring-red-200"
            }`}
          >
            {data.validation.valid ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5" />
            )}
            {data.validation.valid
              ? `Validated · ${passedContrast}/${data.contrastChecks.length} WCAG pairs passing`
              : `${data.validation.errors.length} validation error(s)`}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <button
            type="button"
            onClick={() => onNavigate("tokens")}
            className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-4 text-left transition hover:border-zinc-300 hover:bg-zinc-50"
          >
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
              <Layers className="h-3.5 w-3.5" /> Tokens
            </div>
            <div className="mt-1 text-2xl font-semibold text-zinc-950">
              {data.tokens.length}
            </div>
            <div className="text-xs text-zinc-500">
              {data.config.themes.join(" / ")} themes
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate("components")}
            className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-4 text-left transition hover:border-zinc-300 hover:bg-zinc-50"
          >
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
              <Box className="h-3.5 w-3.5" /> Components
            </div>
            <div className="mt-1 text-2xl font-semibold text-zinc-950">
              {data.components.length}
            </div>
            <div className="text-xs text-zinc-500">
              {stableBindings}/{totalBindings} bindings stable
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate("guidelines")}
            className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-4 text-left transition hover:border-zinc-300 hover:bg-zinc-50"
          >
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
              <BookOpen className="h-3.5 w-3.5" /> Guidelines
            </div>
            <div className="mt-1 text-2xl font-semibold text-zinc-950">
              {data.patterns.length + data.decisions.length}
            </div>
            <div className="text-xs text-zinc-500">
              {data.patterns.length} patterns · {data.decisions.length} ADRs
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate("proposals")}
            className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-4 text-left transition hover:border-zinc-300 hover:bg-zinc-50"
          >
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
              <GitPullRequest className="h-3.5 w-3.5" /> Push Mode
            </div>
            <div className="mt-1 text-2xl font-semibold text-zinc-950">PRs</div>
            <div className="text-xs text-zinc-500">
              {data.config.github
                ? `${data.config.github.owner}/${data.config.github.repo}`
                : "Local preview"}
            </div>
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-zinc-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-zinc-900">
            Target Platforms
          </h2>
          <p className="mt-1 text-xs text-zinc-500">
            Data-driven platform targets defined in <code>stele.config.json</code>.
          </p>
          <div className="mt-4 divide-y divide-zinc-100">
            {data.config.platforms.map((platform) => (
              <div
                key={platform.id}
                className="flex items-center justify-between py-3 text-sm"
              >
                <div>
                  <div className="font-medium text-zinc-900">{platform.name}</div>
                  <div className="text-xs text-zinc-500">
                    {platform.packageName} · unit: <code>{platform.unit}</code>
                  </div>
                </div>
                <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700">
                  {platform.kind}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-6">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-zinc-700" />
            <h2 className="text-sm font-semibold text-zinc-900">
              Connect Your AI Agent (MCP)
            </h2>
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            Point Claude Code, Cursor, or Figma MCP workflows at Stele to query
            native tokens, audit code, and open GitHub PR proposals.
          </p>
          <pre className="mt-4 overflow-x-auto rounded-lg bg-zinc-950 p-4 text-xs text-zinc-100">
            <code>{mcpSnippet}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
