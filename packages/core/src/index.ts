import { existsSync } from "node:fs";
import path from "node:path";

export * from "./schemas.js";
export * from "./contrast.js";
export * from "./resolver.js";
export * from "./loader.js";
export * from "./emitters.js";
export * from "./auditor.js";
export * from "./proposals.js";
export * from "./init.js";
export * from "./importers.js";
export * from "./json-schemas.js";

/**
 * Resolves the active design system directory in priority order:
 * 1. Explicit directory argument
 * 2. STELE_SYSTEM_DIR environment variable
 * 3. Bundled starter system (`systems/starter`) walking up from cwd
 */
export function resolveSystemDir(explicitDir?: string): string {
  if (explicitDir) return path.resolve(explicitDir);
  if (process.env.STELE_SYSTEM_DIR) {
    return path.resolve(process.env.STELE_SYSTEM_DIR);
  }

  let current = process.cwd();
  for (let depth = 0; depth < 6; depth++) {
    const candidate = path.join(current, "systems", "starter");
    if (existsSync(path.join(candidate, "stele.config.json"))) {
      return candidate;
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }

  return path.resolve(process.cwd(), "systems/starter");
}
