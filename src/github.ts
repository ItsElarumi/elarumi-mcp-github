const DEFAULT_API_URL = "https://api.github.com";
const REQUEST_TIMEOUT_MS = 15_000;

export type RepoRef = { owner: string; repo: string };
export type PageOptions = { page?: number | undefined; perPage?: number | undefined };

export class GitHubApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "GitHubApiError";
  }
}

function apiBaseUrl(): URL {
  const raw = process.env.GITHUB_API_URL ?? DEFAULT_API_URL;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("GITHUB_API_URL must be a valid HTTPS URL.");
  }
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) {
    throw new Error("GITHUB_API_URL must be an HTTPS base URL without credentials, query, or fragment.");
  }
  return new URL(url.toString().endsWith("/") ? url.toString() : `${url.toString()}/`);
}

export function validateOwnerRepo(owner: string, repo: string): RepoRef {
  const segment = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
  if (!segment.test(owner) || !segment.test(repo)) {
    throw new Error("owner and repo must be valid GitHub repository name segments.");
  }
  return { owner, repo };
}

export function validateUsername(username: string): string {
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(username)) {
    throw new Error("username must be a valid GitHub account name.");
  }
  return username;
}

function repoPath(ref: RepoRef): string {
  const valid = validateOwnerRepo(ref.owner, ref.repo);
  return `repos/${encodeURIComponent(valid.owner)}/${encodeURIComponent(valid.repo)}`;
}

function compact(value: unknown, fields: string[]): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  const source = value as Record<string, unknown>;
  return Object.fromEntries(fields.filter((field) => source[field] !== undefined).map((field) => [field, source[field]]));
}

function labelNames(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item === "object" && item !== null && "name" in item && typeof item.name === "string") return [item.name];
    return [];
  });
}

export async function githubGet(path: string): Promise<unknown> {
  const base = apiBaseUrl();
  const normalizedPath = path.replace(/^\/+/, "");
  if (normalizedPath.includes("..") || normalizedPath.includes("?") || normalizedPath.includes("#")) {
    throw new Error("Invalid GitHub API path.");
  }

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "Elarumi-GitHub-MCP/0.1.0"
  };
  const token = process.env.GITHUB_TOKEN;
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(new URL(normalizedPath, base), {
      method: "GET",
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new Error("GitHub request timed out. Please try again.");
    }
    throw new Error("Unable to reach the GitHub API.");
  }

  if (!response.ok) {
    let message = response.statusText || "GitHub API request failed.";
    try {
      const body: unknown = await response.json();
      if (typeof body === "object" && body !== null && "message" in body && typeof body.message === "string") {
        message = body.message.slice(0, 240);
      }
    } catch {
      // Keep the safe status-based fallback.
    }
    if (response.status === 401 || response.status === 403) {
      throw new GitHubApiError(response.status, "GitHub rejected the request. Check the token and its read-only permissions, or the API rate limit.");
    }
    if (response.status === 404) {
      throw new GitHubApiError(404, "The requested GitHub resource was not found or is not accessible to this token.");
    }
    throw new GitHubApiError(response.status, `GitHub API error (${response.status}): ${message}`);
  }
  return response.json() as Promise<unknown>;
}

function pageQuery(options: PageOptions): string {
  const page = options.page ?? 1;
  const perPage = options.perPage ?? 30;
  if (!Number.isInteger(page) || page < 1 || page > 1000) throw new Error("page must be an integer from 1 to 1000.");
  if (!Number.isInteger(perPage) || perPage < 1 || perPage > 100) throw new Error("perPage must be an integer from 1 to 100.");
  return `?page=${page}&per_page=${perPage}`;
}

export async function getRepository(ref: RepoRef): Promise<unknown> {
  const data = await githubGet(repoPath(ref));
  return compact(data, ["id", "name", "full_name", "description", "private", "visibility", "html_url", "default_branch", "created_at", "updated_at", "pushed_at", "language", "stargazers_count", "forks_count", "open_issues_count", "license", "archived"]);
}

export async function listRepositories(username: string, options: PageOptions = {}): Promise<unknown[]> {
  const data = await githubGet(`users/${encodeURIComponent(validateUsername(username))}/repos${pageQuery(options)}&sort=updated`);
  if (!Array.isArray(data)) return [];
  return data.map((item) => compact(item, ["id", "name", "full_name", "description", "private", "html_url", "default_branch", "updated_at", "pushed_at", "language", "stargazers_count", "forks_count", "open_issues_count"]));
}

export async function listIssues(ref: RepoRef, state: "open" | "closed" | "all" = "open", options: PageOptions = {}): Promise<unknown[]> {
  const data = await githubGet(`${repoPath(ref)}/issues${pageQuery(options)}&state=${state}`);
  if (!Array.isArray(data)) return [];
  return data.filter((item) => typeof item === "object" && item !== null && !("pull_request" in item)).map((item) => {
    const issue = compact(item, ["number", "title", "state", "state_reason", "html_url", "user", "created_at", "updated_at", "closed_at", "comments", "milestone"]);
    issue.labels = labelNames((item as Record<string, unknown>).labels);
    return issue;
  });
}

export async function getIssue(ref: RepoRef, issueNumber: number): Promise<unknown> {
  if (!Number.isSafeInteger(issueNumber) || issueNumber < 1) throw new Error("issueNumber must be a positive integer.");
  const data = await githubGet(`${repoPath(ref)}/issues/${issueNumber}`);
  const issue = compact(data, ["number", "title", "body", "state", "state_reason", "html_url", "user", "assignees", "created_at", "updated_at", "closed_at", "comments", "milestone"]);
  issue.labels = labelNames((data as Record<string, unknown>).labels);
  return issue;
}

export async function listPullRequests(ref: RepoRef, state: "open" | "closed" | "all" = "open", options: PageOptions = {}): Promise<unknown[]> {
  const data = await githubGet(`${repoPath(ref)}/pulls${pageQuery(options)}&state=${state}`);
  if (!Array.isArray(data)) return [];
  return data.map((item) => compact(item, ["number", "title", "state", "draft", "html_url", "user", "head", "base", "created_at", "updated_at", "closed_at", "merged_at", "commits", "changed_files", "additions", "deletions"]));
}

export async function getPullRequest(ref: RepoRef, prNumber: number): Promise<unknown> {
  if (!Number.isSafeInteger(prNumber) || prNumber < 1) throw new Error("prNumber must be a positive integer.");
  const data = await githubGet(`${repoPath(ref)}/pulls/${prNumber}`);
  return compact(data, ["number", "title", "body", "state", "draft", "merged", "mergeable", "html_url", "user", "head", "base", "created_at", "updated_at", "closed_at", "merged_at", "merge_commit_sha", "commits", "changed_files", "additions", "deletions"]);
}

export async function listCommits(ref: RepoRef, options: PageOptions = {}): Promise<unknown[]> {
  const data = await githubGet(`${repoPath(ref)}/commits${pageQuery(options)}`);
  if (!Array.isArray(data)) return [];
  return data.map((item) => {
    const source = item as Record<string, unknown>;
    const commit = typeof source.commit === "object" && source.commit !== null ? source.commit as Record<string, unknown> : {};
    const author = typeof commit.author === "object" && commit.author !== null ? commit.author as Record<string, unknown> : {};
    return {
      sha: source.sha,
      html_url: source.html_url,
      message: author.message,
      author: author.author,
      committer: author.committer
    };
  });
}

export async function getCommit(ref: RepoRef, sha: string): Promise<unknown> {
  if (!/^[a-fA-F0-9]{7,40}$/.test(sha)) throw new Error("sha must be a valid 7 to 40 character hexadecimal commit SHA.");
  const data = await githubGet(`${repoPath(ref)}/commits/${encodeURIComponent(sha)}`);
  const source = data as Record<string, unknown>;
  const commit = typeof source.commit === "object" && source.commit !== null ? source.commit as Record<string, unknown> : {};
  const files = Array.isArray(source.files) ? source.files.map((item) => compact(item, ["filename", "status", "additions", "deletions", "changes"])) : [];
  return {
    sha: source.sha,
    html_url: source.html_url,
    commit: compact(commit, ["message", "author", "committer", "comment_count", "verification"]),
    author: source.author,
    committer: source.committer,
    stats: source.stats,
    files
  };
}
