import {
  buildDesignSystemFromData,
  type DesignSystemSnapshot,
  type ValidationReport,
} from "./loader.js";
import type { ContrastCheckResult } from "./contrast.js";
import { emitPlatformArtifacts, type EmittedArtifact } from "./emitters.js";
import {
  GapReportInputSchema,
  ProposalInputSchema,
  type GapReportInput,
  type ProposalInput,
  type TokenFile,
} from "./schemas.js";

export interface FilePatch {
  filePath: string;
  content: string;
  summary: string;
}

export interface TokenDiffEntry {
  tokenPath: string;
  action: "added" | "updated";
  beforeByTheme: Record<string, string | number | undefined>;
  afterByTheme: Record<string, string | number | undefined>;
  affectedComponents: string[];
}

export interface ProposalPreview {
  branchName: string;
  prTitle: string;
  prBody: string;
  labels: string[];
  validation: ValidationReport;
  contrastChecks: ContrastCheckResult[];
  tokenDiffs: TokenDiffEntry[];
  affectedPlatforms: string[];
  filePatches: FilePatch[];
  emittedPreview: EmittedArtifact[];
}

export interface GapReportPreview {
  issueTitle: string;
  issueBody: string;
  labels: string[];
}

function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug || "proposal";
}

function cloneJson<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

function joinRepoPath(rootPath: string | undefined, filePath: string): string {
  const cleanRoot = (rootPath ?? "").replace(/^\/+|\/+$/g, "");
  const cleanFile = filePath.replace(/^\/+/, "");
  return cleanRoot ? `${cleanRoot}/${cleanFile}` : cleanFile;
}

export function buildProposal(
  system: DesignSystemSnapshot,
  rawInput: ProposalInput,
): ProposalPreview {
  const input = ProposalInputSchema.parse(rawInput);

  const nextTokenFiles = cloneJson(system.tokenFiles);
  const nextComponents = cloneJson(system.components);
  const nextPatterns = cloneJson(system.patterns);
  const nextDecisions = cloneJson(system.decisions);
  const fileSummaries = new Map<string, string[]>();
  const fileContents = new Map<string, string>();
  const changedTokenPaths = new Set<string>();
  const specChanges: Array<{ kind: string; id: string; action: "added" | "updated" }> = [];
  const affectedPlatforms = new Set<string>();

  function recordFilePatch(filePath: string, content: string, summary: string) {
    fileContents.set(filePath, content);
    const list = fileSummaries.get(filePath) ?? [];
    list.push(summary);
    fileSummaries.set(filePath, list);
  }

  for (const op of input.operations) {
    if (op.kind === "upsert_token") {
      // If token already exists in any file, update it in place to prevent duplicates across multi-file tiers.
      let targetFile =
        nextTokenFiles.find((tf) => op.tokenPath in tf.data.tokens) ??
        nextTokenFiles.find((tf) => tf.data.tier === op.tier);

      if (!targetFile) {
        const defaultName =
          op.tier === "primitive"
            ? "tokens/primitives.tokens.json"
            : op.tier === "semantic"
              ? "tokens/semantic.tokens.json"
              : "tokens/component.tokens.json";
        targetFile = {
          file: defaultName,
          data: {
            tier: op.tier,
            description: `${op.tier} tokens`,
            tokens: {},
          } satisfies TokenFile,
        };
        nextTokenFiles.push(targetFile);
      }

      const existed = op.tokenPath in targetFile.data.tokens;
      targetFile.data.tokens[op.tokenPath] = op.entry;
      changedTokenPaths.add(op.tokenPath);
      for (const p of system.config.platforms) {
        affectedPlatforms.add(p.id);
      }

      recordFilePatch(
        targetFile.file,
        JSON.stringify(targetFile.data, null, 2) + "\n",
        `${existed ? "Update" : "Add"} ${targetFile.data.tier} token "${op.tokenPath}"`,
      );
    } else if (op.kind === "update_platform_binding") {
      if (!system.config.platforms.some((p) => p.id === op.platform)) {
        throw new Error(
          `Unknown platform "${op.platform}" (configured: ${system.config.platforms.map((p) => p.id).join(", ")})`,
        );
      }
      const comp = nextComponents.find((c) => c.id === op.componentId);
      if (!comp) {
        throw new Error(`Unknown component "${op.componentId}" in proposal operation`);
      }
      comp.platforms[op.platform] = op.binding;
      affectedPlatforms.add(op.platform);
      const filePath =
        system.componentFiles[comp.id] ?? `components/${comp.id}.component.json`;
      recordFilePatch(
        filePath,
        JSON.stringify(comp, null, 2) + "\n",
        `Update "${op.platform}" binding for component "${comp.id}"`,
      );
      specChanges.push({ kind: "component-binding", id: `${comp.id}:${op.platform}`, action: "updated" });
    } else if (op.kind === "upsert_component") {
      const idx = nextComponents.findIndex((c) => c.id === op.component.id);
      const action = idx >= 0 ? "updated" : "added";
      const mergedComponent =
        idx >= 0
          ? {
              ...op.component,
              platforms: {
                ...nextComponents[idx]!.platforms,
                ...op.component.platforms,
              },
            }
          : op.component;
      if (idx >= 0) {
        nextComponents[idx] = mergedComponent;
      } else {
        nextComponents.push(mergedComponent);
      }
      for (const p of Object.keys(mergedComponent.platforms)) {
        affectedPlatforms.add(p);
      }
      const filePath =
        system.componentFiles[mergedComponent.id] ??
        `components/${mergedComponent.id}.component.json`;
      recordFilePatch(
        filePath,
        JSON.stringify(mergedComponent, null, 2) + "\n",
        `${action === "added" ? "Add" : "Update"} component spec "${mergedComponent.id}"`,
      );
      specChanges.push({ kind: "component", id: mergedComponent.id, action });
    } else if (op.kind === "upsert_pattern") {
      const idx = nextPatterns.findIndex((p) => p.id === op.pattern.id);
      const action = idx >= 0 ? "updated" : "added";
      if (idx >= 0) {
        nextPatterns[idx] = op.pattern;
      } else {
        nextPatterns.push(op.pattern);
      }
      for (const p of op.pattern.platforms) {
        affectedPlatforms.add(p);
      }
      const filePath =
        system.patternFiles[op.pattern.id] ??
        `patterns/${op.pattern.id}.pattern.json`;
      recordFilePatch(
        filePath,
        JSON.stringify(op.pattern, null, 2) + "\n",
        `${action === "added" ? "Add" : "Update"} UX pattern "${op.pattern.id}"`,
      );
      specChanges.push({ kind: "pattern", id: op.pattern.id, action });
    } else if (op.kind === "upsert_decision") {
      const idx = nextDecisions.findIndex((d) => d.id === op.decision.id);
      const action = idx >= 0 ? "updated" : "added";
      if (idx >= 0) {
        nextDecisions[idx] = op.decision;
      } else {
        nextDecisions.push(op.decision);
      }
      for (const p of op.decision.platforms) {
        affectedPlatforms.add(p);
      }
      const filePath =
        system.decisionFiles[op.decision.id] ??
        `decisions/${op.decision.id}.adr.json`;
      recordFilePatch(
        filePath,
        JSON.stringify(op.decision, null, 2) + "\n",
        `${action === "added" ? "Add" : "Update"} ADR "${op.decision.id}"`,
      );
      specChanges.push({ kind: "decision", id: op.decision.id, action });
    }
  }

  const nextSnapshot = buildDesignSystemFromData({
    rootDir: system.rootDir,
    config: system.config,
    tokenFiles: nextTokenFiles,
    componentFiles: system.componentFiles,
    patternFiles: system.patternFiles,
    decisionFiles: system.decisionFiles,
    components: nextComponents,
    patterns: nextPatterns,
    decisions: nextDecisions,
  });

  const tokenDiffs: TokenDiffEntry[] = [...changedTokenPaths].map((tokenPath) => {
    const before = system.tokenMap.get(tokenPath);
    const after = nextSnapshot.tokenMap.get(tokenPath);
    const affectedComponents = nextSnapshot.components
      .filter((c) => c.tokens.includes(tokenPath))
      .map((c) => c.id);

    return {
      tokenPath,
      action: before ? "updated" : "added",
      beforeByTheme: before?.resolvedByTheme ?? {},
      afterByTheme: after?.resolvedByTheme ?? {},
      affectedComponents,
    };
  });

  const branchName = `stele/${slugify(input.title)}-${Date.now().toString(36).slice(-4)}`;
  const prTitle = `[Stele] ${input.title}`;
  const labels = system.config.github?.prLabels ?? ["design-system", "stele-proposal"];
  const filePatches: FilePatch[] = [...fileContents.entries()].map(
    ([filePath, content]) => ({
      filePath,
      content,
      summary: (fileSummaries.get(filePath) ?? []).join("; "),
    }),
  );

  const themes = system.config.themes;
  const themeHeader = themes.join(" / ");

  const prLines: string[] = [
    `## Summary`,
    `${input.rationale}`,
    "",
    `- **Source:** \`${input.source}\``,
    `- **Author:** \`${input.author}\``,
    `- **Affected platforms:** ${[...affectedPlatforms].map((p) => `\`${p}\``).join(", ") || "none"}`,
    `- **Validation status:** ${nextSnapshot.validation.valid ? "Passed" : `Failed (${nextSnapshot.validation.errors.length} error(s))`}`,
    "",
  ];

  if (tokenDiffs.length > 0) {
    prLines.push("## Token Changes", "");
    prLines.push(
      `| Token | Action | Before (${themeHeader}) | After (${themeHeader}) | Affected Components |`,
    );
    prLines.push("| --- | --- | --- | --- | --- |");
    for (const diff of tokenDiffs) {
      const beforeStr =
        diff.action === "added"
          ? "—"
          : themes.map((t) => String(diff.beforeByTheme[t] ?? "—")).join(" / ");
      const afterStr = themes
        .map((t) => String(diff.afterByTheme[t] ?? "—"))
        .join(" / ");
      const comps =
        diff.affectedComponents.length > 0
          ? diff.affectedComponents.map((c) => `\`${c}\``).join(", ")
          : "none";
      prLines.push(
        `| \`${diff.tokenPath}\` | ${diff.action} | \`${beforeStr}\` | \`${afterStr}\` | ${comps} |`,
      );
    }
    prLines.push("");
  }

  if (specChanges.length > 0) {
    prLines.push("## Spec & Guideline Changes", "");
    for (const sc of specChanges) {
      prLines.push(`- **${sc.kind}** \`${sc.id}\` (${sc.action})`);
    }
    prLines.push("");
  }

  const failedContrast = nextSnapshot.contrastChecks.filter((c) => !c.passes);
  prLines.push("## Automated Checks", "");
  if (nextSnapshot.validation.errors.length === 0) {
    prLines.push(
      `- All schema, alias resolution, and ${nextSnapshot.contrastChecks.length} WCAG contrast checks passed.`,
    );
  } else {
    for (const err of nextSnapshot.validation.errors) {
      prLines.push(`- **ERROR [${err.code}]:** ${err.message}`);
    }
  }
  if (failedContrast.length > 0) {
    prLines.push(
      `- ${failedContrast.length} contrast pair(s) failed minimum ratio requirements.`,
    );
  }

  prLines.push("", "## Files Updated", "");
  for (const patch of filePatches) {
    prLines.push(`- \`${patch.filePath}\` — ${patch.summary}`);
  }

  const emittedPreview = nextSnapshot.validation.valid
    ? emitPlatformArtifacts(nextSnapshot)
    : [];

  return {
    branchName,
    prTitle,
    prBody: prLines.join("\n") + "\n",
    labels,
    validation: nextSnapshot.validation,
    contrastChecks: nextSnapshot.contrastChecks,
    tokenDiffs,
    affectedPlatforms: [...affectedPlatforms],
    filePatches,
    emittedPreview,
  };
}

export function buildGapReport(
  system: DesignSystemSnapshot,
  rawInput: GapReportInput,
): GapReportPreview {
  const input = GapReportInputSchema.parse(rawInput);
  const labels = [
    ...(system.config.github?.gapLabels ?? ["design-system", "system-gap"]),
    `platform:${input.platform}`,
  ];

  const issueLines = [
    `## Context`,
    input.context,
    "",
    `- **Platform:** \`${input.platform}\``,
    `- **Component:** ${input.componentId ? `\`${input.componentId}\`` : "_new / unspecified_"}`,
    `- **Reporter:** \`${input.reporter}\``,
    "",
    `## Current Workaround`,
    input.workaround ?? "_None provided._",
    "",
    `_Reported via Stele MCP / CLI gap workflow._`,
  ];

  return {
    issueTitle: `[System Gap][${input.platform}] ${input.title}`,
    issueBody: issueLines.join("\n") + "\n",
    labels,
  };
}

export interface GitHubPublishResult {
  mode: "dry-run" | "published";
  url?: string;
  number?: number;
  message: string;
}

export async function publishGapToGitHub(
  system: DesignSystemSnapshot,
  report: GapReportPreview,
  options: { token?: string; dryRun?: boolean } = {},
): Promise<GitHubPublishResult> {
  const gh = system.config.github;
  if (options.dryRun || !options.token || !gh) {
    return {
      mode: "dry-run",
      message:
        "Prepared GitHub Issue payload (dry-run). Set GITHUB_TOKEN and github config to publish directly.",
    };
  }

  const res = await fetch(
    `https://api.github.com/repos/${gh.owner}/${gh.repo}/issues`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${options.token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: JSON.stringify({
        title: report.issueTitle,
        body: report.issueBody,
        labels: report.labels,
      }),
    },
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub Issue API failed (${res.status}): ${text}`);
  }

  const data = (await res.json()) as { html_url: string; number: number };
  return {
    mode: "published",
    url: data.html_url,
    number: data.number,
    message: `Created GitHub Issue #${data.number}`,
  };
}

export async function publishProposalToGitHub(
  system: DesignSystemSnapshot,
  proposal: ProposalPreview,
  options: { token?: string; dryRun?: boolean } = {},
): Promise<GitHubPublishResult> {
  const gh = system.config.github;
  if (!proposal.validation.valid) {
    return {
      mode: "dry-run",
      message: `Proposal failed validation (${proposal.validation.errors.length} error(s)); fix errors before opening a GitHub PR.`,
    };
  }
  if (options.dryRun || !options.token || !gh) {
    return {
      mode: "dry-run",
      message: `Prepared GitHub PR on branch "${proposal.branchName}" (dry-run). Set GITHUB_TOKEN and disable dryRun to push directly to ${gh ? `${gh.owner}/${gh.repo}` : "GitHub"}.`,
    };
  }

  const headers = {
    Authorization: `Bearer ${options.token}`,
    Accept: "application/vnd.github+json",
    "Content-Type": "application/json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const apiBase = `https://api.github.com/repos/${gh.owner}/${gh.repo}`;

  // 1. Resolve base branch HEAD SHA
  const refRes = await fetch(`${apiBase}/git/ref/heads/${gh.baseBranch}`, { headers });
  if (!refRes.ok) {
    throw new Error(`Failed to resolve base branch "${gh.baseBranch}": ${await refRes.text()}`);
  }
  const refData = (await refRes.json()) as { object: { sha: string } };
  const baseSha = refData.object.sha;

  // 2. Create proposal branch
  const createBranchRes = await fetch(`${apiBase}/git/refs`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      ref: `refs/heads/${proposal.branchName}`,
      sha: baseSha,
    }),
  });
  if (!createBranchRes.ok) {
    throw new Error(`Failed to create branch "${proposal.branchName}": ${await createBranchRes.text()}`);
  }

  // 3. Commit updated files via Contents API on the proposal branch
  for (const patch of proposal.filePatches) {
    const repoFilePath = joinRepoPath(gh.rootPath, patch.filePath);
    const existingRes = await fetch(
      `${apiBase}/contents/${repoFilePath}?ref=${encodeURIComponent(proposal.branchName)}`,
      { headers },
    );

    let existingSha: string | undefined;
    if (existingRes.ok) {
      const existingData = (await existingRes.json()) as { sha?: string };
      existingSha = existingData.sha;
    } else if (existingRes.status !== 404) {
      throw new Error(
        `Failed to inspect "${repoFilePath}" (${existingRes.status}): ${await existingRes.text()}`,
      );
    }

    const putRes = await fetch(`${apiBase}/contents/${repoFilePath}`, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        message: patch.summary,
        content: Buffer.from(patch.content, "utf8").toString("base64"),
        branch: proposal.branchName,
        ...(existingSha ? { sha: existingSha } : {}),
      }),
    });
    if (!putRes.ok) {
      throw new Error(`Failed to update "${repoFilePath}": ${await putRes.text()}`);
    }
  }

  // 4. Open Pull Request
  const prRes = await fetch(`${apiBase}/pulls`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      title: proposal.prTitle,
      body: proposal.prBody,
      head: proposal.branchName,
      base: gh.baseBranch,
    }),
  });
  if (!prRes.ok) {
    throw new Error(`Failed to open Pull Request: ${await prRes.text()}`);
  }

  const prData = (await prRes.json()) as { html_url: string; number: number };

  // 5. Apply configured PR labels (best-effort if labels are configured)
  if (proposal.labels.length > 0) {
    await fetch(`${apiBase}/issues/${prData.number}/labels`, {
      method: "POST",
      headers,
      body: JSON.stringify({ labels: proposal.labels }),
    });
  }

  return {
    mode: "published",
    url: prData.html_url,
    number: prData.number,
    message: `Opened GitHub Pull Request #${prData.number}`,
  };
}
