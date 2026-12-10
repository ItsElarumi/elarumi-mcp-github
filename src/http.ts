import { createMcpExpressApp } from "@modelcontextprotocol/express";
import { toNodeHandler } from "@modelcontextprotocol/node";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { createMcpServer } from "./server.js";

const host = process.env.HOST ?? "127.0.0.1";
const port = Number.parseInt(process.env.PORT ?? "3000", 10);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("PORT must be an integer between 1 and 65535.");

const allowedHosts = (process.env.ALLOWED_HOSTS ?? "").split(",").map((value) => value.trim()).filter(Boolean);
const loopback = host === "127.0.0.1" || host === "localhost" || host === "::1";
if (!loopback && allowedHosts.length === 0) throw new Error("Set ALLOWED_HOSTS before binding to a non-loopback interface.");

const app = loopback ? createMcpExpressApp({ host }) : createMcpExpressApp({ host, allowedHosts });
const handler = createMcpHandler(() => createMcpServer());
const nodeHandler = toNodeHandler(handler);

app.get("/health", (_request, response) => response.status(200).json({ status: "ok", service: "elarumi-mcp-github", access: "read-only" }));
app.all("/mcp", (request, response) => { void nodeHandler(request, response, request.body); });

const httpServer = app.listen(port, host, () => console.error(`Elarumi GitHub MCP listening at http://${host}:${port}/mcp`));

async function shutdown(signal: string): Promise<void> {
  console.error(`Received ${signal}; shutting down.`);
  httpServer.close(async () => {
    await handler.close();
    process.exit(0);
  });
}
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
