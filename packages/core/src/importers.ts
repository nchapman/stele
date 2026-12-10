import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildDesignSystemFromData, loadDesignSystem } from "./loader.js";
import type { TokenEntry, TokenFile, TokenTier, TokenType } from "./schemas.js";

export type ImportFormat = "dtcg" | "figma" | "css";

export interface ImportedTokenResult {
  format: ImportFormat;
  tokens: Record<string, TokenEntry>;
  warnings: string[];
}

export interface ImportIntoSystemOptions {
  format: ImportFormat;
  sourceFile: string;
  tier?: TokenTier;
  dryRun?: boolean;
}

export interface ImportIntoSystemResult {
  format: ImportFormat;
  tier: TokenTier;
  targetFile: string;
  importedCount: number;
  warnings: string[];
  validation: ReturnType<typeof buildDesignSystemFromData>["validation"];
  written: boolean;
}

function normalizeTokenType(raw?: string): TokenType {
  switch ((raw ?? "").toLowerCase()) {
    case "color":
      return "color";
    case "dimension":
    case "spacing":
    case "borderradius":
    case "fontsize":
      return "dimension";
    case "number":
    case "float":
      return "number";
    case "duration":
      return "duration";
    case "fontfamily":
      return "fontFamily";
    case "fontweight":
      return "fontWeight";
    default:
      return "string";
  }
}

function coercePrimitiveValue(
  value: unknown,
  type: TokenType,
): string | number {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      return trimmed;
    }
    if (type === "dimension") {
      const pxMatch = /^(-?\d+(?:\.\d+)?)px$/i.exec(trimmed);
      if (pxMatch) return Number(pxMatch[1]);
      const remMatch = /^(-?\d+(?:\.\d+)?)rem$/i.exec(trimmed);
      if (remMatch) return Number(remMatch[1]) * 16;
      const numMatch = /^-?\d+(?:\.\d+)?$/.exec(trimmed);
      if (numMatch) return Number(trimmed);
    }
    if (type === "number" || type === "fontWeight") {
      const num = Number(trimmed);
      if (!Number.isNaN(num)) return num;
    }
    return trimmed;
  }
  return String(value);
}

function inferTypeFromValue(val: string): TokenType {
  if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(val)) return "color";
  if (/^-?\d+(?:\.\d+)?(px|rem|pt|dp)$/i.test(val)) return "dimension";
  if (/^\d+(?:\.\d+)?(ms|s)$/i.test(val)) return "duration";
  if (/^-?\d+(?:\.\d+)?$/.test(val)) return "number";
  return "string";
}

function rgbaToHex(rgba: {
  r: number;
  g: number;
  b: number;
  a?: number;
}): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n * 255)));
  const hex = (n: number) => clamp(n).toString(16).padStart(2, "0");
  const base = `#${hex(rgba.r)}${hex(rgba.g)}${hex(rgba.b)}`.toUpperCase();
  if (typeof rgba.a === "number" && rgba.a < 1) {
    return `${base}${hex(rgba.a).toUpperCase()}`;
  }
  return base;
}

/**
 * Parse a W3C Design Tokens Community Group (DTCG) JSON document into flat Stele tokens.
 */
export function parseDtcgTokens(rawJson: string): ImportedTokenResult {
  const parsed = JSON.parse(rawJson) as Record<string, unknown>;
  const tokens: Record<string, TokenEntry> = {};
  const warnings: string[] = [];

  function walk(
    node: Record<string, unknown>,
    prefix: string[],
    inheritedType?: string,
  ) {
    const groupType =
      typeof node.$type === "string" ? node.$type : inheritedType;

    if ("$value" in node) {
      const tokenPath = prefix.join(".");
      if (!tokenPath) return;
      const type = normalizeTokenType(groupType);
      const description =
        typeof node.$description === "string" ? node.$description : "";

      const extensions = node.$extensions as
        | { modes?: Record<string, unknown> }
        | undefined;
      if (extensions?.modes && typeof extensions.modes === "object") {
        const modeMap: Record<string, string | number> = {};
        for (const [mode, modeVal] of Object.entries(extensions.modes)) {
          modeMap[mode.toLowerCase()] = coercePrimitiveValue(modeVal, type);
        }
        tokens[tokenPath] = { type, value: modeMap, description };
      } else {
        tokens[tokenPath] = {
          type,
          value: coercePrimitiveValue(node.$value, type),
          description,
        };
      }
      return;
    }

    for (const [key, child] of Object.entries(node)) {
      if (key.startsWith("$")) continue;
      if (child && typeof child === "object" && !Array.isArray(child)) {
        walk(child as Record<string, unknown>, [...prefix, key], groupType);
      }
    }
  }

  walk(parsed, []);
  return { format: "dtcg", tokens, warnings };
}

/**
 * Parse Figma Variables JSON (either Stele's Figma export shape or Figma REST API `meta.variables` shape).
 */
export function parseFigmaVariables(rawJson: string): ImportedTokenResult {
  const parsed = JSON.parse(rawJson) as Record<string, unknown>;
  const tokens: Record<string, TokenEntry> = {};
  const warnings: string[] = [];

  const normalizeName = (name: string) =>
    name
      .trim()
      .replace(/\s*\/\s*/g, ".")
      .replace(/\s+/g, "-")
      .toLowerCase();

  // Shape A: Stele / simplified collections array
  if (Array.isArray(parsed.collections)) {
    for (const col of parsed.collections as Array<{
      variables?: Array<{
        name: string;
        type?: string;
        description?: string;
        valuesByMode?: Record<string, unknown>;
      }>;
    }>) {
      for (const variable of col.variables ?? []) {
        const tokenPath = normalizeName(variable.name);
        const type = normalizeTokenType(variable.type);
        const byMode = variable.valuesByMode ?? {};
        const entries = Object.entries(byMode);
        if (entries.length === 0) continue;

        if (entries.length === 1) {
          tokens[tokenPath] = {
            type,
            value: coercePrimitiveValue(entries[0]![1], type),
            description: variable.description ?? "",
          };
        } else {
          const modeMap: Record<string, string | number> = {};
          for (const [mode, val] of entries) {
            modeMap[mode.toLowerCase()] = coercePrimitiveValue(val, type);
          }
          tokens[tokenPath] = {
            type,
            value: modeMap,
            description: variable.description ?? "",
          };
        }
      }
    }
    return { format: "figma", tokens, warnings };
  }

  // Shape B: Figma REST API (`meta.variables` + `meta.variableCollections`)
  const meta = (parsed.meta ?? parsed) as {
    variables?: Record<
      string,
      {
        name: string;
        resolvedType?: string;
        description?: string;
        variableCollectionId?: string;
        valuesByMode?: Record<string, unknown>;
      }
    >;
    variableCollections?: Record<
      string,
      { modes?: Array<{ modeId: string; name: string }> }
    >;
  };

  if (meta.variables && typeof meta.variables === "object") {
    const modeIdToName = new Map<string, string>();
    for (const col of Object.values(meta.variableCollections ?? {})) {
      for (const m of col.modes ?? []) {
        modeIdToName.set(m.modeId, m.name.toLowerCase());
      }
    }

    for (const variable of Object.values(meta.variables)) {
      const tokenPath = normalizeName(variable.name);
      const type = normalizeTokenType(variable.resolvedType);
      const byMode = variable.valuesByMode ?? {};
      const entries = Object.entries(byMode);
      if (entries.length === 0) continue;

      const convertVal = (raw: unknown): string | number => {
        if (
          raw &&
          typeof raw === "object" &&
          "r" in raw &&
          "g" in raw &&
          "b" in raw
        ) {
          return rgbaToHex(raw as { r: number; g: number; b: number; a?: number });
        }
        return coercePrimitiveValue(raw, type);
      };

      if (entries.length === 1) {
        tokens[tokenPath] = {
          type,
          value: convertVal(entries[0]![1]),
          description: variable.description ?? "",
        };
      } else {
        const modeMap: Record<string, string | number> = {};
        for (const [modeId, val] of entries) {
          const modeName = modeIdToName.get(modeId) ?? modeId.toLowerCase();
          modeMap[modeName] = convertVal(val);
        }
        tokens[tokenPath] = {
          type,
          value: modeMap,
          description: variable.description ?? "",
        };
      }
    }
    return { format: "figma", tokens, warnings };
  }

  warnings.push("No recognizable Figma variables structure found in JSON.");
  return { format: "figma", tokens, warnings };
}

/**
 * Parse CSS custom properties (`:root { --foo: #fff; }` and `.dark` / `[data-theme="dark"]`).
 */
export function parseCssVariables(rawCss: string): ImportedTokenResult {
  const tokens: Record<string, TokenEntry> = {};
  const warnings: string[] = [];

  // Strip CSS block comments
  const cleaned = rawCss.replace(/\/\*[\s\S]*?\*\//g, "");
  const blockRegex = /([^{}]+)\{([^{}]+)\}/g;
  const byToken = new Map<string, Record<string, string>>();

  let match: RegExpExecArray | null;
  while ((match = blockRegex.exec(cleaned)) !== null) {
    const selector = match[1]!.trim();
    const body = match[2]!;
    let theme = "light";
    if (/\.dark\b|data-theme=["']?dark["']?/i.test(selector)) {
      theme = "dark";
    } else if (!/:root\b|html\b|data-theme=["']?light["']?/i.test(selector)) {
      continue;
    }

    const declRegex = /--([a-zA-Z0-9_-]+)\s*:\s*([^;]+);/g;
    let decl: RegExpExecArray | null;
    while ((decl = declRegex.exec(body)) !== null) {
      const rawName = decl[1]!.replace(/^ds-/, "");
      const tokenPath = rawName.replace(/-/g, ".").toLowerCase();
      const rawVal = decl[2]!.trim();
      const existing = byToken.get(tokenPath) ?? {};
      existing[theme] = rawVal;
      byToken.set(tokenPath, existing);
    }
  }

  for (const [tokenPath, themeVals] of byToken.entries()) {
    const themes = Object.keys(themeVals);
    const sample = themeVals[themes[0]!]!;
    const type = inferTypeFromValue(sample);
    if (themes.length === 1 && themes[0] === "light") {
      tokens[tokenPath] = {
        type,
        value: coercePrimitiveValue(sample, type),
        description: "",
      };
    } else {
      const modeMap: Record<string, string | number> = {};
      for (const [theme, val] of Object.entries(themeVals)) {
        modeMap[theme] = coercePrimitiveValue(val, type);
      }
      tokens[tokenPath] = { type, value: modeMap, description: "" };
    }
  }

  return { format: "css", tokens, warnings };
}

export function parseTokensFromSource(
  format: ImportFormat,
  content: string,
): ImportedTokenResult {
  switch (format) {
    case "dtcg":
      return parseDtcgTokens(content);
    case "figma":
      return parseFigmaVariables(content);
    case "css":
      return parseCssVariables(content);
  }
}

export async function importTokensIntoSystem(
  systemDir: string,
  options: ImportIntoSystemOptions,
): Promise<ImportIntoSystemResult> {
  const tier: TokenTier = options.tier ?? "semantic";
  const raw = await readFile(path.resolve(options.sourceFile), "utf8");
  const imported = parseTokensFromSource(options.format, raw);

  const system = await loadDesignSystem(systemDir);
  const nextTokenFiles = system.tokenFiles.map((tf) => ({
    file: tf.file,
    data: structuredClone(tf.data),
  }));

  let target = nextTokenFiles.find((tf) => tf.data.tier === tier);
  if (!target) {
    const file = `tokens/${tier}.tokens.json`;
    const data: TokenFile = {
      tier,
      description: `Imported ${tier} tokens (${options.format})`,
      tokens: {},
    };
    target = { file, data };
    nextTokenFiles.push(target);
  }

  for (const [tokenPath, entry] of Object.entries(imported.tokens)) {
    target.data.tokens[tokenPath] = entry;
  }

  const nextSnapshot = buildDesignSystemFromData({
    rootDir: system.rootDir,
    config: system.config,
    tokenFiles: nextTokenFiles,
    componentFiles: system.componentFiles,
    patternFiles: system.patternFiles,
    decisionFiles: system.decisionFiles,
    components: system.components,
    patterns: system.patterns,
    decisions: system.decisions,
  });

  const shouldWrite = !options.dryRun && nextSnapshot.validation.valid;
  if (shouldWrite) {
    const dest = path.join(system.rootDir, target.file);
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, JSON.stringify(target.data, null, 2) + "\n", "utf8");
  }

  return {
    format: options.format,
    tier,
    targetFile: target.file,
    importedCount: Object.keys(imported.tokens).length,
    warnings: imported.warnings,
    validation: nextSnapshot.validation,
    written: shouldWrite,
  };
}
