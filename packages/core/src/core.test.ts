import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  auditSnippet,
  buildDesignSystemFromData,
  buildGapReport,
  buildProposal,
  contrastRatio,
  emitPlatformArtifacts,
  generateJsonSchemas,
  getParityMatrix,
  importTokensIntoSystem,
  initDesignSystem,
  loadDesignSystem,
  parseCssVariables,
  parseDtcgTokens,
  parseFigmaVariables,
  TokenFileSchema,
  publishProposalToGitHub,
  queryTokens,
  resolveAllTokens,
  searchGuidelines,
  SteleConfigSchema,
} from "./index.js";

const STARTER_DIR = path.resolve(import.meta.dirname, "../../../systems/starter");

afterEach(() => {
  vi.restoreAllMocks();
});

describe("@stele/core", () => {
  it("loads and validates the starter design system cleanly", async () => {
    const system = await loadDesignSystem(STARTER_DIR);

    expect(system.config.id).toBe("shadcn-starter");
    expect(system.validation.valid).toBe(true);
    expect(system.validation.errors).toHaveLength(0);
    expect(system.tokens.length).toBeGreaterThan(40);
    expect(system.components.length).toBe(10);
    expect(system.contrastChecks.every((c) => c.passes)).toBe(true);
  });

  it("rejects SteleConfig when defaultTheme is not listed in themes", () => {
    const result = SteleConfigSchema.safeParse({
      id: "bad-cfg",
      name: "Bad Config",
      version: "1.0.0",
      themes: ["light", "dark"],
      defaultTheme: "sepia",
      platforms: [
        { id: "web", name: "Web", kind: "code", language: "typescript" },
      ],
    });
    expect(result.success).toBe(false);
  });

  it("resolves theme-aware token aliases, native symbols, and rejects unknown themes", async () => {
    const system = await loadDesignSystem(STARTER_DIR);
    const light = queryTokens(system, {
      platform: "ios",
      theme: "light",
      query: "color.primary",
    });
    const dark = queryTokens(system, {
      platform: "ios",
      theme: "dark",
      query: "color.primary",
    });

    const lightPrimary = light.find((t) => t.path === "color.primary");
    const darkPrimary = dark.find((t) => t.path === "color.primary");

    expect(lightPrimary?.resolvedValue).toBe("#18181B");
    expect(lightPrimary?.nativeSymbol).toBe("DSColor.primary");
    expect(lightPrimary?.aliasChain).toEqual(["color.primary", "palette.zinc.900"]);
    expect(darkPrimary?.resolvedValue).toBe("#FAFAFA");

    expect(() =>
      queryTokens(system, { platform: "ios", theme: "nonexistent" }),
    ).toThrow(/Unknown theme/);
  });

  it("detects circular token aliases", () => {
    const raw = new Map([
      [
        "a",
        {
          path: "a",
          tier: "semantic" as const,
          file: "semantic.json",
          entry: { type: "color" as const, value: "{b}", description: "" },
        },
      ],
      [
        "b",
        {
          path: "b",
          tier: "semantic" as const,
          file: "semantic.json",
          entry: { type: "color" as const, value: "{a}", description: "" },
        },
      ],
    ]);

    const res = resolveAllTokens(raw, ["light"], "light", []);
    expect(res.errors.length).toBeGreaterThan(0);
    expect(res.errors[0]).toContain("Circular token alias");
  });

  it("calculates WCAG 2.1 contrast ratios without rounding failing ratios up", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBe(21);
    expect(contrastRatio("#FFFFFF", "#FFFFFF")).toBe(1);
    expect(contrastRatio("#FFFFFF", "#DC2626")).toBeGreaterThan(4.5);
    // #767676 on #FFFFFF is ~4.54:1 (passes); #777777 on #FFFFFF is ~4.478:1 (must not round up to 4.5)
    expect(contrastRatio("#777777", "#FFFFFF")).toBeLessThan(4.5);
  });

  it("emits standalone Swift, Kotlin, CSS/TS, and Figma artifacts matching every native symbol", async () => {
    const system = await loadDesignSystem(STARTER_DIR);
    const artifacts = emitPlatformArtifacts(system);

    const paths = artifacts.map((a) => a.path);
    expect(paths).toEqual([
      "web/tokens.css",
      "web/tokens.ts",
      "ios/SteleTokens.swift",
      "macos/SteleTokens.swift",
      "android/SteleTokens.kt",
      "windows/SteleTokens.xaml",
      "figma/figma-variables.json",
    ]);

    const swift = artifacts.find((a) => a.path === "ios/SteleTokens.swift")!.content;
    const kotlin = artifacts.find((a) => a.path === "android/SteleTokens.kt")!.content;

    // Verify standalone Swift compiles without external UIColor(rgb:) helpers
    expect(swift).toContain("init(dsRgb rgb: UInt32)");
    expect(swift).not.toContain("UIColor(rgb:");

    // Verify semantic typography and motion tokens are emitted on iOS & Android
    expect(swift).toContain("public static let fast: TimeInterval = 0.12");
    expect(kotlin).toContain("const val fast: Int = 120");
    expect(kotlin).toContain("val labelWeight = FontWeight(500)");

    // Verify every non-deprecated semantic & component token symbol exists in Swift & Kotlin output
    for (const token of system.tokens) {
      if (token.deprecated || token.tier === "primitive") continue;
      const iosSym = token.nativeSymbols["ios"]!;
      const [swiftEnum, swiftProp] = iosSym.split(".");
      expect(swift).toContain(`public enum ${swiftEnum}`);
      expect(swift).toContain(`public static let ${swiftProp}`);

      const androidSym = token.nativeSymbols["android"]!;
      const [ktObj, ktProp] = androidSym.split(".");
      expect(kotlin).toContain(`object ${ktObj}`);
      expect(kotlin).toContain(`val ${ktProp}`);
    }
  });

  it("dispatches emitters dynamically from config and supports macOS SwiftUI and Windows WinUI XAML", async () => {
    const starter = await loadDesignSystem(STARTER_DIR);
    const desktopConfig = SteleConfigSchema.parse({
      ...starter.config,
      platforms: [
        {
          id: "macos",
          name: "macOS (SwiftUI)",
          kind: "code",
          language: "swift",
          unit: "pt",
          tokenPrefix: "DS",
          packageName: "DesignSystemMac",
        },
        {
          id: "windows",
          name: "Windows (WinUI 3)",
          kind: "code",
          language: "xml",
          unit: "epx",
          tokenPrefix: "Ds",
          packageName: "Acme.DesignSystem",
        },
      ],
    });

    const desktopSystem = buildDesignSystemFromData({
      rootDir: starter.rootDir,
      config: desktopConfig,
      tokenFiles: starter.tokenFiles,
      components: starter.components,
      patterns: starter.patterns,
      decisions: starter.decisions,
    });

    const artifacts = emitPlatformArtifacts(desktopSystem);
    expect(artifacts.map((a) => a.path)).toEqual([
      "macos/SteleTokens.swift",
      "windows/SteleTokens.xaml",
    ]);

    const macSwift = artifacts.find((a) => a.path === "macos/SteleTokens.swift")!.content;
    expect(macSwift).toContain("import AppKit");
    expect(macSwift).toContain("NSColor(name: nil)");
    expect(macSwift).not.toContain("UIKit");

    const winXaml = artifacts.find((a) => a.path === "windows/SteleTokens.xaml")!.content;
    expect(winXaml).toContain("<ResourceDictionary.ThemeDictionaries>");
    expect(winXaml).toContain('<x:Int32 x:Key="DsMotionFast">120</x:Int32>');

    // Verify resolver <-> emitter symbol parity for macOS and Windows
    for (const token of desktopSystem.tokens) {
      if (token.deprecated || token.tier === "primitive") continue;
      const [macEnum, macProp] = token.nativeSymbols["macos"]!.split(".");
      expect(macSwift).toContain(`public enum ${macEnum}`);
      expect(macSwift).toContain(`public static let ${macProp}`);

      const winKey = token.nativeSymbols["windows"]!;
      expect(winXaml).toContain(`x:Key="${winKey}"`);
    }
  });

  it("sanitizes newlines in descriptions and hyphenated theme names in emitters", async () => {
    const starter = await loadDesignSystem(STARTER_DIR);
    const customConfig = SteleConfigSchema.parse({
      ...starter.config,
      themes: ["light", "high-contrast"],
      defaultTheme: "light",
      contrastPairs: [],
    });

    const customSystem = buildDesignSystemFromData({
      rootDir: starter.rootDir,
      config: customConfig,
      tokenFiles: [
        {
          file: "tokens/semantic.tokens.json",
          data: {
            tier: "semantic",
            description: "custom",
            tokens: {
              "color.brand": {
                type: "color",
                value: { light: "#111111", "high-contrast": "#000000" },
                description: "Line one\nlet injected = true",
              },
            },
          },
        },
      ],
      components: [],
      patterns: [],
      decisions: [],
    });

    const artifacts = emitPlatformArtifacts(customSystem);
    const swift = artifacts.find((a) => a.path === "ios/SteleTokens.swift")!.content;
    const kotlin = artifacts.find((a) => a.path === "android/SteleTokens.kt")!.content;

    expect(swift).not.toContain("\nlet injected = true");
    expect(kotlin).toContain("val DsHighContrastColors = DsColorPalette");
  });

  it("audits snippets with boundary-aware matching and 6/8-digit hex detection", async () => {
    const system = await loadDesignSystem(STARTER_DIR);
    const snippet = [
      `const badgeStyle = { color: "#DC2626", background: "var(--ds-color-legacy-gray)" };`,
      `const space = "scale.space.12";`,
      `const compose = Color(0xffdc2626);`,
      `<a href="#bad">Anchor</a>`,
    ].join("\n");

    const result = auditSnippet(system, { platform: "web", code: snippet });

    expect(result.passed).toBe(false);
    // Should match #DC2626 and 0xffdc2626, NOT href="#bad"
    expect(result.summary.errors).toBe(2);
    // Should match scale.space.12 ONLY, not falsely trigger scale.space.1
    const spaceFindings = result.findings.filter((f) => f.match.startsWith("scale.space"));
    expect(spaceFindings).toHaveLength(1);
    expect(spaceFindings[0]?.match).toBe("scale.space.12");
    expect(
      result.findings.some(
        (f) => f.rule === "no-deprecated-token" && f.suggestion?.includes("color.muted.foreground"),
      ),
    ).toBe(true);
  });

  it("builds valid GitHub PR proposals, blocks contrast failures, and publishes with rootPath & labels", async () => {
    const system = await loadDesignSystem(STARTER_DIR);

    const validProposal = buildProposal(system, {
      title: "Add info semantic color",
      rationale: "Need a semantic info surface for privacy explainer banners across all apps.",
      author: "designer-agent",
      source: "figma-mcp",
      operations: [
        {
          kind: "upsert_token",
          tier: "semantic",
          tokenPath: "color.info",
          entry: {
            type: "color",
            value: { light: "{palette.blue.600}", dark: "{palette.blue.500}" },
            description: "Informational banner and link highlight color",
          },
        },
        {
          kind: "upsert_token",
          tier: "semantic",
          tokenPath: "color.info.foreground",
          entry: {
            type: "color",
            value: { light: "{palette.white}", dark: "{palette.white}" },
            description: "Text on info surface",
          },
        },
      ],
    });

    expect(validProposal.validation.valid).toBe(true);
    expect(validProposal.prTitle).toBe("[Stele] Add info semantic color");
    expect(validProposal.filePatches).toHaveLength(1);
    expect(validProposal.filePatches[0]?.summary).toContain("color.info");
    expect(validProposal.filePatches[0]?.summary).toContain("color.info.foreground");

    // Mock GitHub API to verify rootPath prefixing + label application
    const calls: Array<{ url: string; method: string }> = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      calls.push({ url, method });
      if (url.includes("/git/ref/heads/")) {
        return new Response(JSON.stringify({ object: { sha: "base123" } }), { status: 200 });
      }
      if (url.endsWith("/git/refs")) {
        return new Response(JSON.stringify({ ref: "refs/heads/test" }), { status: 201 });
      }
      if (url.includes("/contents/") && method === "GET") {
        return new Response(JSON.stringify({ sha: "file456" }), { status: 200 });
      }
      if (url.includes("/contents/") && method === "PUT") {
        return new Response(JSON.stringify({ commit: { sha: "commit789" } }), { status: 200 });
      }
      if (url.endsWith("/pulls")) {
        return new Response(
          JSON.stringify({ html_url: "https://github.com/acme-org/design-system/pull/42", number: 42 }),
          { status: 201 },
        );
      }
      if (url.endsWith("/issues/42/labels")) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      return new Response("not found", { status: 404 });
    });

    const systemWithRootPath = {
      ...system,
      config: {
        ...system.config,
        github: { ...system.config.github!, rootPath: "systems/starter" },
      },
    };
    const published = await publishProposalToGitHub(systemWithRootPath, validProposal, {
      token: "ghp_test",
      dryRun: false,
    });

    expect(published.mode).toBe("published");
    expect(published.number).toBe(42);
    expect(
      calls.some((c) => c.method === "PUT" && c.url.includes("/contents/systems/starter/tokens/semantic.tokens.json")),
    ).toBe(true);
    expect(calls.some((c) => c.method === "POST" && c.url.endsWith("/issues/42/labels"))).toBe(true);

    // Contrast-breaking proposal must fail validation
    const failingProposal = buildProposal(system, {
      title: "Low-contrast primary color",
      rationale: "Testing automated WCAG guardrails on PR proposals.",
      author: "coding-agent",
      source: "coding-agent",
      operations: [
        {
          kind: "upsert_token",
          tier: "semantic",
          tokenPath: "color.primary",
          entry: {
            type: "color",
            value: { light: "{palette.zinc.100}", dark: "{palette.zinc.50}" },
            description: "Intentionally broken contrast",
          },
        },
      ],
    });

    expect(failingProposal.validation.valid).toBe(false);
    expect(failingProposal.validation.errors.some((e) => e.code === "CONTRAST_FAILURE")).toBe(true);
  });

  it("computes cross-platform parity matrix, guidelines search, and gap reports", async () => {
    const system = await loadDesignSystem(STARTER_DIR);
    const parity = getParityMatrix(system);
    const dialogRow = parity.find((r) => r.componentId === "dialog");

    expect(dialogRow?.platforms["web"]?.status).toBe("stable");
    expect(dialogRow?.platforms["android"]?.status).toBe("planned");

    const guidelines = searchGuidelines(system, { query: "destructive", platform: "ios" });
    expect(guidelines.patterns.some((p) => p.id === "destructive-actions")).toBe(true);

    const gap = buildGapReport(system, {
      title: "Need compact tertiary button for Android toolbar",
      platform: "android",
      componentId: "button",
      context: "Toolbar actions need a 32dp visual height with 48dp touch target.",
      workaround: "Wrapped Material TextButton locally.",
      reporter: "claude-code",
    });

    expect(gap.issueTitle).toContain("[System Gap][android]");
    expect(gap.labels).toContain("platform:android");
  });

  it("supports proposing new components, patterns, and ADRs and blocks invalid component token refs", async () => {
    const system = await loadDesignSystem(STARTER_DIR);

    const validSpecProposal = buildProposal(system, {
      title: "Add Toast component, notification pattern, and ADR",
      rationale: "Standardize non-blocking feedback across Web, iOS, and Android.",
      author: "design-agent",
      source: "figma-mcp",
      operations: [
        {
          kind: "upsert_component",
          component: {
            id: "tooltip",
            name: "Tooltip",
            category: "feedback",
            status: "proposed",
            version: "0.1.0",
            description: "Transient contextual hint on hover or focus.",
            anatomy: [{ part: "surface", description: "Floating toast container" }],
            variants: ["default", "destructive"],
            sizes: ["md"],
            states: ["open", "closed"],
            props: [],
            tokens: ["color.popover", "color.popover.foreground", "radius.card"],
            accessibility: {
              role: "status",
              minTouchTarget: {},
              keyboard: ["Escape dismisses"],
              screenReader: "Announce politely via aria-live='polite'.",
            },
            guidelines: { do: ["Keep messages under 12 words."], dont: [] },
            platformDivergences: [],
            platforms: {
              web: { status: "beta", version: "0.1.0", symbol: "Toast" },
            },
          },
        },
        {
          kind: "upsert_pattern",
          pattern: {
            id: "notifications",
            title: "Transient Notifications",
            category: "feedback",
            platforms: ["web", "ios", "android"],
            components: ["toast"],
            summary: "Use Toast for brief confirmations.",
            rules: ["Auto-dismiss after 4 seconds unless an Undo action is present."],
            platformNotes: {},
          },
        },
        {
          kind: "upsert_decision",
          decision: {
            id: "003-toast-duration",
            title: "Standardize Toast Auto-Dismiss Duration",
            status: "proposed",
            date: "2026-03-01",
            platforms: ["web", "ios", "android"],
            context: "Inconsistent toast durations across apps.",
            decision: "Default to 4s auto-dismiss; pause on hover/focus.",
            consequences: ["Consistent reading time across platforms."],
          },
        },
      ],
    });

    expect(validSpecProposal.validation.valid).toBe(true);
    expect(validSpecProposal.filePatches.map((p) => p.filePath)).toEqual([
      "components/tooltip.component.json",
      "patterns/notifications.pattern.json",
      "decisions/003-toast-duration.adr.json",
    ]);
    expect(validSpecProposal.prBody).toContain("## Spec & Guideline Changes");
    expect(validSpecProposal.prBody).toContain("`tooltip` (added)");

    // Invalid component referencing a non-existent token must fail validation
    const invalidCompProposal = buildProposal(system, {
      title: "Add broken component",
      rationale: "Testing token reference validation on component proposals.",
      author: "coding-agent",
      source: "coding-agent",
      operations: [
        {
          kind: "upsert_component",
          component: {
            ...system.components[0]!,
            id: "broken-widget",
            name: "Broken Widget",
            tokens: ["color.does.not.exist"],
          },
        },
      ],
    });

    expect(invalidCompProposal.validation.valid).toBe(false);
    expect(
      invalidCompProposal.validation.errors.some(
        (e) => e.code === "MISSING_COMPONENT_TOKEN",
      ),
    ).toBe(true);
  });

  it("scaffolds a fresh valid design system with initDesignSystem and guards non-empty directories", async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), "stele-init-"));
    try {
      const target = path.join(tmpDir, "acme-ds");
      const created = await initDesignSystem(target, {
        name: "Acme Design System",
        platforms: ["web", "ios", "macos", "windows", "figma"],
        themes: ["light", "dark"],
      });

      expect(created.configId).toBe("acme-design-system");
      expect(created.filesCreated).toContain("stele.config.json");

      const loaded = await loadDesignSystem(target);
      expect(loaded.validation.valid).toBe(true);
      expect(loaded.validation.errors).toHaveLength(0);
      expect(loaded.validation.warnings).toHaveLength(0);
      expect(loaded.config.platforms.map((p) => p.id)).toEqual([
        "web",
        "ios",
        "macos",
        "windows",
        "figma",
      ]);

      // Refuses overwrite without force
      await expect(initDesignSystem(target)).rejects.toThrow(/not empty/);

      // Succeeds with force: true
      const overwritten = await initDesignSystem(target, {
        name: "Acme Overwritten",
        force: true,
      });
      expect(overwritten.configId).toBe("acme-overwritten");
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });

  it("imports tokens from W3C DTCG, Figma Variables, and CSS custom properties", async () => {
    // 1. W3C DTCG
    const dtcg = parseDtcgTokens(
      JSON.stringify({
        color: {
          $type: "color",
          brand: {
            $value: "#2563EB",
            $description: "Primary brand blue",
            $extensions: { modes: { light: "#2563EB", dark: "#60A5FA" } },
          },
        },
        space: {
          $type: "dimension",
          lg: { $value: "24px" },
        },
      }),
    );
    expect(dtcg.tokens["color.brand"]).toEqual({
      type: "color",
      value: { light: "#2563EB", dark: "#60A5FA" },
      description: "Primary brand blue",
    });
    expect(dtcg.tokens["space.lg"]?.value).toBe(24);

    // 2. Figma Variables REST API shape
    const figma = parseFigmaVariables(
      JSON.stringify({
        meta: {
          variableCollections: {
            c1: {
              modes: [
                { modeId: "m1", name: "Light" },
                { modeId: "m2", name: "Dark" },
              ],
            },
          },
          variables: {
            v1: {
              name: "color/accent",
              resolvedType: "COLOR",
              valuesByMode: {
                m1: { r: 0, g: 0.4, b: 1, a: 1 },
                m2: { r: 0.2, g: 0.6, b: 1, a: 1 },
              },
            },
          },
        },
      }),
    );
    expect(figma.tokens["color.accent"]?.value).toEqual({
      light: "#0066FF",
      dark: "#3399FF",
    });

    // 3. CSS custom properties (:root + .dark)
    const css = parseCssVariables(`
      :root {
        --ds-color-info: #0284C7;
        --ds-space-xl: 32px;
      }
      .dark {
        --ds-color-info: #38BDF8;
      }
    `);
    expect(css.tokens["color.info"]?.value).toEqual({
      light: "#0284C7",
      dark: "#38BDF8",
    });
    expect(css.tokens["space.xl"]?.value).toBe(32);

    // End-to-end import into a freshly initialized system
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), "stele-import-"));
    try {
      const dsDir = path.join(tmpDir, "ds");
      await initDesignSystem(dsDir, { name: "Import Test DS" });
      const cssFile = path.join(tmpDir, "tokens.css");
      await writeFile(
        cssFile,
        `:root { --ds-color-info: #0284C7; }\n.dark { --ds-color-info: #38BDF8; }\n`,
        "utf8",
      );

      const res = await importTokensIntoSystem(dsDir, {
        format: "css",
        sourceFile: cssFile,
        tier: "semantic",
      });
      expect(res.written).toBe(true);
      expect(res.importedCount).toBe(1);
      expect(res.validation.valid).toBe(true);

      const reloaded = await loadDesignSystem(dsDir);
      expect(reloaded.tokens.some((t) => t.path === "color.info")).toBe(true);
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });

  it("loads and compiles the second sample system (systems/ember) with 3 themes and zero starter leakage", async () => {
    const emberDir = path.resolve(STARTER_DIR, "..", "ember");
    const ember = await loadDesignSystem(emberDir);
    expect(ember.config.id).toBe("ember-editorial");
    expect(ember.config.themes).toEqual(["light", "dark", "high-contrast"]);
    expect(ember.validation.valid).toBe(true);
    expect(ember.validation.errors).toHaveLength(0);
    expect(ember.contrastChecks).toHaveLength(9); // 3 pairs x 3 themes
    expect(ember.contrastChecks.every((c) => c.passes)).toBe(true);

    const artifacts = emitPlatformArtifacts(ember);
    expect(artifacts.map((a) => a.path)).toEqual([
      "web/tokens.css",
      "web/tokens.ts",
      "ios/SteleTokens.swift",
      "android/SteleTokens.kt",
      "figma/figma-variables.json",
    ]);
    const css = artifacts.find((a) => a.path === "web/tokens.css")!.content;
    expect(css).toContain("--ember-color-primary");
    expect(css).toContain('[data-theme="high-contrast"]');
    expect(css).not.toContain("--ds-");
  });

  it("enforces schema invariants, cross-file theme/platform/contrast checks, and exports JSON Schemas", async () => {
    const starter = await loadDesignSystem(STARTER_DIR);

    // 1. Duplicate themes & invalid semver rejected by SteleConfigSchema
    expect(() =>
      SteleConfigSchema.parse({
        ...starter.config,
        themes: ["light", "light"],
      }),
    ).toThrow(/unique/i);
    expect(() =>
      SteleConfigSchema.parse({
        ...starter.config,
        version: "v1.0.0",
      }),
    ).toThrow(/semantic version/i);

    // 2. Empty theme map and malformed token paths rejected by TokenFileSchema
    expect(() =>
      TokenFileSchema.parse({
        tier: "semantic",
        tokens: {
          "color.empty": { type: "color", value: {}, description: "" },
        },
      }),
    ).toThrow(/at least one theme/i);
    expect(() =>
      TokenFileSchema.parse({
        tier: "semantic",
        tokens: {
          "color..bad": { type: "color", value: "#000000", description: "" },
        },
      }),
    ).toThrow(/dot-separated/i);

    // 3. Cross-file UNKNOWN_THEME, UNKNOWN_PLATFORM, and BROKEN_CONTRAST_REF
    const badSnap = buildDesignSystemFromData({
      rootDir: "/virtual",
      config: {
        ...starter.config,
        contrastPairs: [
          {
            name: "Typo ref",
            foreground: "color.does.not.exist",
            background: "color.background",
            minRatio: 4.5,
          },
        ],
      },
      tokenFiles: [
        {
          file: "tokens/semantic.tokens.json",
          data: {
            tier: "semantic",
            description: "",
            tokens: {
              "color.background": {
                type: "color",
                value: { light: "#FFFFFF", drak: "#000000" },
                description: "",
              },
            },
          },
        },
      ],
      components: [
        {
          ...starter.components[0]!,
          tokens: ["color.background"],
          platforms: {
            webb: { status: "stable", version: "1.0.0", symbol: "Btn" },
          },
        },
      ],
      patterns: [],
      decisions: [],
    });

    const codes = badSnap.validation.errors.map((e) => e.code);
    expect(codes).toContain("UNKNOWN_THEME");
    expect(codes).toContain("UNKNOWN_PLATFORM");
    expect(codes).toContain("BROKEN_CONTRAST_REF");

    // 4. JSON Schema export covers all 5 core schema files
    const jsonSchemas = generateJsonSchemas();
    expect(jsonSchemas.map((s) => s.fileName)).toEqual([
      "config.v1.json",
      "tokens.v1.json",
      "component.v1.json",
      "pattern.v1.json",
      "decision.v1.json",
    ]);
    for (const item of jsonSchemas) {
      expect(item.schema.$schema).toBeDefined();
    }
  });
});
