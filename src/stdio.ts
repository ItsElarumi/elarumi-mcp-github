import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { createMcpServer } from "./server.js";

void serveStdio(createMcpServer);
console.error("Elarumi GitHub MCP ready on stdio (read-only).");
