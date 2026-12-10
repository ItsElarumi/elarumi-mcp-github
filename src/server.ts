import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import {
  getCommit,
  getIssue,
  getPullRequest,
  getRepository,
  listCommits,
  listIssues,
  listPullRequests,
  listRepositories
} from "./github.js";

const repoSchema = {
  owner: z.string().trim().min(1).max(39).describe("GitHub repository owner"),
  repo: z.string().trim().min(1).max(100).describe("GitHub repository name")
};
const pageSchema = {
  page: z.number().int().min(1).max(1000).optional().describe("Page number, starting at 1"),
  perPage: z.number().int().min(1).max(100).optional().describe("Results per page (maximum 100)")
};
const stateSchema = z.enum(["open", "closed", "all"]).optional().default("open");

function result(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

export function createMcpServer(): McpServer {
  const server = new McpServer({ name: "elarumi-mcp-github", version: "0.1.0" });

  server.registerTool("get_repository", {
    title: "Get repository",
    description: "Read metadata for a GitHub repository. This tool only makes a GitHub GET request.",
    inputSchema: z.object(repoSchema)
  }, async ({ owner, repo }) => result(await getRepository({ owner, repo })));

  server.registerTool("list_repositories", {
    title: "List user repositories",
    description: "List public repositories owned by a GitHub username, ordered by recently updated. This tool is read-only.",
    inputSchema: z.object({
      username: z.string().trim().min(1).max(39).describe("GitHub username"),
      ...pageSchema
    })
  }, async ({ username, page, perPage }) => result(await listRepositories(username, { page, perPage })));

  server.registerTool("list_issues", {
    title: "List repository issues",
    description: "List issues in a repository. Pull requests are excluded. Supports open, closed, or all states. Read-only.",
    inputSchema: z.object({ ...repoSchema, state: stateSchema, ...pageSchema })
  }, async ({ owner, repo, state, page, perPage }) => result(await listIssues({ owner, repo }, state, { page, perPage })));

  server.registerTool("get_issue", {
    title: "Get issue",
    description: "Read one GitHub issue, including its body, labels, assignees, and timestamps. Read-only.",
    inputSchema: z.object({ ...repoSchema, issueNumber: z.number().int().positive().max(2_147_483_647) })
  }, async ({ owner, repo, issueNumber }) => result(await getIssue({ owner, repo }, issueNumber)));

  server.registerTool("list_pull_requests", {
    title: "List pull requests",
    description: "List pull requests in a repository by state. Read-only; does not review, merge, or modify pull requests.",
    inputSchema: z.object({ ...repoSchema, state: stateSchema, ...pageSchema })
  }, async ({ owner, repo, state, page, perPage }) => result(await listPullRequests({ owner, repo }, state, { page, perPage })));

  server.registerTool("get_pull_request", {
    title: "Get pull request",
    description: "Read pull request metadata, branches, review state indicators, and change statistics. Read-only.",
    inputSchema: z.object({ ...repoSchema, prNumber: z.number().int().positive().max(2_147_483_647) })
  }, async ({ owner, repo, prNumber }) => result(await getPullRequest({ owner, repo }, prNumber)));

  server.registerTool("list_commits", {
    title: "List commits",
    description: "List recent commits in a repository. Read-only.",
    inputSchema: z.object({ ...repoSchema, ...pageSchema })
  }, async ({ owner, repo, page, perPage }) => result(await listCommits({ owner, repo }, { page, perPage })));

  server.registerTool("get_commit", {
    title: "Get commit",
    description: "Read a commit's metadata, verification details, summary statistics, and changed filenames. Read-only.",
    inputSchema: z.object({
      ...repoSchema,
      sha: z.string().trim().regex(/^[a-fA-F0-9]{7,40}$/).describe("Commit SHA")
    })
  }, async ({ owner, repo, sha }) => result(await getCommit({ owner, repo }, sha)));

  return server;
}
