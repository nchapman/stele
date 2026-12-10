import type { ContrastPair } from "./schemas.js";

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface ContrastCheckResult {
  pair: ContrastPair;
  theme: string;
  foregroundValue: string;
  backgroundValue: string;
  ratio: number;
  passes: boolean;
  aaNormal: boolean;
  aaaNormal: boolean;
}

export function parseHexColor(input: string): RgbColor | null {
  const trimmed = input.trim();
  const match = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.exec(trimmed);
  if (!match?.[1]) return null;
  const hex = match[1];
  if (hex.length === 3) {
    return {
      r: parseInt(hex[0]! + hex[0]!, 16),
      g: parseInt(hex[1]! + hex[1]!, 16),
      b: parseInt(hex[2]! + hex[2]!, 16),
    };
  }
  return {
    r: parseInt(hex.slice(0, 2), 16),
    g: parseInt(hex.slice(2, 4), 16),
    b: parseInt(hex.slice(4, 6), 16),
  };
}

function linearizeChannel(channel: number): number {
  const srgb = channel / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(rgb: RgbColor): number {
  const r = linearizeChannel(rgb.r);
  const g = linearizeChannel(rgb.g);
  const b = linearizeChannel(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function rawContrastRatio(hexA: string, hexB: string): number | null {
  const rgbA = parseHexColor(hexA);
  const rgbB = parseHexColor(hexB);
  if (!rgbA || !rgbB) return null;
  const lumA = relativeLuminance(rgbA);
  const lumB = relativeLuminance(rgbB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Returns WCAG 2.1 contrast ratio floored to 2 decimal places (never rounding a
 * failing ratio like 4.496 up into a passing 4.50).
 */
export function contrastRatio(hexA: string, hexB: string): number | null {
  const raw = rawContrastRatio(hexA, hexB);
  if (raw === null) return null;
  return Math.floor(raw * 100) / 100;
}

export function evaluateContrastPairs(
  pairs: ContrastPair[],
  themes: string[],
  resolveColor: (tokenPath: string, theme: string) => string | undefined,
): ContrastCheckResult[] {
  const results: ContrastCheckResult[] = [];
  for (const theme of themes) {
    for (const pair of pairs) {
      const fg = resolveColor(pair.foreground, theme);
      const bg = resolveColor(pair.background, theme);
      if (!fg || !bg) {
        results.push({
          pair,
          theme,
          foregroundValue: fg ?? "<missing>",
          backgroundValue: bg ?? "<missing>",
          ratio: 0,
          passes: false,
          aaNormal: false,
          aaaNormal: false,
        });
        continue;
      }
      const raw = rawContrastRatio(fg, bg);
      const ratio = raw === null ? 0 : Math.floor(raw * 100) / 100;
      const numericRaw = raw ?? 0;
      results.push({
        pair,
        theme,
        foregroundValue: fg,
        backgroundValue: bg,
        ratio,
        passes: numericRaw >= pair.minRatio,
        aaNormal: numericRaw >= 4.5,
        aaaNormal: numericRaw >= 7.0,
      });
    }
  }
  return results;
}
