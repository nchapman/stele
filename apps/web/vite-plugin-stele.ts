import type { IncomingMessage, ServerResponse } from "node:http";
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
} from "@stele/core";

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
    const url = req.url?.split("?")[0];
    if (!url?.startsWith("/api/")) {
      next();
      return;
    }

    void (async () => {
      try {
        const system = await loadDesignSystem(systemDir);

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
