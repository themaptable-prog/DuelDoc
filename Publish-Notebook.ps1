# Run with PowerShell 7 from the extracted repository.
$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot 'cloud')
try {
    if (!(Test-Path wrangler.jsonc)) { throw 'Restore your existing private cloud/wrangler.jsonc from your deployment checkout.' }
    $config = Get-Content wrangler.jsonc -Raw | ConvertFrom-Json -AsHashtable
    $binding = @($config.d1_databases | Where-Object { $_.binding -ceq 'DB' })
    if ($config.name -ne 'dueldoc-notebook' -or $binding.Count -ne 1 -or
        $binding[0].database_name -ne 'dueldoc-notebook' -or !($binding[0].database_id -as [guid])) {
        throw 'Expected the existing dueldoc-notebook Worker and its configured DB binding.'
    }
    git ls-files --error-unmatch -- wrangler.jsonc *> $null
    if ($LASTEXITCODE -eq 0) {
        git rm --cached -- wrangler.jsonc
        if ($LASTEXITCODE -ne 0) { throw 'Could not remove private Wrangler settings from the Git index.' }
    }
    git check-ignore --quiet -- wrangler.jsonc
    if ($LASTEXITCODE -ne 0) { throw 'The private Wrangler configuration must be ignored before syncing this checkout.' }
    node --test test/notebook.test.mjs test/gmail.test.mjs test/pwa.test.mjs test/index.test.mjs test/connection.test.mjs test/resume.test.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Local release checks failed.' }
    $hostName = 'notebook.themaptable.com'
    $routes = @($config.routes | Where-Object { $null -ne $_ })
    if ($config.route) { $routes += $config.route; $config.Remove('route') }
    $matching = @($routes | Where-Object { $_.pattern -eq $hostName -or $_ -eq $hostName })
    if ($matching.Count -eq 0) { $routes += @{pattern=$hostName; custom_domain=$true} }
    elseif ($matching.Count -ne 1 -or !$matching[0].custom_domain) { throw 'Review the existing route for notebook.themaptable.com before continuing.' }
    $config.routes = $routes
    $config.workers_dev = $true
    $config.assets.directory = './.site'
    if (!$config.build) { $config.build = @{command='node prepare-editor.mjs'} }
    node prepare-editor.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Could not assemble the original editor for the branded address.' }
    $config | ConvertTo-Json -Depth 100 | Set-Content -Encoding utf8 wrangler.jsonc
    npx --yes wrangler@4 d1 migrations apply DB --remote
    if ($LASTEXITCODE -ne 0) { throw 'Cloudflare did not apply the device-transfer migration.' }
    npx --yes wrangler@4 deploy
    if ($LASTEXITCODE -ne 0) { throw 'Cloudflare deployment failed. Check the active zone and Wrangler account.' }
    $lastCheck = ''
    for ($attempt=0; $attempt -lt 24; $attempt++) {
        try {
            $version = Invoke-RestMethod "https://$hostName/api/version" -TimeoutSec 6
            if ($version.release -eq '2026.12.27.10') {
                Write-Host "Notebook release verified at https://$hostName/. Sync the public release files to GitHub Pages."
                return
            }
            $lastCheck = "The hostname returned release $($version.release)."
        } catch { $lastCheck = $_.Exception.Message }
        Start-Sleep 5
    }
    throw "Worker deployed. This PC could not verify the release: $lastCheck Open https://$hostName/api/version in Chrome. Expected 2026.12.27.10."
}
finally { Pop-Location }
