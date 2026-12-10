import { readdir, readFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import type { Plugin } from "vite";
import {
  AuditInputSchema,
  auditSnippet,
  buildProposal,
  emitPlatformArtifacts,
  loadDesignSystem,
  ProposalInputSchema,
  resolveSystemDir,
  serializeSnapshotForApi,
  SteleConfigSchema,
} from "@stele/core";

interface DiscoveredSystem {
  id: string;
  name: string;
  version: string;
  dir: string;
}

async function discoverSystems(defaultDir: string): Promise<DiscoveredSystem[]> {
  const results: DiscoveredSystem[] = [];
  const seen = new Set<string>();

  const tryAdd = async (dir: string) => {
    const resolved = path.resolve(dir);
    if (seen.has(resolved)) return;
    try {
      const raw = await readFile(path.join(resolved, "stele.config.json"), "utf8");
      const cfg = SteleConfigSchema.parse(JSON.parse(raw));
      seen.add(resolved);
      results.push({ id: cfg.id, name: cfg.name, version: cfg.version, dir: resolved });
    } catch {
      // Not a valid Stele system directory
    }
  };

  await tryAdd(defaultDir);

  const parentDir = path.dirname(path.resolve(defaultDir));
  try {
    const entries = await readdir(parentDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        await tryAdd(path.join(parentDir, entry.name));
      }
    }
  } catch {
    // Ignore if parent dir cannot be listed
  }

  return results;
}

const MAX_BODY_BYTES = 1024 * 1024; // 1 MiB

class PayloadTooLargeError extends Error {
  constructor() {
    super("Request payload exceeds 1 MiB limit");
  }
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
    totalBytes += buf.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new PayloadTooLargeError();
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

function attachSteleApi(
  middlewares: { use: (fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void },
  systemDir: string,
) {
  middlewares.use((req, res, next) => {
    if (!req.url?.startsWith("/api/")) {
      next();
      return;
    }

    const parsedUrl = new URL(req.url, "http://localhost");
    const url = parsedUrl.pathname;
    const requestedSystemId = parsedUrl.searchParams.get("system");

    void (async () => {
      try {
        const systems = await discoverSystems(systemDir);

        if (req.method === "GET" && url === "/api/systems") {
          sendJson(res, 200, {
            defaultId: systems[0]?.id ?? null,
            systems: systems.map(({ id, name, version }) => ({
              id,
              name,
              version,
            })),
          });
          return;
        }

        const matchedSystem = requestedSystemId
          ? systems.find((s) => s.id === requestedSystemId)
          : undefined;
        const activeDir = matchedSystem ? matchedSystem.dir : systemDir;
        const system = await loadDesignSystem(activeDir);

        if (req.method === "GET" && url === "/api/system") {
          sendJson(res, 200, serializeSnapshotForApi(system));
          return;
        }

        if (req.method === "GET" && url === "/api/artifacts") {
          sendJson(res, 200, { artifacts: emitPlatformArtifacts(system) });
          return;
        }

        if (req.method === "POST" && url === "/api/audit") {
          const raw = await readBody(req);
          const parsed = AuditInputSchema.parse(JSON.parse(raw));
          sendJson(res, 200, auditSnippet(system, parsed));
          return;
        }

        if (req.method === "POST" && url === "/api/propose") {
          const raw = await readBody(req);
          const parsed = ProposalInputSchema.parse(JSON.parse(raw));
          const preview = buildProposal(system, parsed);
          sendJson(res, 200, preview);
          return;
        }

        sendJson(res, 404, { error: `Unknown endpoint: ${url}` });
      } catch (err) {
        if (err instanceof PayloadTooLargeError) {
          sendJson(res, 413, { error: err.message });
          return;
        }
        const message = err instanceof Error ? err.message : String(err);
        sendJson(res, 400, { error: message });
      }
    })();
  });
}

export function steleApiPlugin(): Plugin {
  const systemDir = resolveSystemDir();

  return {
    name: "stele-api-plugin",
    configureServer(server) {
      attachSteleApi(server.middlewares, systemDir);
    },
    configurePreviewServer(server) {
      attachSteleApi(server.middlewares, systemDir);
    },
    async generateBundle() {
      const system = await loadDesignSystem(systemDir);
      this.emitFile({
        type: "asset",
        fileName: "stele-snapshot.json",
        source: JSON.stringify(serializeSnapshotForApi(system)),
      });
      this.emitFile({
        type: "asset",
        fileName: "stele-artifacts.json",
        source: JSON.stringify({ artifacts: emitPlatformArtifacts(system) }),
      });
    },
  };
}
