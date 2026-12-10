import test from "node:test";
import assert from "node:assert/strict";
import {
  githubGet,
  validateOwnerRepo,
  validateUsername,
  GitHubApiError
} from "../dist/github.js";

test("validates repository owner and name segments", () => {
  assert.deepEqual(validateOwnerRepo("ItsElarumi", "elarumi-mcp-github"), {
    owner: "ItsElarumi",
    repo: "elarumi-mcp-github"
  });
  assert.throws(() => validateOwnerRepo("../other", "repo"), /valid GitHub repository/);
  assert.throws(() => validateOwnerRepo("owner", "repo?per_page=100"), /valid GitHub repository/);
});

test("validates GitHub usernames", () => {
  assert.equal(validateUsername("octocat"), "octocat");
  assert.throws(() => validateUsername("octo/cat"), /valid GitHub account/);
});

test("GitHub requests use GET and never expose a write method", async (t) => {
  const originalFetch = globalThis.fetch;
  let observed;
  globalThis.fetch = async (url, init) => {
    observed = { url: String(url), method: init.method, headers: init.headers };
    return new Response(JSON.stringify({ full_name: "octocat/hello" }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };
  t.after(() => { globalThis.fetch = originalFetch; });
  const result = await githubGet("repos/octocat/hello");
  assert.equal(result.full_name, "octocat/hello");
  assert.equal(observed.method, "GET");
  assert.match(observed.url, /api\.github\.com\/repos\/octocat\/hello$/);
});

test("maps inaccessible resources to a safe not-found error", async (t) => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ message: "Not Found" }), { status: 404 });
  t.after(() => { globalThis.fetch = originalFetch; });
  await assert.rejects(() => githubGet("repos/octocat/missing"), (error) => {
    assert.ok(error instanceof GitHubApiError);
    assert.equal(error.status, 404);
    assert.match(error.message, /not found or is not accessible/);
    return true;
  });
});

test("rejects unsafe API paths", async () => {
  await assert.rejects(() => githubGet("../settings"), /Invalid GitHub API path/);
});
