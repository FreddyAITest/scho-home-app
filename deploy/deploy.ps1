param(
    [string]$Target = "opencode@87.106.176.66",
    [string]$Remote = "/srv/www/app",
    [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"

if (-not $SkipBuild) {
    npm run build
    if ($LASTEXITCODE -ne 0) { throw "Build fehlgeschlagen" }
}

Write-Host "Kopiere dist/ nach ${Target}:${Remote} ..."
ssh $Target "mkdir -p $Remote && rm -rf $Remote/*"
scp -r .\dist\* "${Target}:${Remote}/"

Write-Host "Caddy neu laden (als root) ..."
ssh "root@$($Target.Split('@')[1])" "caddy reload --config /etc/caddy/Caddyfile 2>/dev/null || docker exec vaultwarden-caddy-1 caddy reload --config /etc/caddy/Caddyfile"

Write-Host "Fertig: https://app.scho-home.de"
