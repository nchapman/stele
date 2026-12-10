import {
  CheckCircle2,
  AlertTriangle,
  Terminal,
  Layers,
  Box,
  BookOpen,
  GitPullRequest,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <CardTitle className="text-2xl tracking-tight">
                {data.config.name}
              </CardTitle>
              <Badge variant="secondary">v{data.config.version}</Badge>
            </div>
            <CardDescription className="max-w-2xl">
              {data.config.description}
            </CardDescription>
          </div>
          <Badge variant={data.validation.valid ? "success" : "destructive"}>
            {data.validation.valid ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5" />
            )}
            {data.validation.valid
              ? `Validated · ${passedContrast}/${data.contrastChecks.length} WCAG pairs passing`
              : `${data.validation.errors.length} validation error(s)`}
          </Badge>
        </CardHeader>

        <CardContent>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <button
              type="button"
              onClick={() => onNavigate("tokens")}
              className="cursor-pointer rounded-lg border bg-muted/40 p-4 text-left transition hover:bg-muted/80"
            >
              <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <Layers className="h-3.5 w-3.5" /> Tokens
              </div>
              <div className="mt-1 text-2xl font-semibold">
                {data.tokens.length}
              </div>
              <div className="text-xs text-muted-foreground">
                {data.config.themes.join(" / ")} themes
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("components")}
              className="cursor-pointer rounded-lg border bg-muted/40 p-4 text-left transition hover:bg-muted/80"
            >
              <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <Box className="h-3.5 w-3.5" /> Components
              </div>
              <div className="mt-1 text-2xl font-semibold">
                {data.components.length}
              </div>
              <div className="text-xs text-muted-foreground">
                {stableBindings}/{totalBindings} bindings stable
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("guidelines")}
              className="cursor-pointer rounded-lg border bg-muted/40 p-4 text-left transition hover:bg-muted/80"
            >
              <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <BookOpen className="h-3.5 w-3.5" /> Guidelines
              </div>
              <div className="mt-1 text-2xl font-semibold">
                {data.patterns.length + data.decisions.length}
              </div>
              <div className="text-xs text-muted-foreground">
                {data.patterns.length} patterns · {data.decisions.length} ADRs
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("proposals")}
              className="cursor-pointer rounded-lg border bg-muted/40 p-4 text-left transition hover:bg-muted/80"
            >
              <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <GitPullRequest className="h-3.5 w-3.5" /> Push Mode
              </div>
              <div className="mt-1 text-2xl font-semibold">PRs</div>
              <div className="text-xs text-muted-foreground">
                {data.config.github
                  ? `${data.config.github.owner}/${data.config.github.repo}`
                  : "Local preview"}
              </div>
            </button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Target Platforms</CardTitle>
            <CardDescription className="text-xs">
              Data-driven platform targets defined in <code>stele.config.json</code>.
            </CardDescription>
          </CardHeader>
          <CardContent className="divide-y">
            {data.config.platforms.map((platform) => (
              <div
                key={platform.id}
                className="flex items-center justify-between py-3 text-sm first:pt-0 last:pb-0"
              >
                <div>
                  <div className="font-medium">{platform.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {platform.packageName} · unit: <code>{platform.unit}</code>
                  </div>
                </div>
                <Badge variant="secondary">{platform.kind}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Terminal className="h-4 w-4" />
              Connect Your AI Agent (MCP)
            </CardTitle>
            <CardDescription className="text-xs">
              Point Claude Code, Cursor, or Figma MCP workflows at Stele to query
              native tokens, audit code, and open GitHub PR proposals.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <pre className="overflow-x-auto rounded-lg bg-zinc-950 p-4 text-xs text-zinc-100">
              <code>{mcpSnippet}</code>
            </pre>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
