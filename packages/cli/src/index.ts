#!/usr/bin/env node
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import {
  auditSnippet,
  emitPlatformArtifacts,
  generateJsonSchemas,
  getParityMatrix,
  importTokensIntoSystem,
  initDesignSystem,
  loadDesignSystem,
  resolveSystemDir,
  type ImportFormat,
  type TokenTier,
} from "@stele/core";
import { createSteleMcpServer } from "@stele/mcp";

function printHelp() {
  console.log(`stele — AI-native cross-platform design system CLI

Usage:
  stele init     <dir> [--name <name>] [--platforms web,ios,android,figma] [--themes light,dark] [--force]
  stele import   <file> --from <dtcg|figma|css> [--tier primitive|semantic|component] [--system <dir>] [--dry-run]
  stele schemas  [--out <dir>]
  stele validate [--system <dir>]
  stele build    [--system <dir>] [--out <dir>] [--platform <id>]
  stele parity   [--system <dir>]
  stele audit    --platform <id> <file> [--system <dir>]
  stele mcp      [--system <dir>]
`);
}

async function run() {
  const [command, ...rest] = process.argv.slice(2);
  if (!command || command === "--help" || command === "-h") {
    printHelp();
    return;
  }

  const { values, positionals } = parseArgs({
    args: rest,
    options: {
      system: { type: "string", short: "s" },
      out: { type: "string", short: "o" },
      platform: { type: "string", short: "p" },
      name: { type: "string", short: "n" },
      platforms: { type: "string" },
      themes: { type: "string" },
      force: { type: "boolean", short: "f" },
      from: { type: "string" },
      tier: { type: "string" },
      "dry-run": { type: "boolean" },
    },
    allowPositionals: true,
  });

  if (command === "init") {
    const targetDir = positionals[0];
    if (!targetDir) {
      console.error("Usage: stele init <dir> [--name <name>] [--platforms web,ios,android,figma] [--themes light,dark] [--force]");
      process.exitCode = 1;
      return;
    }
    const platforms = values.platforms
      ? values.platforms.split(",").map((s) => s.trim()).filter(Boolean)
      : undefined;
    const themes = values.themes
      ? values.themes.split(",").map((s) => s.trim()).filter(Boolean)
      : undefined;

    const result = await initDesignSystem(targetDir, {
      name: values.name,
      platforms,
      themes,
      force: values.force,
    });
    console.log(`Initialized Stele design system "${result.configId}" in ${result.dir}`);
    for (const file of result.filesCreated) {
      console.log(`  created ${file}`);
    }
    console.log(`\nNext: run \`stele validate --system ${targetDir}\` or \`STELE_SYSTEM_DIR=${result.dir} pnpm dev\``);
    return;
  }

  if (command === "schemas") {
    const outDir = path.resolve(values.out ?? "schemas");
    const schemas = generateJsonSchemas();
    await mkdir(outDir, { recursive: true });
    for (const item of schemas) {
      const dest = path.join(outDir, item.fileName);
      await writeFile(dest, JSON.stringify(item.schema, null, 2) + "\n", "utf8");
      console.log(`  wrote ${item.fileName}`);
    }
    console.log(`Exported ${schemas.length} JSON Schema files to ${outDir}`);
    return;
  }

  const systemDir = resolveSystemDir(values.system);

  if (command === "import") {
    const sourceFile = positionals[0];
    const from = values.from as ImportFormat | undefined;
    if (!sourceFile || !from || !["dtcg", "figma", "css"].includes(from)) {
      console.error(
        "Usage: stele import <file> --from <dtcg|figma|css> [--tier primitive|semantic|component] [--system <dir>] [--dry-run]",
      );
      process.exitCode = 1;
      return;
    }
    const tier = (values.tier ?? "semantic") as TokenTier;
    const result = await importTokensIntoSystem(systemDir, {
      format: from,
      sourceFile,
      tier,
      dryRun: values["dry-run"],
    });
    console.log(
      `Imported ${result.importedCount} token(s) from ${from} into ${result.targetFile} (${result.written ? "written" : values["dry-run"] ? "dry-run" : "blocked by validation"})`,
    );
    for (const w of result.warnings) {
      console.warn(`  [WARN] ${w}`);
    }
    if (!result.validation.valid) {
      for (const e of result.validation.errors) {
        console.error(`  [ERROR] ${e.code}: ${e.message}`);
      }
      process.exitCode = 1;
    }
    return;
  }

  switch (command) {
    case "validate": {
      const system = await loadDesignSystem(systemDir);
      console.log(
        `Stele validated "${system.config.name}" v${system.config.version} (${systemDir})`,
      );
      console.log(
        `  Tokens: ${system.tokens.length} | Components: ${system.components.length} | Patterns: ${system.patterns.length} | Decisions: ${system.decisions.length}`,
      );
      console.log(
        `  Contrast checks: ${system.contrastChecks.filter((c) => c.passes).length}/${system.contrastChecks.length} passed`,
      );
      for (const warn of system.validation.warnings) {
        console.warn(`  [WARN] ${warn.code}: ${warn.message}`);
      }
      for (const err of system.validation.errors) {
        console.error(`  [ERROR] ${err.code}: ${err.message}`);
      }
      if (!system.validation.valid) {
        process.exitCode = 1;
      }
      return;
    }

    case "build": {
      const system = await loadDesignSystem(systemDir);
      if (!system.validation.valid) {
        console.error(
          `Cannot build: design system has ${system.validation.errors.length} validation error(s). Run \`stele validate\`.`,
        );
        process.exitCode = 1;
        return;
      }
      if (
        values.platform &&
        !system.config.platforms.some((p) => p.id === values.platform)
      ) {
        console.error(
          `Unknown platform "${values.platform}". Valid platforms: ${system.config.platforms.map((p) => p.id).join(", ")}`,
        );
        process.exitCode = 1;
        return;
      }
      const outDir = path.resolve(values.out ?? path.join(systemDir, "dist"));
      const artifacts = emitPlatformArtifacts(system, values.platform);
      for (const artifact of artifacts) {
        const dest = path.join(outDir, artifact.path);
        await mkdir(path.dirname(dest), { recursive: true });
        await writeFile(dest, artifact.content, "utf8");
        console.log(`  emitted ${path.relative(process.cwd(), dest)}`);
      }
      console.log(`Built ${artifacts.length} platform artifact(s) into ${outDir}`);
      return;
    }

    case "parity": {
      const system = await loadDesignSystem(systemDir);
      const rows = getParityMatrix(system);
      const platforms = system.config.platforms.map((p) => p.id);
      const header = ["Component", "Canonical", ...platforms];
      console.log(header.map((h) => h.padEnd(14)).join(" "));
      console.log("-".repeat(header.length * 15));
      for (const row of rows) {
        const cells = [
          row.componentName,
          `v${row.canonicalVersion}`,
          ...platforms.map((p) => {
            const cell = row.platforms[p];
            return cell ? `${cell.status} (${cell.version})` : "missing";
          }),
        ];
        console.log(cells.map((c) => c.padEnd(14)).join(" "));
      }
      return;
    }

    case "audit": {
      const targetFile = positionals[0];
      const platform = values.platform;
      if (!targetFile || !platform) {
        console.error("Usage: stele audit --platform <web|ios|android> <file>");
        process.exitCode = 1;
        return;
      }
      const system = await loadDesignSystem(systemDir);
      const code = await readFile(path.resolve(targetFile), "utf8");
      const result = auditSnippet(system, { platform, code });
      console.log(
        `Audit (${platform}): ${result.passed ? "PASSED" : "FAILED"} — ${result.summary.errors} error(s), ${result.summary.warnings} warning(s)`,
      );
      for (const finding of result.findings) {
        console.log(
          `  L${finding.line} [${finding.severity.toUpperCase()}] ${finding.rule}: ${finding.message}`,
        );
        if (finding.suggestion) {
          console.log(`      -> ${finding.suggestion}`);
        }
      }
      if (!result.passed) {
        process.exitCode = 1;
      }
      return;
    }

    case "mcp": {
      const server = createSteleMcpServer(systemDir);
      const transport = new StdioServerTransport();
      await server.connect(transport);
      return;
    }

    default:
      console.error(`Unknown command: "${command}"`);
      printHelp();
      process.exitCode = 1;
  }
}

run().catch((err) => {
  console.error("[stele] error:", err);
  process.exit(1);
});
