import type { DesignSystemSnapshot } from "./loader.js";
import type { ResolvedToken } from "./resolver.js";
import { AuditInputSchema, type AuditInput } from "./schemas.js";

export interface AuditFinding {
  severity: "error" | "warning";
  rule: string;
  line: number;
  match: string;
  message: string;
  suggestion?: string;
}

export interface AuditResult {
  platform: string;
  passed: boolean;
  summary: {
    errors: number;
    warnings: number;
  };
  findings: AuditFinding[];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesTokenIdentifier(lineText: string, identifier: string): boolean {
  if (!identifier) return false;
  const pattern = new RegExp(
    `(?<![a-zA-Z0-9._-])${escapeRegExp(identifier)}(?![a-zA-Z0-9._-])`,
  );
  return pattern.test(lineText);
}

function normalizeHex(hex: string): string {
  const cleaned = hex.trim().toUpperCase();
  if (cleaned.length === 4) {
    return (
      "#" +
      cleaned[1]! +
      cleaned[1]! +
      cleaned[2]! +
      cleaned[2]! +
      cleaned[3]! +
      cleaned[3]!
    );
  }
  if (cleaned.length === 9) {
    return cleaned.slice(0, 7);
  }
  return cleaned;
}

function findSemanticMatchesByHex(
  system: DesignSystemSnapshot,
  hex: string,
): ResolvedToken[] {
  const normalized = normalizeHex(hex);
  return system.tokens.filter((token) => {
    if (token.tier !== "semantic" || token.type !== "color" || token.deprecated) {
      return false;
    }
    return Object.values(token.resolvedByTheme).some(
      (val) => typeof val === "string" && normalizeHex(val) === normalized,
    );
  });
}

export function auditSnippet(
  system: DesignSystemSnapshot,
  rawInput: AuditInput,
): AuditResult {
  const input = AuditInputSchema.parse(rawInput);
  const findings: AuditFinding[] = [];
  const lines = input.code.split(/\r?\n/);

  const deprecatedTokens = system.tokens.filter((t) => Boolean(t.deprecated));
  const primitiveTokens = system.tokens.filter((t) => t.tier === "primitive");

  for (let i = 0; i < lines.length; i++) {
    const lineText = lines[i] ?? "";
    const lineNum = i + 1;

    // 1. Flag raw hex color literals (#RGB, #RRGGBB, #RRGGBBAA) or Swift/Kotlin 0x[AA]RRGGBB literals.
    // Require a non-identifier / non-slash boundary before `#` to avoid matching URL fragments or CSS selectors like `href="#bad"`.
    const hexRegex =
      /(?<![a-zA-Z0-9_/=-])#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b|\b0x([0-9a-fA-F]{2})?([0-9a-fA-F]{6})\b/gi;
    let hexMatch: RegExpExecArray | null;
    while ((hexMatch = hexRegex.exec(lineText)) !== null) {
      const rawMatch = hexMatch[0];
      // Skip 3-char CSS ID/href patterns if directly preceded by `href="` or `id="`
      const beforeSlice = lineText.slice(Math.max(0, hexMatch.index - 8), hexMatch.index);
      if (hexMatch[1]?.length === 3 && /(?:href|id)\s*=\s*["']$/i.test(beforeSlice)) {
        continue;
      }
      const hexNormalized = hexMatch[1]
        ? normalizeHex(`#${hexMatch[1]}`)
        : normalizeHex(`#${hexMatch[3]}`);
      const matches = findSemanticMatchesByHex(system, hexNormalized);
      const topMatch = matches[0];
      const suggestion = topMatch
        ? `Use semantic token "${topMatch.path}" (${topMatch.nativeSymbols[input.platform] ?? topMatch.path})`
        : `Replace hardcoded color ${rawMatch} with a semantic color token from Stele`;

      findings.push({
        severity: "error",
        rule: "no-hardcoded-color",
        line: lineNum,
        match: rawMatch,
        message: `Hardcoded color literal "${rawMatch}" detected on ${input.platform}.`,
        suggestion,
      });
    }

    // 2. Flag deprecated tokens (by canonical path or platform native symbol, boundary-aware)
    for (const token of deprecatedTokens) {
      const symbol = token.nativeSymbols[input.platform];
      const matchedText = matchesTokenIdentifier(lineText, token.path)
        ? token.path
        : symbol && matchesTokenIdentifier(lineText, symbol)
          ? symbol
          : null;

      if (matchedText) {
        const replacementPath = token.deprecated?.replacement;
        const replacementToken = replacementPath
          ? system.tokenMap.get(replacementPath)
          : undefined;
        const replacementSymbol = replacementToken?.nativeSymbols[input.platform];
        findings.push({
          severity: "warning",
          rule: "no-deprecated-token",
          line: lineNum,
          match: matchedText,
          message: `Deprecated token "${token.path}" used (${token.deprecated?.reason ?? "deprecated"}).`,
          suggestion: replacementPath
            ? `Migrate to "${replacementPath}" (${replacementSymbol ?? replacementPath}).`
            : undefined,
        });
      }
    }

    // 3. Flag direct primitive token usage in product code (boundary-aware)
    for (const token of primitiveTokens) {
      const symbol = token.nativeSymbols[input.platform];
      const matchedText = matchesTokenIdentifier(lineText, token.path)
        ? token.path
        : symbol && matchesTokenIdentifier(lineText, symbol)
          ? symbol
          : null;

      if (matchedText) {
        findings.push({
          severity: "warning",
          rule: "prefer-semantic-token",
          line: lineNum,
          match: matchedText,
          message: `Primitive token "${token.path}" referenced directly instead of a semantic token.`,
          suggestion:
            "Reference a semantic or component token so light/dark themes and platform adaptations work automatically.",
        });
      }
    }
  }

  const errors = findings.filter((f) => f.severity === "error").length;
  const warnings = findings.filter((f) => f.severity === "warning").length;

  return {
    platform: input.platform,
    passed: errors === 0,
    summary: { errors, warnings },
    findings,
  };
}
