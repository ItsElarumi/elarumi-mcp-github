# Elarumi GitHub MCP

A read-only [Model Context Protocol](https://modelcontextprotocol.io/) server for GitHub. It lets MCP clients such as Claude inspect repository metadata, issues, pull requests, and commits without granting write capabilities.

## Read-only toolset

| Tool | Purpose |
| --- | --- |
| `get_repository` | Read repository metadata |
| `list_repositories` | List public repositories owned by a GitHub username |
| `list_issues` | List issues (pull requests excluded) |
| `get_issue` | Read one issue and its body/labels |
| `list_pull_requests` | List pull requests |
| `get_pull_request` | Read PR metadata, branches, and change statistics |
| `list_commits` | List recent commits |
| `get_commit` | Read commit metadata and changed filenames |

**No write tools are registered.** The connector does not create, edit, close, label, assign, comment on, review, merge, or delete GitHub content. Every GitHub API request uses HTTP `GET`.

## Requirements

- Node.js 22+
- npm 10+
- A GitHub token is optional for public repositories. Private repository access requires a fine-grained, read-only token.

## Install and verify

```bash
npm install
npm run check
npm test
npm run build
```

## Authentication

There are two separate credentials:

- `MCP_ACCESS_TOKEN` protects the remote MCP endpoint. Use a random secret of at least 32 characters. It is required whenever the HTTP server binds to a non-loopback interface.
- `GITHUB_TOKEN` is optional for public repositories. For private repositories, use a fine-grained token with only the read permissions needed and select only the repositories the connector should access.

Never commit either token, include it in screenshots, or paste it into public issues or chat messages.

Optional environment variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `GITHUB_TOKEN` | unset | GitHub API token |
| `GITHUB_API_URL` | `https://api.github.com` | GitHub Enterprise API base URL (HTTPS only) |
| `HOST` | `127.0.0.1` | HTTP bind address |
| `PORT` | `3000` | HTTP port |
| `ALLOWED_HOSTS` | unset | Comma-separated host allow-list for non-loopback HTTP binds |
| `MCP_ACCESS_TOKEN` | unset | Bearer token required by the remote `/mcp` endpoint |

## Cloud deployment on Render

The repository includes a `render.yaml` Blueprint for a free Node.js web service. It builds and tests the connector, binds to Render's public interface, configures the expected service hostname, and asks Render to generate `MCP_ACCESS_TOKEN` as a secret. The health endpoint is public; all MCP requests require a valid bearer token.

1. In Render, create a **Blueprint** and connect this GitHub repository.
2. Select the branch containing the cloud deployment changes (or `main` after those changes have been merged).
3. Review the Blueprint plan. Confirm the web service is on the Free plan before creating it.
4. Wait for the build and deployment to complete. Render provides the HTTPS service URL.
5. In the Render service's Environment settings, reveal/copy the generated `MCP_ACCESS_TOKEN` privately. Do not put it in GitHub.
6. In Claude, open **Customize → Connectors → Add custom connector**. Use the service URL with the `/mcp` path. Choose API-key authentication and send it as **Authorization: Bearer**. Paste the Render-generated `MCP_ACCESS_TOKEN` as the key.
7. Test with `get_repository` for `ItsElarumi/elarumi-mcp-github`.

The Render free service sleeps after 15 minutes without traffic and may take about a minute to wake up. It is suitable for testing, not guaranteed always-on availability. Render's free tier is subject to its current usage limits. Do not upgrade to a paid plan unless you have reviewed the costs and explicitly intend to do so.

For public repositories, `GITHUB_TOKEN` can remain unset. To access private repositories, add a separate fine-grained, read-only `GITHUB_TOKEN` in Render's Environment settings. Never reuse the MCP access token as a GitHub token.

## Windows setup (Claude Desktop)

A PowerShell installer is provided at [scripts/setup-windows.ps1](scripts/setup-windows.ps1). It:

1. Checks for Git and Node.js 22 or later.
2. Clones the repository to `%USERPROFILE%\\source\\elarumi-mcp-github` (or fast-forwards a clean existing checkout).
3. Installs dependencies, runs the type-check and tests, and builds the connector.
4. Backs up any existing Claude Desktop configuration before adding the `elarumi-github` MCP server entry.
5. Preserves other existing MCP server entries and settings.

Run it from PowerShell:

```powershell
$script = "$env:TEMP\\elarumi-github-setup.ps1"
Invoke-WebRequest -UseBasicParsing https://raw.githubusercontent.com/ItsElarumi/elarumi-mcp-github/main/scripts/setup-windows.ps1 -OutFile $script
notepad $script  # Review the installer before running it.
Set-ExecutionPolicy -Scope Process Bypass
& $script
```

Alternatively, download the script from the repository and run it locally. Review scripts before executing them. After it finishes, restart Claude Desktop. The setup does not store a GitHub token; public repositories can be tested without one.

## Run with stdio

```bash
npm run build
GITHUB_TOKEN=your_read_only_token npm run start:stdio
```

Example Claude Desktop configuration (replace the path and use your own secure environment-variable mechanism):

```json
{
  "mcpServers": {
    "elarumi-github": {
      "command": "node",
      "args": ["/absolute/path/to/elarumi-mcp-github/dist/stdio.js"],
      "env": {
        "GITHUB_TOKEN": "YOUR_READ_ONLY_TOKEN"
      }
    }
  }
}
```

Do not paste a real token into a shared config or commit it to Git. Prefer an OS-managed secret store or a private local environment file with restricted permissions.

## Run with Streamable HTTP

```bash
npm run build
GITHUB_TOKEN=your_read_only_token MCP_ACCESS_TOKEN=replace_with_a_long_random_secret npm run start:http
```

The server binds to loopback by default:
- MCP endpoint: `http://127.0.0.1:3000/mcp`
- Health endpoint: `http://127.0.0.1:3000/health`

For non-loopback binds, both `ALLOWED_HOSTS` and an `MCP_ACCESS_TOKEN` of at least 32 characters are required. The MCP endpoint checks the `Authorization: Bearer <token>` header. The health endpoint intentionally remains public for platform health checks. HTTPS must be provided by a trusted reverse proxy or hosting platform; do not expose the Node HTTP listener directly to the public internet.

## Pagination and limits

List tools accept `page` (1–1000) and `perPage` (1–100). The default page size is 30. The server has a bounded 15-second API timeout and returns concise metadata rather than full repository contents or patches.

## Security model

- All GitHub API calls are hard-coded to HTTP `GET`.
- No tool exposes a generic HTTP method or arbitrary API path.
- Repository names, usernames, issue numbers, PR numbers, and commit SHAs are validated.
- API requests have a 15-second timeout.
- GitHub and MCP access token values are never included in tool output or error messages.
- The default HTTP listener binds to loopback.
- Non-loopback HTTP listeners require a bearer token and an explicit host allow-list.
- The Render Blueprint uses a generated secret for MCP access and HTTPS at the hosting edge.
- Private repository access is limited by the GitHub token's selected repositories and permissions.

Report security issues privately; see [SECURITY.md](SECURITY.md).

## License

MIT. See [LICENSE](LICENSE).
