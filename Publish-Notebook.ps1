#requires -Version 7.2
# Standalone publisher for an existing Dual Doc Worker. The release installer runs this in its isolated source folder.
[CmdletBinding()]
param([string]$SettingsFile = (Join-Path $PSScriptRoot 'cloud/wrangler.jsonc'),[switch]$Checked)
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$false
$version='2027.01.02.1'
$name='dueldoc-notebook'
$hostnameDD='notebook.themaptable.com'
$script:phaseDD='Cloudflare preflight'
function Confirm-DDAction([string]$Word,[string]$Description) {
    Write-Host $Description -ForegroundColor Yellow
    if ((Read-Host "Type $Word to continue, or press Enter to stop").Trim() -cne $Word) {throw 'Stopped by choice.'}
}
function Get-DDContent($Response) {
    if ($Response.Content -is [byte[]]) {return [Text.Encoding]::UTF8.GetString($Response.Content)}
    return [string]$Response.Content
}
function Invoke-DDWrangler([string[]]$Arguments, [switch]$AsJson) {
    $base=@('--yes','wrangler@4.177.0')
    if ($AsJson) {
        $out = & $script:ddNpx @base @Arguments
        if ($LASTEXITCODE -ne 0) {throw "Wrangler failed during $script:phaseDD (exit $LASTEXITCODE)."}
        try { return (($out -join [Environment]::NewLine) | ConvertFrom-Json -AsHashtable -Depth 60) }
        catch {throw "Expected JSON from Wrangler during $script:phaseDD. Raw output withheld to protect account information."}
    } else {
        & $script:ddNpx @base @Arguments | Out-Host
        if ($LASTEXITCODE -ne 0) {throw "Wrangler failed during $script:phaseDD (exit $LASTEXITCODE)."}
    }
}
$oldAccount=$env:CLOUDFLARE_ACCOUNT_ID
$oldMetrics=$env:WRANGLER_SEND_METRICS
$oldCI=$env:CI
$oldBanner=$env:WRANGLER_HIDE_BANNER
$deployed=$false
$privatePath=[IO.Path]::GetFullPath($SettingsFile)
$work=Join-Path ([IO.Path]::GetTempPath()) ('dd-deploy-'+[guid]::NewGuid().ToString('N'))
$newConfig=!(Test-Path -LiteralPath $privatePath)
Push-Location -LiteralPath (Join-Path $PSScriptRoot 'cloud')
try {
    $env:WRANGLER_SEND_METRICS='false'
    $env:WRANGLER_HIDE_BANNER='true'
    $script:ddNpx=(Get-Command $(if ($IsWindows) {'npx.cmd'} else {'npx'}) -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source
    if (!$Checked) {
        $tests=@(Get-ChildItem 'test/*.test.mjs' -File | ForEach-Object FullName)
        & node --test @tests
        if ($LASTEXITCODE -ne 0) {throw 'Release checks failed.'}
    }
    $cfg=Get-Content -Raw -LiteralPath 'wrangler.example.jsonc' | ConvertFrom-Json -AsHashtable
    $dbID=$null
    if (!$newConfig) {
        try {$existing=Get-Content -LiteralPath $privatePath -Raw | ConvertFrom-Json -AsHashtable -Depth 80}
        catch {throw 'Cannot read cloud/wrangler.jsonc. Check its JSON syntax locally. Never paste credentials into chat.'}
        $db=@($existing.d1_databases | Where-Object { $_.binding -ceq 'DB' })
        if ($existing.name -cne $name -or $db.Count -ne 1 -or $db[0].database_name -cne $name) {throw 'This configuration does not match the dueldoc-notebook Worker and its DB binding. No cloud changes made.'}
        $dbID=$db[0].database_id
        if (!($dbID -as [guid])) {throw 'Your existing DB binding has no valid database_id. Restore the existing D1 UUID in cloud/wrangler.jsonc.'}
        if ($existing.account_id) {$env:CLOUDFLARE_ACCOUNT_ID=$existing.account_id}
        if ($existing.d1_databases.Count -ne 1 -or $existing.env -or $existing.kv_namespaces -or $existing.r2_buckets -or $existing.durable_objects -or $existing.services) {throw 'Extra Worker resources detected. Review these deployment settings before replacing this Worker.'}
        foreach ($r in @($existing.routes)+@($existing.route)) {
            if ($null -ne $r -and $r -ne $hostnameDD -and $r.pattern -ne $hostnameDD) {throw 'Additional Worker routes found. Stopping to protect them.'}
        }
        if ($existing.ContainsKey('workers_dev')) {$cfg.workers_dev=[bool]$existing.workers_dev}
    }
    Write-Host 'Checking Wrangler and Cloudflare access. npm may download Wrangler 4.177.0.'
    Write-Host 'If your browser asks to connect Wrangler, choose the Cloudflare account that owns the existing Worker. Do not enter Gmail app credentials.'
    $script:phaseDD='Cloudflare authentication'
    try {$userInfo=Invoke-DDWrangler @('whoami','--json') -AsJson} catch {$userInfo=$null}
    if (!$userInfo.loggedIn) {
        Confirm-DDAction LOGIN 'Cloudflare login is required. Allow Wrangler access in the browser using the account that owns the Worker. Enter no password here. Gmail is separate.'
        Invoke-DDWrangler @('login')
        $userInfo=Invoke-DDWrangler @('whoami','--json') -AsJson
    }
    if (!$userInfo.loggedIn) {throw 'Wrangler did not confirm login.'}
    $accounts=@($userInfo.accounts | Where-Object {$_.id})
    if (!$env:CLOUDFLARE_ACCOUNT_ID -and $accounts.Count -gt 1) {
        for ($j=0;$j -lt $accounts.Count;$j++) {Write-Host ("{0}. {1}" -f ($j+1),$accounts[$j].name)}
        $pick=Read-Host 'Type the number of the Cloudflare account owning dueldoc-notebook. This selects the deployment target for this run only'
        if ($pick -notmatch '^[1-9][0-9]*$' -or [int]$pick -gt $accounts.Count) {throw 'No valid account selected.'}
        $env:CLOUDFLARE_ACCOUNT_ID=$accounts[[int]$pick-1].id
    }
    if (!$env:CLOUDFLARE_ACCOUNT_ID -and $accounts.Count -eq 1) {$env:CLOUDFLARE_ACCOUNT_ID=$accounts[0].id}
    if (!$env:CLOUDFLARE_ACCOUNT_ID) {throw 'No Cloudflare account was available.'}
    $target=@($accounts | Where-Object id -eq $env:CLOUDFLARE_ACCOUNT_ID)
    if (!$target.Count -and $accounts.Count) {throw 'Cloudflare login does not include the configured account.'}
    if ($target.Count) {Write-Host "Selected Cloudflare account for this run only: $($target[0].name)"}
    $script:phaseDD='checking the existing remote D1 database'
    $info=Invoke-DDWrangler @('d1','info',$name,'--json') -AsJson
    if ($info.name -cne $name -or !($info.uuid -as [guid]) -or ($dbID -and $dbID -ne $info.uuid)) {
        throw 'D1 verification failed. Check your Cloudflare account and restore the original database binding. No replacement database was created.'
    }
    $cfg.d1_databases[0].database_id=$info.uuid
    Write-Host 'Existing D1 database verified. No new database or account identity will be created.'
    $script:phaseDD='checking the existing Worker secret names'
    $secretNames=@(Invoke-DDWrangler @('secret','list','--name',$name,'--format','json') -AsJson | ForEach-Object {$_.name})
    foreach ($key in 'IDENTITY_SECRET','GMAIL_SENDER_OAUTH') {
        if ($secretNames -cnotcontains $key) {throw "Missing $key. Check the selected Worker. Restore the existing secret using Cloudflare before retrying. Never generate a new identity secret for existing users."}
    }
    Write-Host 'The identity and Gmail bindings are present. Secret values are never requested.'
    if ($newConfig) {
        Confirm-DDAction CONFIG 'cloud/wrangler.jsonc is missing. Create a private ignored file using the verified existing D1 database and the project template. This does not create any Cloudflare resources.'
        [IO.File]::WriteAllText($privatePath,($cfg|ConvertTo-Json -Depth 50))
    }
    $enableSearch=$false
    $cfg.vars['PRODUCT_SEARCH_MODE']='off'
    if ($secretNames -cnotcontains 'TAVILY_API_KEY'){
        Write-Host 'Optional search sends user-approved product terms and retailer domains to Tavily. No recurring searches. Manual prices, links and scanning always work.'
        Write-Host 'LIGHT enables limited keyless trials (12 combinations per search). SEARCH configures your own Tavily key after publishing for regular use. Provider quotas and pricing apply.'
        $answer=(Read-Host 'Type LIGHT, SEARCH, or press Enter to keep online product search off').Trim().ToUpperInvariant()
        if ($answer -eq 'LIGHT') { $cfg.vars['PRODUCT_SEARCH_MODE']='light' }
        elseif ($answer -eq 'SEARCH') { $enableSearch=$true }
        elseif ($answer) { throw 'Unknown selection. Run again with LIGHT, SEARCH or Enter.' }
    } else {Write-Host 'Using the existing Tavily search key. Searches run only when started by a user.'}
    $script:phaseDD='preparing the isolated Worker deployment'
    [void][IO.Directory]::CreateDirectory($work)
    # Only ship reviewed application assets. Never upload additional local files.
    foreach($item in @('worker.mjs','editor-api.mjs','products.mjs','sharing.mjs','gmail.mjs','migrations','public','prepare-editor.mjs')) {
        Copy-Item -LiteralPath $item -Destination $work -Recurse
    }
    & node prepare-editor.mjs
    if ($LASTEXITCODE -ne 0) {throw 'Worker asset preparation failed.'}
    Copy-Item -LiteralPath '.site' -Destination $work -Recurse -Force
    [void]$cfg.Remove('build')
    [IO.File]::WriteAllText((Join-Path $work 'wrangler.jsonc'),($cfg|ConvertTo-Json -Depth 50))
    Push-Location -LiteralPath $work
    try {
        $script:phaseDD='Wrangler dry run'
        Invoke-DDWrangler @('deploy','--dry-run','--no-autoconfig','--keep-vars')
        $script:phaseDD='listing pending migrations'
        Write-Host 'Wrangler will check the migration ledger. Only the DEPLOY step applies pending migrations.'
        Invoke-DDWrangler @('d1','migrations','list','DB','--remote')
        Write-Host 'From v2026.12.30.2 expect only 0008_editor.sql, or no migrations on a rerun. Stop if the list or destination is unexpected.'
        Write-Host "Worker $name   Domain $hostnameDD   Version $version" -ForegroundColor Cyan
        Write-Host 'Email unlock lets the Worker retrieve an encrypted copy of the notebook key after email approval. Mailbox access can grant access to enrolled cloud notes.' -ForegroundColor Yellow
        Write-Host 'Existing notebooks stay unchanged until their owners enable email unlock. Save a recovery key and any irreplaceable device copies before updating.'
        if($secretNames -cnotcontains 'NOTEBOOK_WRAP_KEY'){
            Write-Host 'First setup will generate a separate Worker secret for email unlock if no saved keys exist. No secret needs to be typed or pasted.'
        }
        Confirm-DDAction DEPLOY 'Apply the pending D1 migrations, configure email unlock and publish the editor and Worker. This changes the live service.'
        $env:CI='true'
        $script:phaseDD='applying pending D1 migrations'
        Invoke-DDWrangler @('d1','migrations','apply','DB','--remote','--force')
        if($secretNames -cnotcontains 'NOTEBOOK_WRAP_KEY'){
            $script:phaseDD='checking for previously enrolled notebooks'
            $result=@(Invoke-DDWrangler @('d1','execute','DB','--remote','--command','SELECT COUNT(*) AS enrolled FROM email_keys','--json') -AsJson)
            if($result.Count -ne 1 -or $result[0].success -ne $true -or $result[0].results.Count -ne 1 -or [string]$result[0].results[0].enrolled -cne '0'){
                throw 'Could not confirm an empty email key table. Restore the original NOTEBOOK_WRAP_KEY in Cloudflare. No replacement was generated.'
            }
            $script:phaseDD='creating the first email unlock secret'
            $names=@(Invoke-DDWrangler @('secret','list','--name',$name,'--format','json') -AsJson | ForEach-Object {$_.name})
            if ($names -cnotcontains 'NOTEBOOK_WRAP_KEY'){
                Write-Host 'Creating NOTEBOOK_WRAP_KEY privately in Cloudflare. Keep this secret in place for future upgrades.'
                [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32)) | & $script:ddNpx --yes wrangler@4.177.0 secret put NOTEBOOK_WRAP_KEY --name $name | Out-Null
                if($LASTEXITCODE -ne 0){throw 'Could not save the new Worker secret. Check Cloudflare permissions and rerun the installer.'}
                $names=@(Invoke-DDWrangler @('secret','list','--name',$name,'--format','json') -AsJson | ForEach-Object {$_.name})
                if($names -cnotcontains 'NOTEBOOK_WRAP_KEY'){throw 'Cloudflare did not confirm the Worker secret. Check secret names and rerun.'}
            }
        } else {Write-Host 'Using the existing NOTEBOOK_WRAP_KEY without changing it.'}
        $script:phaseDD='deploying the Worker'
        Invoke-DDWrangler @('deploy','--no-autoconfig','--keep-vars')
        $deployed=$true
        if ($enableSearch) {
            $script:phaseDD='optional product search'
            Write-Host 'Paste only a Tavily API key in the private prompt. Do not use your Cloudflare, Gmail or notebook credentials.'
            Remove-Item Env:CI -ErrorAction SilentlyContinue
            Invoke-DDWrangler @('secret','put','TAVILY_API_KEY','--name',$name)
            $env:CI='true'
        }
    } finally {Pop-Location}
    $script:phaseDD='verifying the branded site'
    $site="https://$hostnameDD"
    for ($attempt=1;$attempt -le 12;$attempt++) {
        try {
            $stamp=[guid]::NewGuid().ToString('N')
            $v=Invoke-RestMethod -Uri "$site/api/version?check=$stamp" -TimeoutSec 8 -MaximumRedirection 0
            if ($v.release -ne $version) {throw 'Previous release still active.'}
            if($v.emailUnlockConfigured -ne $true){throw 'Email unlock is not configured.'}
            $page=Invoke-WebRequest -Uri "$site/?check=$stamp" -TimeoutSec 8 -MaximumRedirection 0
            $worker=Invoke-WebRequest -Uri "$site/sw.js?check=$stamp" -TimeoutSec 8 -MaximumRedirection 0
            $js=Invoke-WebRequest -Uri "$site/studio.js?check=$stamp" -TimeoutSec 8 -MaximumRedirection 0
            $divider=Invoke-WebRequest -Uri "$site/rail.js?check=$stamp" -TimeoutSec 8 -MaximumRedirection 0
            $sharing=Invoke-WebRequest -Uri "$site/sharing-ui.js?check=$stamp" -TimeoutSec 8 -MaximumRedirection 0
            $shopping=Invoke-WebRequest -Uri "$site/shop-ui.js?check=$stamp" -TimeoutSec 8 -MaximumRedirection 0
            $recent=Invoke-WebRequest -Uri "$site/recent.js?check=$stamp" -TimeoutSec 8 -MaximumRedirection 0
            $controls=Invoke-WebRequest -Uri "$site/controls.js?check=$stamp" -TimeoutSec 8 -MaximumRedirection 0
            $products=Invoke-WebRequest -Uri "$site/sourcing.js?check=$stamp" -TimeoutSec 8 -MaximumRedirection 0
            $desk=Invoke-WebRequest -Uri "$site/desk.js?check=$stamp" -TimeoutSec 8 -MaximumRedirection 0
            if ((Get-DDContent $desk) -like '*function mountDesk*' -and (Get-DDContent $products) -like '*function mountSourcing*' -and (Get-DDContent $recent) -like '*globalThis.DDRecent*' -and (Get-DDContent $controls) -like '*globalThis.DDControls*' -and (Get-DDContent $shopping) -like '*function reviewTime*'  -and (Get-DDContent $sharing) -like '*function attachSharing*' -and (Get-DDContent $divider) -like '*function attachDivider*' -and (Get-DDContent $page) -like "*Dual Doc v$version*" -and (Get-DDContent $worker) -like "*$version*" -and (Get-DDContent $js) -like '*function mountStudio*') {
                Write-Host "Verified $site/   v$version   Editor, Worker and offline release agree. Email unlock is configured." -ForegroundColor Green
                return
            }
        }catch{}
        Write-Host "Waiting for DNS and release propagation. Check $attempt of 12."
        if ($attempt -lt 12) {Start-Sleep -Seconds 5}
    }
    if($v.release -eq $version -and $v.emailUnlockConfigured -ne $true){throw 'The release is live but the Worker cannot read a valid NOTEBOOK_WRAP_KEY. Check the original Cloudflare secret. Do not replace an existing key.'}
    throw "The upload completed but verification is pending. Check $site/api/version from another network. Expect $version. Keep browser storage intact."
} catch {
    Write-Warning "Stage: $script:phaseDD. Deployment returned success: $deployed."
    throw "Cloudflare step: $script:phaseDD. Deployment command succeeded: $deployed. $($_.Exception.Message)"
} finally {
    Pop-Location
    $env:CLOUDFLARE_ACCOUNT_ID=$oldAccount
    $env:WRANGLER_SEND_METRICS=$oldMetrics
    $env:CI=$oldCI
    $env:WRANGLER_HIDE_BANNER=$oldBanner
    if ([IO.Directory]::Exists($work)) {[IO.Directory]::Delete($work,$true)}
}
