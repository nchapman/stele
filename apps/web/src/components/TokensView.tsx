import { useMemo, useState } from "react";
import { Check, Copy, Search, CheckCircle2, XCircle } from "lucide-react";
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
      <div className="rounded-xl border border-zinc-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-zinc-950">Design Tokens</h1>
            <p className="text-xs text-zinc-500">
              Showing resolved values for <strong>{theme}</strong> theme and native
              symbols for <strong>{platform}</strong>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-zinc-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter tokens..."
                className="rounded-lg border border-zinc-200 bg-white py-1.5 pr-3 pl-8 text-xs text-zinc-900 outline-none focus:border-zinc-400"
              />
            </div>
            {(["all", "semantic", "component", "primitive"] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setTierFilter(tier)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium capitalize transition ${
                  tierFilter === tier
                    ? "bg-zinc-900 text-white"
                    : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
                }`}
              >
                {tier}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200 text-zinc-500">
                <th className="py-2 pr-4 font-medium">Token Path</th>
                <th className="py-2 pr-4 font-medium">Resolved ({theme})</th>
                <th className="py-2 pr-4 font-medium">Native ({platform})</th>
                <th className="py-2 pr-4 font-medium">Alias Chain</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {filteredTokens.map((token) => {
                const resolved = token.resolvedByTheme[theme];
                const nativeSym = token.nativeSymbols[platform] ?? token.path;
                const chain = token.aliasChainByTheme[theme] ?? [token.path];
                const isColor =
                  token.type === "color" &&
                  typeof resolved === "string" &&
                  resolved.startsWith("#");

                return (
                  <tr key={token.path} className="hover:bg-zinc-50/70">
                    <td className="py-2.5 pr-4">
                      <div className="flex items-center gap-2">
                        <code className="font-medium text-zinc-900">
                          {token.path}
                        </code>
                        {token.deprecated && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                            deprecated
                          </span>
                        )}
                      </div>
                      {token.description && (
                        <div className="mt-0.5 text-[11px] text-zinc-500">
                          {token.description}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 pr-4">
                      <div className="flex items-center gap-2">
                        {isColor && (
                          <span
                            className="inline-block h-4 w-4 rounded border border-zinc-300 shadow-xs"
                            style={{ backgroundColor: String(resolved) }}
                          />
                        )}
                        <code className="text-zinc-800">{String(resolved)}</code>
                      </div>
                    </td>
                    <td className="py-2.5 pr-4">
                      <button
                        type="button"
                        onClick={() => handleCopy(nativeSym, token.path)}
                        className="inline-flex items-center gap-1.5 rounded bg-zinc-100 px-2 py-1 font-mono text-[11px] text-zinc-800 hover:bg-zinc-200"
                        title="Copy native symbol"
                      >
                        {nativeSym}
                        {copiedPath === token.path ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3 text-zinc-400" />
                        )}
                      </button>
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-[11px] text-zinc-500">
                      {chain.length > 1 ? chain.join(" → ") : "direct"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-zinc-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-zinc-900">
            WCAG Contrast Guardrails ({theme})
          </h2>
          <p className="mt-1 text-xs text-zinc-500">
            Automatically checked on every PR proposal before merge.
          </p>
          <div className="mt-4 space-y-2">
            {themeContrast.map((check) => (
              <div
                key={`${check.theme}-${check.pair.name}`}
                className="flex items-center justify-between rounded-lg border border-zinc-200 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="inline-flex h-7 w-10 items-center justify-center rounded border border-zinc-300 text-[11px] font-semibold"
                    style={{
                      backgroundColor: check.backgroundValue,
                      color: check.foregroundValue,
                    }}
                  >
                    Aa
                  </span>
                  <div>
                    <div className="font-medium text-zinc-900">
                      {check.pair.name}
                    </div>
                    <div className="font-mono text-[10px] text-zinc-500">
                      {check.pair.foreground} on {check.pair.background}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold text-zinc-900">
                    {check.ratio}:1
                  </span>
                  {check.passes ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-600" />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-zinc-900">
              Compiled Platform Artifacts
            </h2>
            <div className="flex flex-wrap gap-1">
              {artifacts.map((art) => (
                <button
                  key={art.path}
                  type="button"
                  onClick={() => setActiveArtifactPath(art.path)}
                  className={`rounded px-2 py-1 text-[11px] font-medium transition ${
                    activeArtifact?.path === art.path
                      ? "bg-zinc-900 text-white"
                      : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
                  }`}
                >
                  {art.path}
                </button>
              ))}
            </div>
          </div>
          {activeArtifact && (
            <pre className="mt-4 max-h-96 overflow-auto rounded-lg bg-zinc-950 p-4 text-[11px] leading-relaxed text-zinc-100">
              <code>{activeArtifact.content}</code>
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
