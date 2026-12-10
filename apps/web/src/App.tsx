import { useEffect, useState } from "react";
import {
  BookOpen,
  Box,
  GitPullRequest,
  Grid2x2,
  Layers,
  LayoutDashboard,
  Moon,
  Sun,
} from "lucide-react";
import { ComponentsView } from "./components/ComponentsView.js";
import { GuidelinesView } from "./components/GuidelinesView.js";
import { OverviewView } from "./components/OverviewView.js";
import { ParityView } from "./components/ParityView.js";
import { ProposalsView } from "./components/ProposalsView.js";
import { TokensView } from "./components/TokensView.js";
import type { EmittedArtifact, SystemApiPayload } from "./types.js";

const NAV_ITEMS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "tokens", label: "Tokens", icon: Layers },
  { id: "components", label: "Components", icon: Box },
  { id: "parity", label: "Parity Matrix", icon: Grid2x2 },
  { id: "guidelines", label: "Guidelines", icon: BookOpen },
  { id: "proposals", label: "Proposals & Audit", icon: GitPullRequest },
] as const;

export function App() {
  const [data, setData] = useState<SystemApiPayload | null>(null);
  const [artifacts, setArtifacts] = useState<EmittedArtifact[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>("overview");
  const [theme, setTheme] = useState<string>("light");
  const [platform, setPlatform] = useState<string>("web");

  useEffect(() => {
    async function fetchJsonWithFallback<T>(
      primaryUrl: string,
      fallbackUrl: string,
    ): Promise<T> {
      for (const url of [primaryUrl, fallbackUrl]) {
        try {
          const res = await fetch(url);
          const contentType = res.headers.get("content-type") ?? "";
          if (res.ok && contentType.includes("application/json")) {
            return (await res.json()) as T;
          }
        } catch {
          // Try fallback URL
        }
      }
      throw new Error(`Failed to load JSON from ${primaryUrl} or ${fallbackUrl}`);
    }

    async function load() {
      try {
        const sysData = await fetchJsonWithFallback<SystemApiPayload>(
          "/api/system",
          "/stele-snapshot.json",
        );
        setData(sysData);
        setTheme(sysData.config.defaultTheme);
        setPlatform(sysData.config.platforms[0]?.id ?? "web");

        try {
          const artData = await fetchJsonWithFallback<{
            artifacts: EmittedArtifact[];
          }>("/api/artifacts", "/stele-artifacts.json");
          setArtifacts(artData.artifacts);
        } catch {
          // Artifacts are optional if unavailable
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    }
    void load();
  }, []);

  if (error) {
    return (
      <div className="mx-auto max-w-xl p-10 text-sm text-red-700">
        <h1 className="font-semibold">Failed to load Stele design system</h1>
        <p className="mt-2 font-mono text-xs">{error}</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-zinc-500">
        Loading design system...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950">
      <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-950 text-xs font-bold tracking-tight text-white">
              St
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight text-zinc-950">
                Stele
              </div>
              <div className="text-[11px] text-zinc-500">
                {data.config.name} · v{data.config.version}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 text-xs">
              {data.config.platforms.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPlatform(p.id)}
                  className={`rounded-md px-2.5 py-1 font-medium uppercase transition ${
                    platform === p.id
                      ? "bg-white text-zinc-950 shadow-xs"
                      : "text-zinc-500 hover:text-zinc-900"
                  }`}
                >
                  {p.id}
                </button>
              ))}
            </div>

            <div className="flex items-center rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 text-xs">
              {data.config.themes.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTheme(t)}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium capitalize transition ${
                    theme === t
                      ? "bg-white text-zinc-950 shadow-xs"
                      : "text-zinc-500 hover:text-zinc-900"
                  }`}
                >
                  {t === "dark" ? (
                    <Moon className="h-3 w-3" />
                  ) : (
                    <Sun className="h-3 w-3" />
                  )}
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>

        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-6">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium whitespace-nowrap transition ${
                activeTab === id
                  ? "border-zinc-950 text-zinc-950"
                  : "border-transparent text-zinc-500 hover:text-zinc-900"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-6">
        {activeTab === "overview" && (
          <OverviewView data={data} onNavigate={setActiveTab} />
        )}
        {activeTab === "tokens" && (
          <TokensView
            data={data}
            artifacts={artifacts}
            theme={theme}
            platform={platform}
          />
        )}
        {activeTab === "components" && (
          <ComponentsView data={data} platform={platform} theme={theme} />
        )}
        {activeTab === "parity" && <ParityView data={data} />}
        {activeTab === "guidelines" && (
          <GuidelinesView data={data} platform={platform} />
        )}
        {activeTab === "proposals" && (
          <ProposalsView data={data} platform={platform} />
        )}
      </main>
    </div>
  );
}
