#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { createSteleMcpServer } from "./server.js";

async function main() {
  const systemArgIndex = process.argv.indexOf("--system");
  const systemDir =
    systemArgIndex >= 0 ? process.argv[systemArgIndex + 1] : undefined;
  const server = createSteleMcpServer(systemDir);
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("[stele-mcp] fatal error:", err);
  process.exit(1);
});
