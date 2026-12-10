import { useState } from "react";
import {
  GitPullRequest,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { AuditResult, ProposalPreview, SystemApiPayload } from "../types.js";

interface ProposalsViewProps {
  data: SystemApiPayload;
  platform: string;
}

const DEFAULT_AUDIT_SAMPLE = `// Try auditing hardcoded colors or deprecated tokens:
const styles = {
  background: "#DC2626",
  color: "var(--ds-color-legacy-gray)",
  borderColor: "palette.zinc.200",
};`;

export function ProposalsView({ data, platform }: ProposalsViewProps) {
  const semanticColors = data.tokens.filter(
    (t) => t.tier === "semantic" && t.type === "color" && !t.deprecated,
  );

  const [proposalMode, setProposalMode] = useState<string>("token");
  const [tokenPath, setTokenPath] = useState(
    semanticColors[0]?.path ?? "color.primary",
  );
  const [lightValue, setLightValue] = useState("#2563EB");
  const [darkValue, setDarkValue] = useState("#3B82F6");
  const [bindingComponentId, setBindingComponentId] = useState(
    data.components[0]?.id ?? "dialog",
  );
  const [bindingStatus, setBindingStatus] = useState<
    "stable" | "beta" | "planned" | "divergent" | "deprecated"
  >("stable");
  const [bindingVersion, setBindingVersion] = useState("1.0.0");
  const [bindingSymbol, setBindingSymbol] = useState("DsDialog");
  const [rationale, setRationale] = useState(
    "Align primary accent across Web, iOS, and Android while preserving WCAG AA contrast.",
  );
  const [proposal, setProposal] = useState<ProposalPreview | null>(null);
  const [proposalError, setProposalError] = useState<string | null>(null);
  const [submittingProposal, setSubmittingProposal] = useState(false);

  const [auditCode, setAuditCode] = useState(DEFAULT_AUDIT_SAMPLE);
  const [auditResult, setAuditResult] = useState<AuditResult | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);

  const runProposalPreview = async () => {
    setSubmittingProposal(true);
    setProposalError(null);
    try {
      const existing = data.tokens.find((t) => t.path === tokenPath);
      const payload =
        proposalMode === "token"
          ? {
              title: `Update ${tokenPath} values`,
              rationale,
              author: "web-ui-preview",
              source: "web-ui",
              operations: [
                {
                  kind: "upsert_token",
                  tier: "semantic",
                  tokenPath,
                  entry: {
                    type: "color",
                    value: { light: lightValue, dark: darkValue },
                    description: existing?.description ?? "Proposed semantic token",
                  },
                },
              ],
            }
          : {
              title: `Update ${bindingComponentId} binding on ${platform}`,
              rationale,
              author: "web-ui-preview",
              source: "web-ui",
              operations: [
                {
                  kind: "update_platform_binding",
                  componentId: bindingComponentId,
                  platform,
                  binding: {
                    status: bindingStatus,
                    version: bindingVersion,
                    symbol: bindingSymbol,
                  },
                },
              ],
            };

      const res = await fetch("/api/propose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as ProposalPreview & { error?: string };
      if (!res.ok) {
        setProposalError(json.error ?? "Proposal validation failed");
      } else {
        setProposal(json);
      }
    } catch (err) {
      setProposalError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmittingProposal(false);
    }
  };

  const runAudit = async () => {
    setAuditError(null);
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform, code: auditCode }),
      });
      const json = (await res.json()) as AuditResult & { error?: string };
      if (!res.ok) {
        setAuditResult(null);
        setAuditError(json.error ?? `Audit request failed (${res.status})`);
        return;
      }
      setAuditResult(json);
    } catch (err) {
      setAuditResult(null);
      setAuditError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <GitPullRequest className="h-4 w-4" />
            GitHub PR Proposal Sandbox
          </CardTitle>
          <CardDescription className="text-xs">
            Simulates what happens when Figma MCP or Claude Code calls{" "}
            <code>stele_propose_change</code>: validates WCAG contrast, finds
            affected components, and builds a ready-to-open GitHub Pull Request.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3 text-xs">
          <Tabs value={proposalMode} onValueChange={setProposalMode}>
            <TabsList>
              <TabsTrigger value="token">Token Change</TabsTrigger>
              <TabsTrigger value="binding">Component Binding ({platform})</TabsTrigger>
            </TabsList>
          </Tabs>

          {proposalMode === "token" ? (
            <>
              <div>
                <label className="block font-medium">Semantic Color Token</label>
                <select
                  value={tokenPath}
                  onChange={(e) => setTokenPath(e.target.value)}
                  className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                >
                  {semanticColors.map((t) => (
                    <option key={t.path} value={t.path}>
                      {t.path} (current: {String(t.resolvedByTheme["light"])} /{" "}
                      {String(t.resolvedByTheme["dark"])})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium">
                    Light Value (hex or {"{alias}"})
                  </label>
                  <Input
                    value={lightValue}
                    onChange={(e) => setLightValue(e.target.value)}
                    className="mt-1 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block font-medium">
                    Dark Value (hex or {"{alias}"})
                  </label>
                  <Input
                    value={darkValue}
                    onChange={(e) => setDarkValue(e.target.value)}
                    className="mt-1 font-mono text-xs"
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium">Component</label>
                  <select
                    value={bindingComponentId}
                    onChange={(e) => setBindingComponentId(e.target.value)}
                    className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                  >
                    {data.components.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.id})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium">Status</label>
                  <select
                    value={bindingStatus}
                    onChange={(e) =>
                      setBindingStatus(
                        e.target.value as
                          | "stable"
                          | "beta"
                          | "planned"
                          | "divergent"
                          | "deprecated",
                      )
                    }
                    className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                  >
                    <option value="stable">stable</option>
                    <option value="beta">beta</option>
                    <option value="planned">planned</option>
                    <option value="divergent">divergent</option>
                    <option value="deprecated">deprecated</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium">Native Symbol</label>
                  <Input
                    value={bindingSymbol}
                    onChange={(e) => setBindingSymbol(e.target.value)}
                    className="mt-1 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block font-medium">Version</label>
                  <Input
                    value={bindingVersion}
                    onChange={(e) => setBindingVersion(e.target.value)}
                    className="mt-1 font-mono text-xs"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block font-medium">Rationale</label>
            <Textarea
              rows={2}
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              className="mt-1 text-xs"
            />
          </div>

          <Button
            type="button"
            size="sm"
            disabled={submittingProposal}
            onClick={() => void runProposalPreview()}
          >
            {submittingProposal
              ? "Validating..."
              : "Validate & Generate GitHub PR Preview"}
          </Button>

          {proposalError && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
              {proposalError}
            </div>
          )}

          {proposal && (
            <>
              <Separator />
              <div className="space-y-3">
                <div
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium ${
                    proposal.validation.valid
                      ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                      : "bg-destructive/10 text-destructive"
                  }`}
                >
                  {proposal.validation.valid ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <AlertTriangle className="h-4 w-4" />
                  )}
                  {proposal.validation.valid
                    ? `Ready for GitHub PR on branch ${proposal.branchName}`
                    : `Blocked: ${proposal.validation.errors.length} validation/contrast error(s)`}
                </div>

                <pre className="max-h-72 overflow-auto rounded-lg bg-zinc-950 p-3 text-[11px] text-zinc-100">
                  <code>{proposal.prBody}</code>
                </pre>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4" />
            Live Code Auditor ({platform})
          </CardTitle>
          <CardDescription className="text-xs">
            Same deterministic engine invoked by <code>stele_audit</code> in MCP
            and <code>stele audit</code> in CI.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3">
          <Textarea
            rows={7}
            value={auditCode}
            onChange={(e) => setAuditCode(e.target.value)}
            className="bg-zinc-950 font-mono text-xs text-zinc-100"
          />

          <Button type="button" size="sm" onClick={() => void runAudit()}>
            Audit Snippet for {platform}
          </Button>

          {auditError && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
              {auditError}
            </div>
          )}

          {auditResult && (
            <>
              <Separator />
              <div className="space-y-2 text-xs">
                <div className="font-medium">
                  Result:{" "}
                  <span
                    className={
                      auditResult.passed
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-destructive"
                    }
                  >
                    {auditResult.passed ? "PASSED" : "FAILED"}
                  </span>{" "}
                  ({auditResult.summary.errors} errors,{" "}
                  {auditResult.summary.warnings} warnings)
                </div>
                {auditResult.findings.map((finding, idx) => (
                  <div
                    key={`${finding.line}-${finding.rule}-${idx}`}
                    className={`rounded-lg border p-2.5 ${
                      finding.severity === "error"
                        ? "border-destructive/30 bg-destructive/10 text-destructive"
                        : "border-amber-300 bg-amber-50/70 text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200"
                    }`}
                  >
                    <div className="font-medium">
                      L{finding.line} · <code>{finding.rule}</code>:{" "}
                      {finding.message}
                    </div>
                    {finding.suggestion && (
                      <div className="mt-1 text-[11px] opacity-90">
                        → {finding.suggestion}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
