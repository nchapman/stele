import type {
  PlatformConfig,
  TokenEntry,
  TokenPrimitiveValue,
  TokenTier,
} from "./schemas.js";

export interface RawTokenRecord {
  path: string;
  tier: TokenTier;
  file: string;
  entry: TokenEntry;
}

export interface ResolvedToken {
  path: string;
  tier: TokenTier;
  type: TokenEntry["type"];
  description: string;
  deprecated?: TokenEntry["deprecated"];
  rawByTheme: Record<string, TokenPrimitiveValue>;
  resolvedByTheme: Record<string, TokenPrimitiveValue>;
  aliasChainByTheme: Record<string, string[]>;
  nativeSymbols: Record<string, string>;
}

const ALIAS_PATTERN = /^\{([a-zA-Z0-9._-]+)\}$/;

export function extractAliasTarget(value: TokenPrimitiveValue): string | null {
  if (typeof value !== "string") return null;
  const match = ALIAS_PATTERN.exec(value.trim());
  return match?.[1] ?? null;
}

function getRawThemeValue(
  entry: TokenEntry,
  theme: string,
  defaultTheme: string,
): TokenPrimitiveValue | undefined {
  if (typeof entry.value === "string" || typeof entry.value === "number") {
    return entry.value;
  }
  return entry.value[theme] ?? entry.value[defaultTheme] ?? Object.values(entry.value)[0];
}

function toCamelCase(segments: string[]): string {
  return segments
    .map((segment, index) => {
      const cleaned = segment.replace(/[^a-zA-Z0-9]/g, "");
      if (!cleaned) return "";
      if (index === 0) return cleaned.charAt(0).toLowerCase() + cleaned.slice(1);
      return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    })
    .join("");
}

function toPascalCase(segments: string[]): string {
  return segments
    .map((segment) => {
      const cleaned = segment.replace(/[^a-zA-Z0-9]/g, "");
      if (!cleaned) return "";
      return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    })
    .join("");
}

export function formatNativeTokenSymbol(
  tokenPath: string,
  platform: PlatformConfig,
): string {
  const segments = tokenPath.split(".");
  switch (platform.id) {
    case "web": {
      const prefix = platform.tokenPrefix || "--ds-";
      return `var(${prefix}${segments.join("-")})`;
    }
    case "ios":
    case "macos": {
      const prefix = platform.tokenPrefix || "DS";
      const [group, ...rest] = segments;
      const enumName = `${prefix}${toPascalCase([group ?? "Token"])}`;
      return `${enumName}.${toCamelCase(rest.length > 0 ? rest : [group ?? "value"])}`;
    }
    case "android": {
      const prefix = platform.tokenPrefix || "Ds";
      const [group, ...rest] = segments;
      const objName = `${prefix}${toPascalCase([group ?? "Token"])}`;
      return `${objName}.${toCamelCase(rest.length > 0 ? rest : [group ?? "value"])}`;
    }
    case "windows": {
      const prefix = platform.tokenPrefix || "Ds";
      return `${toPascalCase([prefix])}${toPascalCase(segments)}`;
    }
    case "figma": {
      return segments.join("/");
    }
    default: {
      const prefix = platform.tokenPrefix || "";
      return `${prefix}${toCamelCase(segments)}`;
    }
  }
}

export interface TokenResolutionResult {
  tokens: ResolvedToken[];
  tokenMap: Map<string, ResolvedToken>;
  errors: string[];
}

export function resolveAllTokens(
  rawTokens: Map<string, RawTokenRecord>,
  themes: string[],
  defaultTheme: string,
  platforms: PlatformConfig[],
): TokenResolutionResult {
  const errors: string[] = [];
  const tokens: ResolvedToken[] = [];
  const tokenMap = new Map<string, ResolvedToken>();

  function resolveOne(
    tokenPath: string,
    theme: string,
    visited: Set<string>,
  ): { value: TokenPrimitiveValue; chain: string[] } {
    const record = rawTokens.get(tokenPath);
    if (!record) {
      throw new Error(`Broken token alias: "${tokenPath}" does not exist`);
    }
    const rawValue = getRawThemeValue(record.entry, theme, defaultTheme);
    if (rawValue === undefined) {
      throw new Error(`Token "${tokenPath}" has no value for theme "${theme}"`);
    }
    const aliasTarget = extractAliasTarget(rawValue);
    if (!aliasTarget) {
      return { value: rawValue, chain: [tokenPath] };
    }
    if (visited.has(aliasTarget)) {
      throw new Error(
        `Circular token alias detected: ${[...visited, aliasTarget].join(" -> ")}`,
      );
    }
    const nextVisited = new Set(visited);
    nextVisited.add(aliasTarget);
    const resolved = resolveOne(aliasTarget, theme, nextVisited);
    return {
      value: resolved.value,
      chain: [tokenPath, ...resolved.chain],
    };
  }

  const sortedRecords = [...rawTokens.values()].sort((a, b) =>
    a.path.localeCompare(b.path),
  );

  for (const record of sortedRecords) {
    const rawByTheme: Record<string, TokenPrimitiveValue> = {};
    const resolvedByTheme: Record<string, TokenPrimitiveValue> = {};
    const aliasChainByTheme: Record<string, string[]> = {};

    for (const theme of themes) {
      const rawVal = getRawThemeValue(record.entry, theme, defaultTheme);
      if (rawVal !== undefined) {
        rawByTheme[theme] = rawVal;
      }
      try {
        const res = resolveOne(record.path, theme, new Set([record.path]));
        resolvedByTheme[theme] = res.value;
        aliasChainByTheme[theme] = res.chain;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        errors.push(`[${record.path} @ ${theme}] ${message}`);
        resolvedByTheme[theme] = rawVal ?? "<unresolved>";
        aliasChainByTheme[theme] = [record.path];
      }
    }

    const nativeSymbols: Record<string, string> = {};
    for (const platform of platforms) {
      nativeSymbols[platform.id] = formatNativeTokenSymbol(record.path, platform);
    }

    const resolvedToken: ResolvedToken = {
      path: record.path,
      tier: record.tier,
      type: record.entry.type,
      description: record.entry.description,
      deprecated: record.entry.deprecated,
      rawByTheme,
      resolvedByTheme,
      aliasChainByTheme,
      nativeSymbols,
    };

    tokens.push(resolvedToken);
    tokenMap.set(record.path, resolvedToken);
  }

  return { tokens, tokenMap, errors };
}
