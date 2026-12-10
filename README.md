# Elarumi GitHub MCP

A read-only [Model Context Protocol](https://modelcontextprotocol.io/) server for GitHub. It lets MCP clients such as Claude inspect repository metadata, issues, pull requests, and commits without granting write capabilities.

## Read-only toolset

| Tool | Purpose |
| --- | --- |
| `get_repository` | Read repository metadata |
| `list_repositories` | List public repositories for a GitHub username |
| `list_issues` | List issues (pull requests excluded) |
| `get_issue` | Read one issue and its body/labels |
| `list_pull_requests` | List pull requests |
| `get_pull_request` | Read PR metadata, branches, and change statistics |
| `list_commits` | List recent commits |
| `get_commit` | Read commit metadata and changed filenames |

**No write tools are registered.** The connector does not create, edit, close, label, assign, comment on, review, merge, or delete GitHub content. Every API request uses HTTP `GET`.

## Requirements

- Node.js 22+
- npm 10+
- A GitHub token is optional for public repositories, but recommended for API rate limits and private repository access.

## Install and verify

```bash
npm install
npm run check
npm test
npm run build
```

## Authentication

Create a fine-grained GitHub personal access token and grant only the minimum required **read-only** repository permissions. For private repositories, grant read access to repository metadata, issues, pull requests, and contents as needed. Select only the repositories this connector should access.

Set the token in the environment as `GITHUB_TOKEN`. Never commit tokens or put them in source code, MCP configuration files shared publicly, logs, or screenshots.

Optional environment variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `GITHUB_TOKEN` | unset | GitHub API token |
| `GITHUB_API_URL` | `https://api.github.com` | GitHub Enterprise API base URL (HTTPS only) |
| `HOST` | `127.0.0.1` | HTTP bind address |
| `PORT` | `3000` | HTTP port |
| `ALLOWED_HOSTS` | unset | Comma-separated host allow-list for non-loopback HTTP binds |

## Windows setup (Claude Desktop)

A PowerShell installer is provided at [scripts/setup-windows.ps1](scripts/setup-windows.ps1). It:

1. Checks for Git and Node.js 22 or later.
2. Clones the repository to `%USERPROFILE%\source\elarumi-mcp-github` (or fast-forwards a clean existing checkout).
3. Installs dependencies, runs the type-check and tests, and builds the connector.
4. Backs up any existing Claude Desktop configuration before adding the `elarumi-github` MCP server entry.
5. Preserves other existing MCP server entries and settings.

Run it from PowerShell:

```powershell
$script = "$env:TEMP\elarumi-github-setup.ps1"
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
GITHUB_TOKEN=your_read_only_token npm run start:http
```

The server binds to loopback by default:
- MCP endpoint: `http://127.0.0.1:3000/mcp`
- Health endpoint: `http://127.0.0.1:3000/health`

The HTTP mode is intended for local development. **Do not expose it directly to the public internet.** A public deployment requires HTTPS, authentication, host/origin restrictions, rate limiting, request-size limits, and secure secret management. Setting `HOST=0.0.0.0` and `ALLOWED_HOSTS` only configures binding and host validation; it does not provide authentication or TLS.

## Pagination and limits

List tools accept `page` (1–1000) and `perPage` (1–100). The default page size is 30. The server has a bounded 15-second API timeout and returns concise metadata rather than full repository contents or patches.

## Security model

- All GitHub API calls are hard-coded to HTTP `GET`.
- No tool exposes a generic HTTP method or arbitrary API path.
- Repository names, usernames, issue numbers, PR numbers, and commit SHAs are validated.
- API requests have a 15-second timeout.
- Token values are never included in tool output or error messages.
- The default HTTP listener binds to loopback.
- Private repository access is limited by the token's selected repositories and permissions.

Report security issues privately; see [SECURITY.md](SECURITY.md).

## License

MIT. See [LICENSE](LICENSE).
