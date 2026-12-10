import { McpServer } from "@modelcontextprotocol/server";
import {
  auditSnippet,
  buildGapReport,
  buildProposal,
  getParityMatrix,
  loadDesignSystem,
  publishGapToGitHub,
  publishProposalToGitHub,
  queryTokens,
  resolveSystemDir,
  searchGuidelines,
  TokenTierSchema,
  TokenTypeSchema,
  ProposalOperationSchema,
} from "@stele/core";
import { z } from "zod";

function jsonResult(data: unknown, isError = false) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
    ...(isError ? { isError: true } : {}),
  };
}

export function createSteleMcpServer(systemDir?: string): McpServer {
  const resolvedDir = resolveSystemDir(systemDir);
  const server = new McpServer({
    name: "stele",
    version: "0.1.0",
  });

  server.registerTool(
    "stele_overview",
    {
      description:
        "Get a high-level overview of the active design system: identity, supported platforms, themes, counts, validation status, and available components.",
      inputSchema: z.object({}),
    },
    async () => {
      const system = await loadDesignSystem(resolvedDir);
      return jsonResult({
        id: system.config.id,
        name: system.config.name,
        version: system.config.version,
        description: system.config.description,
        themes: system.config.themes,
        defaultTheme: system.config.defaultTheme,
        platforms: system.config.platforms,
        counts: {
          tokens: system.tokens.length,
          components: system.components.length,
          patterns: system.patterns.length,
          decisions: system.decisions.length,
        },
        components: system.components.map((c) => ({
          id: c.id,
          name: c.name,
          category: c.category,
          version: c.version,
        })),
        validation: system.validation,
      });
    },
  );

  server.registerTool(
    "stele_resolve_tokens",
    {
      description:
        "Resolve design tokens for a target platform and theme. Returns canonical paths, resolved values, alias chains, and idiomatic native token symbols.",
      inputSchema: z.object({
        platform: z
          .string()
          .optional()
          .describe("Target platform id, e.g. 'web', 'ios', 'android', 'figma'"),
        theme: z
          .string()
          .optional()
          .describe("Theme name, e.g. 'light' or 'dark'"),
        tier: TokenTierSchema.optional().describe(
          "Filter by token tier: primitive, semantic, or component",
        ),
        type: TokenTypeSchema.optional().describe(
          "Filter by token type: color, dimension, fontFamily, etc.",
        ),
        query: z
          .string()
          .optional()
          .describe("Search substring matching token path or description"),
        includeDeprecated: z
          .boolean()
          .optional()
          .describe("Include deprecated tokens (default false)"),
      }),
    },
    async (args) => {
      const system = await loadDesignSystem(resolvedDir);
      if (args.theme && !system.config.themes.includes(args.theme)) {
        return jsonResult(
          {
            error: `Unknown theme "${args.theme}".`,
            validThemes: system.config.themes,
          },
          true,
        );
      }
      const tokens = queryTokens(system, args);
      return jsonResult({
        system: system.config.id,
        platform: args.platform ?? "all",
        theme: args.theme ?? system.config.defaultTheme,
        count: tokens.length,
        tokens,
      });
    },
  );

  server.registerTool(
    "stele_get_component",
    {
      description:
        "Fetch the canonical specification for a component: anatomy, variants, states, props, accessibility contract, do/don't rules, token bindings (resolved for a platform/theme), and native implementation snippet.",
      inputSchema: z.object({
        componentId: z
          .string()
          .describe("Component id, e.g. 'button', 'input', 'card', 'dialog'"),
        platform: z
          .string()
          .optional()
          .describe("Optional platform to focus bindings and native token symbols"),
        theme: z
          .string()
          .optional()
          .describe("Theme for resolving bound tokens (default: system default)"),
      }),
    },
    async ({ componentId, platform, theme }) => {
      const system = await loadDesignSystem(resolvedDir);
      const component = system.components.find(
        (c) => c.id.toLowerCase() === componentId.toLowerCase(),
      );
      if (!component) {
        return jsonResult(
          {
            error: `Component "${componentId}" not found.`,
            availableComponents: system.components.map((c) => c.id),
          },
          true,
        );
      }

      const activeTheme = theme ?? system.config.defaultTheme;
      if (!system.config.themes.includes(activeTheme)) {
        return jsonResult(
          {
            error: `Unknown theme "${activeTheme}".`,
            validThemes: system.config.themes,
          },
          true,
        );
      }
      const resolvedTokens = component.tokens
        .map((path) => system.tokenMap.get(path))
        .filter((t): t is NonNullable<typeof t> => Boolean(t))
        .map((t) => ({
          path: t.path,
          type: t.type,
          resolvedValue: t.resolvedByTheme[activeTheme],
          nativeSymbol: platform ? t.nativeSymbols[platform] : t.nativeSymbols,
        }));

      return jsonResult({
        ...component,
        platforms: platform
          ? { [platform]: component.platforms[platform] ?? null }
          : component.platforms,
        platformDivergences: platform
          ? component.platformDivergences.filter((d) => d.platform === platform)
          : component.platformDivergences,
        resolvedTokens,
      });
    },
  );

  server.registerTool(
    "stele_get_parity",
    {
      description:
        "Inspect cross-platform implementation parity (Web, iOS, Android, Figma) across all components or a single component.",
      inputSchema: z.object({
        componentId: z
          .string()
          .optional()
          .describe("Optional component id to filter the parity matrix"),
      }),
    },
    async ({ componentId }) => {
      const system = await loadDesignSystem(resolvedDir);
      return jsonResult({
        platforms: system.config.platforms.map((p) => p.id),
        parity: getParityMatrix(system, componentId),
      });
    },
  );

  server.registerTool(
    "stele_search_guidelines",
    {
      description:
        "Search UX patterns, platform ergonomics guidelines, and architecture decision records (ADRs) by topic and/or platform.",
      inputSchema: z.object({
        query: z
          .string()
          .optional()
          .describe("Topic or keyword, e.g. 'destructive', 'forms', 'tokens'"),
        platform: z
          .string()
          .optional()
          .describe("Filter guidelines applicable to a platform, e.g. 'ios'"),
      }),
    },
    async (args) => {
      const system = await loadDesignSystem(resolvedDir);
      return jsonResult(searchGuidelines(system, args));
    },
  );

  server.registerTool(
    "stele_audit",
    {
      description:
        "Deterministically audit a code snippet or style definition against the design system for a target platform. Flags hardcoded hex colors, deprecated tokens, and primitive token usage with exact native replacements.",
      inputSchema: z.object({
        platform: z
          .string()
          .describe("Target platform id, e.g. 'web', 'ios', 'android'"),
        code: z.string().describe("Source code or design tokens snippet to audit"),
      }),
    },
    async ({ platform, code }) => {
      const system = await loadDesignSystem(resolvedDir);
      return jsonResult(auditSnippet(system, { platform, code }));
    },
  );

  server.registerTool(
    "stele_propose_change",
    {
      description:
        "Validate a proposed design system change (token, component spec, platform binding, UX pattern, or ADR), compute WCAG contrast & cross-platform blast radius, and prepare or publish a GitHub Pull Request.",
      inputSchema: z.object({
        title: z.string().min(3).describe("Short imperative PR title"),
        rationale: z
          .string()
          .min(5)
          .describe("Why this design system change is needed"),
        author: z.string().optional().describe("Author or agent identifier"),
        source: z
          .enum(["figma-mcp", "coding-agent", "web-ui", "cli"])
          .optional()
          .describe("Originating client"),
        operations: z
          .array(ProposalOperationSchema)
          .min(1)
          .describe("Structured token or component binding changes"),
        dryRun: z
          .boolean()
          .optional()
          .describe(
            "When true (default), return full PR preview without pushing to GitHub",
          ),
      }),
    },
    async ({ dryRun = true, ...proposalArgs }) => {
      const system = await loadDesignSystem(resolvedDir);
      const preview = buildProposal(system, {
        ...proposalArgs,
        author: proposalArgs.author ?? "mcp-agent",
        source: proposalArgs.source ?? "coding-agent",
      });
      const publish = await publishProposalToGitHub(system, preview, {
        token: process.env.GITHUB_TOKEN,
        dryRun,
      });
      return jsonResult(
        {
          publish,
          branchName: preview.branchName,
          prTitle: preview.prTitle,
          prBody: preview.prBody,
          validation: preview.validation,
          tokenDiffs: preview.tokenDiffs,
          affectedPlatforms: preview.affectedPlatforms,
          filesUpdated: preview.filePatches.map((p) => ({
            filePath: p.filePath,
            summary: p.summary,
          })),
        },
        !preview.validation.valid,
      );
    },
  );

  server.registerTool(
    "stele_report_gap",
    {
      description:
        "Report a missing token, component variant, or platform workaround as a structured GitHub Issue payload so the design system tracks real product friction.",
      inputSchema: z.object({
        title: z.string().min(3),
        platform: z.string().min(1),
        componentId: z.string().optional(),
        context: z.string().min(5),
        workaround: z.string().optional(),
        reporter: z.string().optional(),
        dryRun: z.boolean().optional(),
      }),
    },
    async ({ dryRun = true, ...gapArgs }) => {
      const system = await loadDesignSystem(resolvedDir);
      const report = buildGapReport(system, {
        ...gapArgs,
        reporter: gapArgs.reporter ?? "mcp-agent",
      });
      const publish = await publishGapToGitHub(system, report, {
        token: process.env.GITHUB_TOKEN,
        dryRun,
      });
      return jsonResult({ publish, report });
    },
  );

  return server;
}
