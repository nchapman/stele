import { useState } from "react";
import { GitPullRequest, ShieldCheck, CheckCircle2, AlertTriangle } from "lucide-react";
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

  const [tokenPath, setTokenPath] = useState(
    semanticColors[0]?.path ?? "color.primary",
  );
  const [lightValue, setLightValue] = useState("#2563EB");
  const [darkValue, setDarkValue] = useState("#3B82F6");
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
      const res = await fetch("/api/propose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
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
        }),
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
      <div className="rounded-xl border border-zinc-200 bg-white p-6">
        <div className="flex items-center gap-2">
          <GitPullRequest className="h-4 w-4 text-zinc-900" />
          <h1 className="text-base font-semibold text-zinc-950">
            GitHub PR Proposal Sandbox
          </h1>
        </div>
        <p className="mt-1 text-xs text-zinc-500">
          Simulates what happens when Figma MCP or Claude Code calls{" "}
          <code>stele_propose_change</code>: validates WCAG contrast, finds
          affected components, and builds a ready-to-open GitHub Pull Request.
        </p>

        <div className="mt-4 space-y-3 text-xs">
          <div>
            <label className="block font-medium text-zinc-700">
              Semantic Color Token
            </label>
            <select
              value={tokenPath}
              onChange={(e) => setTokenPath(e.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900"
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
              <label className="block font-medium text-zinc-700">
                Light Value (hex or {"{alias}"})
              </label>
              <input
                value={lightValue}
                onChange={(e) => setLightValue(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block font-medium text-zinc-700">
                Dark Value (hex or {"{alias}"})
              </label>
              <input
                value={darkValue}
                onChange={(e) => setDarkValue(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 font-mono text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-zinc-700">Rationale</label>
            <textarea
              rows={2}
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs"
            />
          </div>

          <button
            type="button"
            disabled={submittingProposal}
            onClick={() => void runProposalPreview()}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50"
          >
            {submittingProposal
              ? "Validating..."
              : "Validate & Generate GitHub PR Preview"}
          </button>

          {proposalError && (
            <div className="rounded-lg bg-red-50 p-3 text-xs text-red-700">
              {proposalError}
            </div>
          )}

          {proposal && (
            <div className="mt-4 space-y-3 border-t border-zinc-200 pt-4">
              <div
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium ${
                  proposal.validation.valid
                    ? "bg-emerald-50 text-emerald-800"
                    : "bg-red-50 text-red-800"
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
          )}
        </div>
      </div>

      <div className="rounded-xl border border-zinc-200 bg-white p-6">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-zinc-900" />
          <h2 className="text-base font-semibold text-zinc-950">
            Live Code Auditor ({platform})
          </h2>
        </div>
        <p className="mt-1 text-xs text-zinc-500">
          Same deterministic engine invoked by <code>stele_audit</code> in MCP
          and <code>stele audit</code> in CI.
        </p>

        <textarea
          rows={7}
          value={auditCode}
          onChange={(e) => setAuditCode(e.target.value)}
          className="mt-4 w-full rounded-lg border border-zinc-200 bg-zinc-950 p-3 font-mono text-xs text-zinc-100"
        />

        <button
          type="button"
          onClick={() => void runAudit()}
          className="mt-3 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-zinc-800"
        >
          Audit Snippet for {platform}
        </button>

        {auditError && (
          <div className="mt-4 rounded-lg bg-red-50 p-3 text-xs text-red-700">
            {auditError}
          </div>
        )}

        {auditResult && (
          <div className="mt-4 space-y-2 border-t border-zinc-200 pt-4 text-xs">
            <div className="font-medium text-zinc-900">
              Result:{" "}
              <span
                className={
                  auditResult.passed ? "text-emerald-700" : "text-red-700"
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
                    ? "border-red-200 bg-red-50/70 text-red-900"
                    : "border-amber-200 bg-amber-50/70 text-amber-900"
                }`}
              >
                <div className="font-medium">
                  L{finding.line} · <code>{finding.rule}</code>: {finding.message}
                </div>
                {finding.suggestion && (
                  <div className="mt-1 text-[11px] opacity-90">
                    → {finding.suggestion}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
