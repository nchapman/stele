import path from "node:path";
import { PassThrough } from "node:stream";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { describe, expect, it } from "vitest";
import { createSteleMcpServer } from "./server.js";

const STARTER_DIR = path.resolve(import.meta.dirname, "../../../systems/starter");

interface JsonRpcResponse {
  id: number;
  result?: {
    tools?: Array<{ name: string }>;
    content?: Array<{ type: string; text: string }>;
    isError?: boolean;
  };
  error?: { code: number; message: string };
}

async function createTestMcpSession() {
  const stdin = new PassThrough();
  const stdout = new PassThrough();
  const server = createSteleMcpServer(STARTER_DIR);
  const transport = new StdioServerTransport(stdin, stdout);
  await server.connect(transport);

  let buffer = "";
  const pending = new Map<number, (msg: JsonRpcResponse) => void>();

  stdout.on("data", (chunk: Buffer) => {
    buffer += chunk.toString("utf8");
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const parsed = JSON.parse(line) as JsonRpcResponse;
      if (parsed.id !== undefined && pending.has(parsed.id)) {
        pending.get(parsed.id)!(parsed);
        pending.delete(parsed.id);
      }
    }
  });

  let nextId = 1;
  function send(method: string, params: Record<string, unknown> = {}) {
    const id = nextId++;
    return new Promise<JsonRpcResponse>((resolve) => {
      pending.set(id, resolve);
      stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    });
  }

  await send("initialize", {
    protocolVersion: "2025-03-26",
    capabilities: {},
    clientInfo: { name: "vitest", version: "1.0.0" },
  });
  stdin.write(
    JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n",
  );

  return {
    send,
    async callTool(name: string, args: Record<string, unknown> = {}) {
      const res = await send("tools/call", { name, arguments: args });
      const text = res.result?.content?.[0]?.text ?? "{}";
      return {
        isError: Boolean(res.result?.isError),
        data: JSON.parse(text) as Record<string, unknown>,
      };
    },
    async close() {
      stdin.end();
      await server.close();
    },
  };
}

describe("@stele/mcp", () => {
  it("lists all 8 tools and serves pull, audit, and push/proposal flows end-to-end", async () => {
    const session = await createTestMcpSession();
    try {
      const listRes = await session.send("tools/list");
      const toolNames = listRes.result?.tools?.map((t) => t.name) ?? [];
      expect(toolNames).toEqual([
        "stele_overview",
        "stele_resolve_tokens",
        "stele_get_component",
        "stele_get_parity",
        "stele_search_guidelines",
        "stele_audit",
        "stele_propose_change",
        "stele_report_gap",
      ]);

      const overview = await session.callTool("stele_overview");
      expect(overview.isError).toBe(false);
      expect(overview.data["id"]).toBe("shadcn-starter");

      const badTheme = await session.callTool("stele_resolve_tokens", {
        theme: "sepia",
      });
      expect(badTheme.isError).toBe(true);
      expect(String(badTheme.data["error"])).toContain("Unknown theme");

      const button = await session.callTool("stele_get_component", {
        componentId: "button",
        platform: "ios",
      });
      expect(button.isError).toBe(false);
      expect(button.data["name"]).toBe("Button");

      const missingComp = await session.callTool("stele_get_component", {
        componentId: "nonexistent",
      });
      expect(missingComp.isError).toBe(true);

      const audit = await session.callTool("stele_audit", {
        platform: "ios",
        code: `let color = "#DC2626"`,
      });
      expect(audit.isError).toBe(false);
      expect(audit.data["passed"]).toBe(false);

      const proposal = await session.callTool("stele_propose_change", {
        title: "Add info token via MCP",
        rationale: "Testing dry-run PR proposal through MCP",
        dryRun: true,
        operations: [
          {
            kind: "upsert_token",
            tier: "semantic",
            tokenPath: "color.info",
            entry: {
              type: "color",
              value: { light: "{palette.blue.600}", dark: "{palette.blue.500}" },
              description: "Info surface color",
            },
          },
        ],
      });
      expect(proposal.isError).toBe(false);
      expect(proposal.data["prTitle"]).toBe("[Stele] Add info token via MCP");

      const gap = await session.callTool("stele_report_gap", {
        title: "Need compact chip on iOS",
        platform: "ios",
        context: "Filter bar needs a removable tag chip.",
        dryRun: true,
      });
      expect(gap.isError).toBe(false);
      expect((gap.data["report"] as { issueTitle: string }).issueTitle).toContain(
        "[System Gap][ios]",
      );
    } finally {
      await session.close();
    }
  });
});
