import { describe, expect, it } from "vitest";
import type { ResolvedToken } from "../../types.js";
import { buildThemeCssVars } from "./tokenVars.js";

const SAMPLE_TOKENS: ResolvedToken[] = [
  {
    path: "color.primary",
    tier: "semantic",
    type: "color",
    description: "Primary fill",
    rawByTheme: { light: "{palette.zinc.900}", dark: "{palette.zinc.50}" },
    resolvedByTheme: { light: "#18181B", dark: "#FAFAFA" },
    aliasChainByTheme: { light: ["color.primary"], dark: ["color.primary"] },
    nativeSymbols: {},
  },
  {
    path: "radius.control",
    tier: "semantic",
    type: "dimension",
    description: "Control radius",
    rawByTheme: { light: 8, dark: 8 },
    resolvedByTheme: { light: 8, dark: 8 },
    aliasChainByTheme: { light: ["radius.control"], dark: ["radius.control"] },
    nativeSymbols: {},
  },
  {
    path: "color.legacy.gray",
    tier: "semantic",
    type: "color",
    description: "Deprecated",
    deprecated: { since: "1.0.0", reason: "Use muted.foreground" },
    rawByTheme: { light: "#71717A", dark: "#A1A1AA" },
    resolvedByTheme: { light: "#71717A", dark: "#A1A1AA" },
    aliasChainByTheme: { light: ["color.legacy.gray"], dark: ["color.legacy.gray"] },
    nativeSymbols: {},
  },
];

describe("buildThemeCssVars", () => {
  it("resolves theme-specific colors, appends px to numeric dimensions, and skips deprecated tokens", () => {
    const lightVars = buildThemeCssVars(SAMPLE_TOKENS, "light");
    expect(lightVars["--ds-color-primary"]).toBe("#18181B");
    expect(lightVars["--ds-radius-control"]).toBe("8px");
    expect(lightVars["--ds-color-legacy-gray"]).toBeUndefined();

    const darkVars = buildThemeCssVars(SAMPLE_TOKENS, "dark");
    expect(darkVars["--ds-color-primary"]).toBe("#FAFAFA");
  });

  it("emits both --ds- and custom CSS variable prefixes when configured", () => {
    const vars = buildThemeCssVars(SAMPLE_TOKENS, "light", "--acme-");
    expect(vars["--ds-color-primary"]).toBe("#18181B");
    expect(vars["--acme-color-primary"]).toBe("#18181B");
  });
});
