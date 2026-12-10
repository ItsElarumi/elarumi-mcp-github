# Elarumi GitHub MCP - Windows setup
# Installs the connector and registers it with Claude Desktop.
$ErrorActionPreference = "Stop"

$repoUrl = "https://github.com/ItsElarumi/elarumi-mcp-github.git"
$installRoot = Join-Path $HOME "source"
$projectPath = Join-Path $installRoot "elarumi-mcp-github"
$claudeConfigPath = Join-Path $env:APPDATA "Claude\claude_desktop_config.json"

Write-Host "== Elarumi GitHub MCP setup ==" -ForegroundColor Cyan

$git = Get-Command git -ErrorAction SilentlyContinue
$node = Get-Command node -ErrorAction SilentlyContinue
$npm = Get-Command npm -ErrorAction SilentlyContinue
if (-not $git) { throw "Git was not found. Install Git for Windows, then run this script again." }
if (-not $node -or -not $npm) { throw "Node.js and npm were not found. Install Node.js 22 or later, then run this script again." }

$nodeVersion = (& node --version).Trim()
$majorVersion = [int]($nodeVersion -replace '^v([0-9]+).*$', '$1')
if ($majorVersion -lt 22) { throw "Node.js 22 or later is required. Found $nodeVersion." }

New-Item -ItemType Directory -Force -Path $installRoot | Out-Null
if (Test-Path $projectPath) {
    if (-not (Test-Path (Join-Path $projectPath ".git"))) {
        throw "The target folder exists but is not a Git repository: $projectPath. Move it or choose another location."
    }
    Push-Location $projectPath
    try {
        $changes = (& git status --porcelain)
        if ($changes) { throw "The existing connector folder has uncommitted changes. Nothing was overwritten. Commit or back up those changes, then rerun." }
        & git pull --ff-only
        if ($LASTEXITCODE -ne 0) { throw "Git could not fast-forward the existing connector checkout." }
    } finally {
        Pop-Location
    }
} else {
    & git clone $repoUrl $projectPath
    if ($LASTEXITCODE -ne 0) { throw "Git clone failed." }
}

Push-Location $projectPath
try {
    Write-Host "Installing dependencies..." -ForegroundColor Cyan
    & npm install
    if ($LASTEXITCODE -ne 0) { throw "npm install failed." }

    Write-Host "Checking TypeScript..." -ForegroundColor Cyan
    & npm run check
    if ($LASTEXITCODE -ne 0) { throw "TypeScript check failed." }

    Write-Host "Running tests..." -ForegroundColor Cyan
    & npm test
    if ($LASTEXITCODE -ne 0) { throw "Tests failed." }

    Write-Host "Building connector..." -ForegroundColor Cyan
    & npm run build
    if ($LASTEXITCODE -ne 0) { throw "Build failed." }
} finally {
    Pop-Location
}

# Preserve all existing Claude Desktop configuration and back it up before editing.
$configDirectory = Split-Path -Parent $claudeConfigPath
New-Item -ItemType Directory -Force -Path $configDirectory | Out-Null
if (Test-Path $claudeConfigPath) {
    $backupPath = "$claudeConfigPath.backup-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
    Copy-Item -LiteralPath $claudeConfigPath -Destination $backupPath
    Write-Host "Existing Claude configuration backed up to: $backupPath" -ForegroundColor Yellow
    $configText = Get-Content -LiteralPath $claudeConfigPath -Raw
    if ([string]::IsNullOrWhiteSpace($configText)) {
        $config = [pscustomobject]@{}
    } else {
        $config = $configText | ConvertFrom-Json
    }
} else {
    $config = [pscustomobject]@{}
}

if (-not ($config.PSObject.Properties.Name -contains "mcpServers") -or $null -eq $config.mcpServers) {
    $config | Add-Member -NotePropertyName "mcpServers" -NotePropertyValue ([pscustomobject]@{}) -Force
}

$serverConfig = [pscustomobject]@{
    command = $node.Source
    args = @((Join-Path $projectPath "dist\stdio.js"))
    env = [pscustomobject]@{}
}
$config.mcpServers | Add-Member -NotePropertyName "elarumi-github" -NotePropertyValue $serverConfig -Force

$json = $config | ConvertTo-Json -Depth 100
$tempPath = "$claudeConfigPath.tmp"
Set-Content -LiteralPath $tempPath -Value $json -Encoding UTF8
Move-Item -LiteralPath $tempPath -Destination $claudeConfigPath -Force

Write-Host ""
Write-Host "Setup complete." -ForegroundColor Green
Write-Host "Connector: $projectPath"
Write-Host "Claude config: $claudeConfigPath"
Write-Host ""
Write-Host "Restart Claude Desktop. Look for the elarumi-github MCP tools."
Write-Host "No GitHub token was saved. Public repository access works without one; private repositories need a separately configured read-only token."
