import type { ResolvedToken } from "../../types.js";

/**
 * Converts resolved design system tokens for a given theme into a flat map of
 * CSS custom properties (`--ds-*` plus an optional custom prefix) suitable for
 * scoping onto an interactive preview canvas.
 */
export function buildThemeCssVars(
  tokens: ResolvedToken[],
  theme: string,
  customPrefix?: string,
): Record<string, string> {
  const vars: Record<string, string> = {};
  const normalizedPrefix = customPrefix?.startsWith("--") ? customPrefix : "--ds-";

  for (const token of tokens) {
    if (token.deprecated) continue;
    const resolved = token.resolvedByTheme[theme];
    if (resolved === undefined || resolved === "<unresolved>") continue;

    const cssVal =
      token.type === "dimension" && typeof resolved === "number"
        ? `${resolved}px`
        : String(resolved);

    const slug = token.path.split(".").join("-");
    vars[`--ds-${slug}`] = cssVal;
    if (normalizedPrefix !== "--ds-") {
      vars[`${normalizedPrefix}${slug}`] = cssVal;
    }
  }

  return vars;
}
