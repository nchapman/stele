import { useMemo, useState } from "react";
import { Check, Copy, Search, CheckCircle2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { EmittedArtifact, SystemApiPayload } from "../types.js";

interface TokensViewProps {
  data: SystemApiPayload;
  artifacts: EmittedArtifact[];
  theme: string;
  platform: string;
}

export function TokensView({ data, artifacts, theme, platform }: TokensViewProps) {
  const [tierFilter, setTierFilter] = useState<string>("semantic");
  const [search, setSearch] = useState("");
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [activeArtifactPath, setActiveArtifactPath] = useState<string>(
    artifacts[0]?.path ?? "web/tokens.css",
  );

  const filteredTokens = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.tokens.filter((token) => {
      if (tierFilter !== "all" && token.tier !== tierFilter) return false;
      if (!q) return true;
      return (
        token.path.toLowerCase().includes(q) ||
        token.description.toLowerCase().includes(q) ||
        (token.nativeSymbols[platform] ?? "").toLowerCase().includes(q)
      );
    });
  }, [data.tokens, tierFilter, search, platform]);

  const themeContrast = useMemo(
    () => data.contrastChecks.filter((c) => c.theme === theme),
    [data.contrastChecks, theme],
  );

  const activeArtifact =
    artifacts.find((a) => a.path === activeArtifactPath) ?? artifacts[0];

  const handleCopy = (text: string, id: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedPath(id);
    setTimeout(() => setCopiedPath(null), 1400);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
          <div>
            <CardTitle className="text-xl">Design Tokens</CardTitle>
            <CardDescription className="text-xs">
              Resolved values for <strong>{theme}</strong> theme and native
              symbols for <strong>{platform}</strong>.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter tokens..."
                className="h-8 w-48 pl-8 text-xs"
              />
            </div>
            <Tabs value={tierFilter} onValueChange={setTierFilter}>
              <TabsList>
                {(["all", "semantic", "component", "primitive"] as const).map(
                  (tier) => (
                    <TabsTrigger key={tier} value={tier} className="capitalize">
                      {tier}
                    </TabsTrigger>
                  ),
                )}
              </TabsList>
            </Tabs>
          </div>
        </CardHeader>

        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Token Path</TableHead>
                <TableHead>Resolved ({theme})</TableHead>
                <TableHead>Native ({platform})</TableHead>
                <TableHead>Alias Chain</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTokens.map((token) => {
                const resolved = token.resolvedByTheme[theme];
                const nativeSym = token.nativeSymbols[platform] ?? token.path;
                const chain = token.aliasChainByTheme[theme] ?? [token.path];
                const isColor =
                  token.type === "color" &&
                  typeof resolved === "string" &&
                  resolved.startsWith("#");

                return (
                  <TableRow key={token.path}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <code className="font-medium">{token.path}</code>
                        {token.deprecated && (
                          <Badge variant="warning" className="text-[10px]">
                            deprecated
                          </Badge>
                        )}
                      </div>
                      {token.description && (
                        <div className="mt-0.5 text-[11px] text-muted-foreground">
                          {token.description}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {isColor && (
                          <span
                            className="inline-block h-4 w-4 rounded border border-border shadow-xs"
                            style={{ backgroundColor: String(resolved) }}
                          />
                        )}
                        <code>{String(resolved)}</code>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => handleCopy(nativeSym, token.path)}
                        className="h-7 font-mono text-[11px]"
                        title="Copy native symbol"
                      >
                        {nativeSym}
                        {copiedPath === token.path ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3 text-muted-foreground" />
                        )}
                      </Button>
                    </TableCell>
                    <TableCell className="font-mono text-[11px] text-muted-foreground">
                      {chain.length > 1 ? chain.join(" → ") : "direct"}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">
              WCAG Contrast Guardrails ({theme})
            </CardTitle>
            <CardDescription className="text-xs">
              Automatically checked on every PR proposal before merge.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {themeContrast.map((check) => (
              <div
                key={`${check.theme}-${check.pair.name}`}
                className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="inline-flex h-7 w-10 items-center justify-center rounded border text-[11px] font-semibold"
                    style={{
                      backgroundColor: check.backgroundValue,
                      color: check.foregroundValue,
                    }}
                  >
                    Aa
                  </span>
                  <div>
                    <div className="font-medium">{check.pair.name}</div>
                    <div className="font-mono text-[10px] text-muted-foreground">
                      {check.pair.foreground} on {check.pair.background}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold">{check.ratio}:1</span>
                  {check.passes ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <XCircle className="h-4 w-4 text-destructive" />
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-sm">Compiled Platform Artifacts</CardTitle>
            <div className="flex flex-wrap gap-1">
              {artifacts.map((art) => (
                <Button
                  key={art.path}
                  type="button"
                  size="sm"
                  variant={activeArtifact?.path === art.path ? "default" : "secondary"}
                  onClick={() => setActiveArtifactPath(art.path)}
                  className="h-7 px-2 text-[11px]"
                >
                  {art.path}
                </Button>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            {activeArtifact && (
              <pre className="max-h-96 overflow-auto rounded-lg bg-zinc-950 p-4 text-[11px] leading-relaxed text-zinc-100">
                <code>{activeArtifact.content}</code>
              </pre>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
