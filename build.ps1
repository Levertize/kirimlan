param(
  [string]$Version = "0.1.0-dev",
  [switch]$SkipWeb
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$GoBin = if (Get-Command go -ErrorAction SilentlyContinue) { "go" } else { "C:\Program Files\Go\bin\go.exe" }

if (-not $SkipWeb) {
  Write-Host "==> Building embedded Web UI..." -ForegroundColor Cyan
  Push-Location (Join-Path $Root "web")
  try {
    npm run build
    if ($LASTEXITCODE -ne 0) { throw "Vite build failed" }
  } finally {
    Pop-Location
  }
}

Write-Host "==> Building Go binary (kirimlan.exe)..." -ForegroundColor Cyan
Push-Location $Root
try {
  & $GoBin build -ldflags="-s -w -X main.version=$Version" -o "kirimlan.exe" ./cmd/kirimlan
  if ($LASTEXITCODE -ne 0) { throw "Go build failed" }
  Write-Host "==> Built: $Root\kirimlan.exe" -ForegroundColor Green
} finally {
  Pop-Location
}
