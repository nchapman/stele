import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import {
  evaluateContrastPairs,
  type ContrastCheckResult,
} from "./contrast.js";
import {
  resolveAllTokens,
  type RawTokenRecord,
  type ResolvedToken,
} from "./resolver.js";
import {
  ComponentSpecSchema,
  DecisionSpecSchema,
  PatternSpecSchema,
  SteleConfigSchema,
  TokenFileSchema,
  type ComponentSpec,
  type DecisionSpec,
  type PatternSpec,
  type PlatformParityStatus,
  type SteleConfig,
  type TokenFile,
  type TokenTier,
} from "./schemas.js";

export interface DesignSystemSnapshot {
  rootDir: string;
  config: SteleConfig;
  tokenFiles: Array<{ file: string; data: TokenFile }>;
  componentFiles: Record<string, string>;
  patternFiles: Record<string, string>;
  decisionFiles: Record<string, string>;
  tokens: ResolvedToken[];
  tokenMap: Map<string, ResolvedToken>;
  components: ComponentSpec[];
  patterns: PatternSpec[];
  decisions: DecisionSpec[];
  contrastChecks: ContrastCheckResult[];
  validation: ValidationReport;
}

export interface ValidationIssue {
  severity: "error" | "warning";
  code: string;
  message: string;
  subject?: string;
}

export interface ValidationReport {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

export interface ParityMatrixRow {
  componentId: string;
  componentName: string;
  category: string;
  canonicalVersion: string;
  platforms: Record<
    string,
    {
      status: PlatformParityStatus;
      version: string;
      symbol?: string;
      behindCanonical: boolean;
    }
  >;
}

async function readJsonFile(filePath: string): Promise<unknown> {
  const raw = await readFile(filePath, "utf8");
  return JSON.parse(raw) as unknown;
}

async function listJsonFiles(dirPath: string): Promise<string[]> {
  try {
    const entries = await readdir(dirPath, { withFileTypes: true });
    return entries
      .filter((e) => e.isFile() && e.name.endsWith(".json"))
      .map((e) => path.join(dirPath, e.name))
      .sort();
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }
    throw err;
  }
}

function compareSemver(a: string, b: string): number {
  const parse = (v: string) => {
    const [core = "0.0.0", pre] = v.split("+")[0]!.split("-", 2);
    const nums = core.split(".").map((n) => parseInt(n, 10) || 0);
    return { nums, pre: pre ?? null };
  };
  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.nums.length, pb.nums.length, 3);
  for (let i = 0; i < len; i++) {
    const da = pa.nums[i] ?? 0;
    const db = pb.nums[i] ?? 0;
    if (da !== db) return da < db ? -1 : 1;
  }
  if (pa.pre === pb.pre) return 0;
  if (pa.pre === null) return 1; // release > prerelease
  if (pb.pre === null) return -1;
  return pa.pre < pb.pre ? -1 : 1;
}

export function buildDesignSystemFromData(input: {
  rootDir: string;
  config: SteleConfig;
  tokenFiles: Array<{ file: string; data: TokenFile }>;
  componentFiles?: Record<string, string>;
  patternFiles?: Record<string, string>;
  decisionFiles?: Record<string, string>;
  components: ComponentSpec[];
  patterns: PatternSpec[];
  decisions: DecisionSpec[];
}): DesignSystemSnapshot {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const rawTokens = new Map<string, RawTokenRecord>();

  const configuredThemes = new Set(input.config.themes);
  const configuredPlatforms = new Set(input.config.platforms.map((p) => p.id));

  for (const tf of input.tokenFiles) {
    for (const [tokenPath, entry] of Object.entries(tf.data.tokens)) {
      if (rawTokens.has(tokenPath)) {
        errors.push({
          severity: "error",
          code: "DUPLICATE_TOKEN",
          subject: tokenPath,
          message: `Token "${tokenPath}" is defined multiple times (duplicate in ${tf.file})`,
        });
      }
      if (typeof entry.value === "object" && entry.value !== null) {
        for (const themeKey of Object.keys(entry.value)) {
          if (!configuredThemes.has(themeKey)) {
            errors.push({
              severity: "error",
              code: "UNKNOWN_THEME",
              subject: tokenPath,
              message: `Token "${tokenPath}" defines unknown theme "${themeKey}" (configured themes: ${input.config.themes.join(", ")})`,
            });
          }
        }
      }
      rawTokens.set(tokenPath, {
        path: tokenPath,
        tier: tf.data.tier,
        file: tf.file,
        entry,
      });
    }
  }

  const { tokens, tokenMap, errors: resolutionErrors } = resolveAllTokens(
    rawTokens,
    input.config.themes,
    input.config.defaultTheme,
    input.config.platforms,
  );

  for (const err of resolutionErrors) {
    errors.push({
      severity: "error",
      code: "TOKEN_RESOLUTION",
      message: err,
    });
  }

  for (const token of tokens) {
    if (token.deprecated?.replacement && !tokenMap.has(token.deprecated.replacement)) {
      warnings.push({
        severity: "warning",
        code: "BROKEN_DEPRECATION_REPLACEMENT",
        subject: token.path,
        message: `Deprecated token "${token.path}" references unknown replacement "${token.deprecated.replacement}"`,
      });
    }
  }

  const validContrastPairs = [];
  for (const pair of input.config.contrastPairs) {
    const fg = tokenMap.get(pair.foreground);
    const bg = tokenMap.get(pair.background);
    if (!fg || fg.type !== "color") {
      errors.push({
        severity: "error",
        code: "BROKEN_CONTRAST_REF",
        subject: pair.foreground,
        message: `Contrast pair "${pair.name}" references ${!fg ? "unknown" : `non-color (${fg.type})`} foreground token "${pair.foreground}"`,
      });
    }
    if (!bg || bg.type !== "color") {
      errors.push({
        severity: "error",
        code: "BROKEN_CONTRAST_REF",
        subject: pair.background,
        message: `Contrast pair "${pair.name}" references ${!bg ? "unknown" : `non-color (${bg.type})`} background token "${pair.background}"`,
      });
    }
    if (fg?.type === "color" && bg?.type === "color") {
      validContrastPairs.push(pair);
    }
  }

  const contrastChecks = evaluateContrastPairs(
    validContrastPairs,
    input.config.themes,
    (tokenPath, theme) => {
      const val = tokenMap.get(tokenPath)?.resolvedByTheme[theme];
      return typeof val === "string" ? val : undefined;
    },
  );

  for (const check of contrastChecks) {
    if (!check.passes) {
      errors.push({
        severity: "error",
        code: "CONTRAST_FAILURE",
        subject: `${check.pair.foreground} / ${check.pair.background}`,
        message: `Contrast check "${check.pair.name}" failed in ${check.theme} theme: ${check.ratio}:1 < ${check.pair.minRatio}:1 (${check.foregroundValue} on ${check.backgroundValue})`,
      });
    }
  }

  const seenComponentIds = new Set<string>();
  for (const component of input.components) {
    if (seenComponentIds.has(component.id)) {
      errors.push({
        severity: "error",
        code: "DUPLICATE_COMPONENT",
        subject: component.id,
        message: `Component id "${component.id}" is defined multiple times`,
      });
    }
    seenComponentIds.add(component.id);

    for (const tokenRef of component.tokens) {
      const resolved = tokenMap.get(tokenRef);
      if (!resolved) {
        errors.push({
          severity: "error",
          code: "MISSING_COMPONENT_TOKEN",
          subject: component.id,
          message: `Component "${component.id}" references unknown token "${tokenRef}"`,
        });
      } else if (resolved.deprecated) {
        warnings.push({
          severity: "warning",
          code: "DEPRECATED_COMPONENT_TOKEN",
          subject: component.id,
          message: `Component "${component.id}" references deprecated token "${tokenRef}" (replacement: ${resolved.deprecated.replacement ?? "none"})`,
        });
      }
    }

    for (const platformId of Object.keys(component.platforms)) {
      if (!configuredPlatforms.has(platformId)) {
        errors.push({
          severity: "error",
          code: "UNKNOWN_PLATFORM",
          subject: component.id,
          message: `Component "${component.id}" defines binding for unknown platform "${platformId}"`,
        });
      }
    }

    for (const div of component.platformDivergences) {
      if (!configuredPlatforms.has(div.platform)) {
        errors.push({
          severity: "error",
          code: "UNKNOWN_PLATFORM",
          subject: component.id,
          message: `Component "${component.id}" defines platformDivergence for unknown platform "${div.platform}"`,
        });
      }
    }

    for (const platform of input.config.platforms) {
      const binding = component.platforms[platform.id];
      if (!binding) {
        warnings.push({
          severity: "warning",
          code: "MISSING_PLATFORM_BINDING",
          subject: component.id,
          message: `Component "${component.id}" has no binding defined for platform "${platform.id}"`,
        });
      }
    }
  }

  const componentIds = new Set(input.components.map((c) => c.id));
  for (const pattern of input.patterns) {
    for (const platformId of pattern.platforms) {
      if (!configuredPlatforms.has(platformId)) {
        errors.push({
          severity: "error",
          code: "UNKNOWN_PLATFORM",
          subject: pattern.id,
          message: `Pattern "${pattern.id}" references unknown platform "${platformId}"`,
        });
      }
    }
    for (const platformId of Object.keys(pattern.platformNotes)) {
      if (!configuredPlatforms.has(platformId)) {
        errors.push({
          severity: "error",
          code: "UNKNOWN_PLATFORM",
          subject: pattern.id,
          message: `Pattern "${pattern.id}" has platformNotes for unknown platform "${platformId}"`,
        });
      }
    }
    for (const compId of pattern.components) {
      if (!componentIds.has(compId)) {
        warnings.push({
          severity: "warning",
          code: "UNKNOWN_PATTERN_COMPONENT",
          subject: pattern.id,
          message: `Pattern "${pattern.id}" references unknown component "${compId}"`,
        });
      }
    }
  }

  const componentFiles: Record<string, string> = { ...(input.componentFiles ?? {}) };
  for (const c of input.components) {
    componentFiles[c.id] ??= `components/${c.id}.component.json`;
  }
  const patternFiles: Record<string, string> = { ...(input.patternFiles ?? {}) };
  for (const p of input.patterns) {
    patternFiles[p.id] ??= `patterns/${p.id}.pattern.json`;
  }
  const decisionFiles: Record<string, string> = { ...(input.decisionFiles ?? {}) };
  for (const d of input.decisions) {
    decisionFiles[d.id] ??= `decisions/${d.id}.adr.json`;
  }

  return {
    rootDir: input.rootDir,
    config: input.config,
    tokenFiles: input.tokenFiles,
    componentFiles,
    patternFiles,
    decisionFiles,
    tokens,
    tokenMap,
    components: [...input.components].sort((a, b) => a.name.localeCompare(b.name)),
    patterns: [...input.patterns].sort((a, b) => a.title.localeCompare(b.title)),
    decisions: [...input.decisions].sort((a, b) => a.id.localeCompare(b.id)),
    contrastChecks,
    validation: {
      valid: errors.length === 0,
      errors,
      warnings,
    },
  };
}

export async function loadDesignSystem(
  rootDir: string,
): Promise<DesignSystemSnapshot> {
  const resolvedRoot = path.resolve(rootDir);
  const configRaw = await readJsonFile(path.join(resolvedRoot, "stele.config.json"));
  const config = SteleConfigSchema.parse(configRaw);

  const tokenFilePaths = await listJsonFiles(path.join(resolvedRoot, "tokens"));
  const tokenFiles: Array<{ file: string; data: TokenFile }> = [];
  for (const filePath of tokenFilePaths) {
    const data = TokenFileSchema.parse(await readJsonFile(filePath));
    tokenFiles.push({
      file: path.relative(resolvedRoot, filePath).replaceAll(path.sep, "/"),
      data,
    });
  }

  const componentPaths = await listJsonFiles(path.join(resolvedRoot, "components"));
  const components: ComponentSpec[] = [];
  const componentFiles: Record<string, string> = {};
  for (const filePath of componentPaths) {
    const parsed = ComponentSpecSchema.parse(await readJsonFile(filePath));
    components.push(parsed);
    componentFiles[parsed.id] = path
      .relative(resolvedRoot, filePath)
      .replaceAll(path.sep, "/");
  }

  const patternPaths = await listJsonFiles(path.join(resolvedRoot, "patterns"));
  const patterns: PatternSpec[] = [];
  const patternFiles: Record<string, string> = {};
  for (const filePath of patternPaths) {
    const parsed = PatternSpecSchema.parse(await readJsonFile(filePath));
    patterns.push(parsed);
    patternFiles[parsed.id] = path
      .relative(resolvedRoot, filePath)
      .replaceAll(path.sep, "/");
  }

  const decisionPaths = await listJsonFiles(path.join(resolvedRoot, "decisions"));
  const decisions: DecisionSpec[] = [];
  const decisionFiles: Record<string, string> = {};
  for (const filePath of decisionPaths) {
    const parsed = DecisionSpecSchema.parse(await readJsonFile(filePath));
    decisions.push(parsed);
    decisionFiles[parsed.id] = path
      .relative(resolvedRoot, filePath)
      .replaceAll(path.sep, "/");
  }

  return buildDesignSystemFromData({
    rootDir: resolvedRoot,
    config,
    tokenFiles,
    componentFiles,
    patternFiles,
    decisionFiles,
    components,
    patterns,
    decisions,
  });
}

export interface TokenQueryOptions {
  platform?: string;
  theme?: string;
  tier?: TokenTier;
  type?: ResolvedToken["type"];
  query?: string;
  includeDeprecated?: boolean;
}

export interface PlatformTokenView {
  path: string;
  tier: TokenTier;
  type: ResolvedToken["type"];
  description: string;
  theme: string;
  rawValue: string | number;
  resolvedValue: string | number;
  aliasChain: string[];
  nativeSymbol?: string;
  deprecated?: ResolvedToken["deprecated"];
}

export function queryTokens(
  system: DesignSystemSnapshot,
  options: TokenQueryOptions = {},
): PlatformTokenView[] {
  const theme = options.theme ?? system.config.defaultTheme;
  if (!system.config.themes.includes(theme)) {
    throw new Error(
      `Unknown theme "${theme}". Valid themes: ${system.config.themes.join(", ")}`,
    );
  }
  const q = options.query?.trim().toLowerCase();

  return system.tokens
    .filter((token) => {
      if (!options.includeDeprecated && token.deprecated) return false;
      if (options.tier && token.tier !== options.tier) return false;
      if (options.type && token.type !== options.type) return false;
      if (q) {
        const haystack = `${token.path} ${token.description} ${token.type} ${Object.values(token.nativeSymbols).join(" ")}`.toLowerCase();
        return haystack.includes(q);
      }
      return true;
    })
    .map((token) => ({
      path: token.path,
      tier: token.tier,
      type: token.type,
      description: token.description,
      theme,
      rawValue: token.rawByTheme[theme] ?? "",
      resolvedValue: token.resolvedByTheme[theme] ?? "",
      aliasChain: token.aliasChainByTheme[theme] ?? [token.path],
      nativeSymbol: options.platform
        ? token.nativeSymbols[options.platform]
        : undefined,
      deprecated: token.deprecated,
    }));
}

export function getParityMatrix(
  system: DesignSystemSnapshot,
  componentId?: string,
): ParityMatrixRow[] {
  const filtered = componentId
    ? system.components.filter((c) => c.id === componentId)
    : system.components;

  return filtered.map((component) => {
    const platforms: ParityMatrixRow["platforms"] = {};
    for (const platform of system.config.platforms) {
      const binding = component.platforms[platform.id];
      if (!binding) {
        platforms[platform.id] = {
          status: "missing",
          version: "0.0.0",
          behindCanonical: true,
        };
      } else {
        platforms[platform.id] = {
          status: binding.status,
          version: binding.version,
          symbol: binding.symbol,
          behindCanonical:
            binding.status !== "planned" &&
            compareSemver(binding.version, component.version) < 0,
        };
      }
    }
    return {
      componentId: component.id,
      componentName: component.name,
      category: component.category,
      canonicalVersion: component.version,
      platforms,
    };
  });
}

export function searchGuidelines(
  system: DesignSystemSnapshot,
  options: { query?: string; platform?: string } = {},
): { patterns: PatternSpec[]; decisions: DecisionSpec[] } {
  const q = options.query?.trim().toLowerCase();
  const platform = options.platform?.trim().toLowerCase();

  const patterns = system.patterns.filter((p) => {
    if (platform && p.platforms.length > 0 && !p.platforms.includes(platform)) {
      return false;
    }
    if (!q) return true;
    const text = `${p.id} ${p.title} ${p.category} ${p.summary} ${p.rules.join(" ")} ${Object.values(p.platformNotes).join(" ")} ${p.components.join(" ")}`.toLowerCase();
    return text.includes(q);
  });

  const decisions = system.decisions.filter((d) => {
    if (platform && d.platforms.length > 0 && !d.platforms.includes(platform)) {
      return false;
    }
    if (!q) return true;
    const text = `${d.id} ${d.title} ${d.context} ${d.decision} ${d.consequences.join(" ")}`.toLowerCase();
    return text.includes(q);
  });

  return { patterns, decisions };
}

export function serializeSnapshotForApi(system: DesignSystemSnapshot) {
  return {
    config: system.config,
    tokens: system.tokens,
    components: system.components,
    patterns: system.patterns,
    decisions: system.decisions,
    contrastChecks: system.contrastChecks,
    parity: getParityMatrix(system),
    validation: system.validation,
  };
}
