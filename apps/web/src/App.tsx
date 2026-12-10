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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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

interface AvailableSystem {
  id: string;
  name: string;
  version: string;
}

export function App() {
  const [availableSystems, setAvailableSystems] = useState<AvailableSystem[]>([]);
  const [selectedSystemId, setSelectedSystemId] = useState<string>("");
  const [data, setData] = useState<SystemApiPayload | null>(null);
  const [artifacts, setArtifacts] = useState<EmittedArtifact[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>("overview");
  const [theme, setTheme] = useState<string>("light");
  const [platform, setPlatform] = useState<string>("web");

  useEffect(() => {
    document.documentElement.classList.toggle(
      "dark",
      theme === "dark" || theme === "high-contrast",
    );
  }, [theme]);

  useEffect(() => {
    async function loadSystemsList() {
      try {
        const res = await fetch("/api/systems");
        const contentType = res.headers.get("content-type") ?? "";
        if (res.ok && contentType.includes("application/json")) {
          const payload = (await res.json()) as {
            defaultId: string | null;
            systems: AvailableSystem[];
          };
          setAvailableSystems(payload.systems);
          if (payload.defaultId) {
            setSelectedSystemId(payload.defaultId);
          }
        }
      } catch {
        // Static build fallback — single system
      }
    }
    void loadSystemsList();
  }, []);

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
      const qs = selectedSystemId
        ? `?system=${encodeURIComponent(selectedSystemId)}`
        : "";
      try {
        const base = import.meta.env.BASE_URL;
        const sysData = await fetchJsonWithFallback<SystemApiPayload>(
          `/api/system${qs}`,
          `${base}stele-snapshot.json`,
        );
        setData(sysData);
        setTheme(sysData.config.defaultTheme);
        setPlatform(sysData.config.platforms[0]?.id ?? "web");

        try {
          const artData = await fetchJsonWithFallback<{
            artifacts: EmittedArtifact[];
          }>(`/api/artifacts${qs}`, `${base}stele-artifacts.json`);
          setArtifacts(artData.artifacts);
        } catch {
          // Artifacts are optional if unavailable
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    }
    void load();
  }, [selectedSystemId]);

  if (error) {
    return (
      <div className="mx-auto max-w-xl p-10 text-sm text-destructive">
        <h1 className="font-semibold">Failed to load Stele design system</h1>
        <p className="mt-2 font-mono text-xs">{error}</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Loading design system...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-10 border-b bg-card/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-xs font-bold tracking-tight text-primary-foreground">
              St
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight">Stele</div>
              <div className="text-[11px] text-muted-foreground">
                {data.config.name} · v{data.config.version}
              </div>
            </div>
            {availableSystems.length > 1 && (
              <select
                aria-label="Design System"
                value={selectedSystemId || data.config.id}
                onChange={(e) => setSelectedSystemId(e.target.value)}
                className="ml-2 h-8 rounded-md border border-input bg-background px-2.5 text-xs font-medium"
              >
                {availableSystems.map((sys) => (
                  <option key={sys.id} value={sys.id}>
                    {sys.name} (v{sys.version})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Tabs value={platform} onValueChange={setPlatform}>
              <TabsList>
                {data.config.platforms.map((p) => (
                  <TabsTrigger key={p.id} value={p.id} className="uppercase">
                    {p.id}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            <Tabs value={theme} onValueChange={setTheme}>
              <TabsList>
                {data.config.themes.map((t) => (
                  <TabsTrigger key={t} value={t} className="capitalize">
                    {t === "dark" ? (
                      <Moon className="h-3 w-3" />
                    ) : (
                      <Sun className="h-3 w-3" />
                    )}
                    {t}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
        </div>

        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-6">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex cursor-pointer items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium whitespace-nowrap transition ${
                activeTab === id
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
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
