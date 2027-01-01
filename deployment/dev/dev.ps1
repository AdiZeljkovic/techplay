# TechPlay dev, on the homelab (LXC 107, 192.168.0.32).
#
#   .\deployment\dev\dev.ps1            start it, send the code, keep sending changes (Ctrl+C stops sending)
#   .\deployment\dev\dev.ps1 -NoWatch   the same, once
#   .\deployment\dev\dev.ps1 -Octane    the same, with the API on Octane as in production
#   .\deployment\dev\dev.ps1 -Build     send the code and put a built copy, as in production, on the domain
#   .\deployment\dev\dev.ps1 -Test      send the code, then run Pint, PHPUnit, tsc and ESLint there
#   .\deployment\dev\dev.ps1 -Stop      switch the box off and give its memory back
#
# The code stays here and git stays here. The box holds a copy that is thrown
# over what was there before, so nothing should be edited on it.
param([switch]$Stop, [switch]$NoWatch, [switch]$Test, [switch]$Octane, [switch]$Build)

$ErrorActionPreference = 'Stop'
$Key  = "$env:USERPROFILE\.ssh\homelab_ed25519"
$Pve  = 'root@192.168.0.100'
$Box  = '192.168.0.32'
$Ct   = 107
$Repo = (Resolve-Path "$PSScriptRoot\..\..").Path
$Opt  = @('-i', $Key, '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8', '-o', 'StrictHostKeyChecking=accept-new')
$SshLine = "ssh -i `"$Key`" -o BatchMode=yes -o ConnectTimeout=8 dev@$Box"

$Git = (Get-Command git -ErrorAction SilentlyContinue).Source
if (-not $Git) { $Git = (Get-ChildItem "$env:LOCALAPPDATA\GitHubDesktop\app-*\resources\app\git\cmd\git.exe" | Select-Object -Last 1).FullName }

function Need($What) { if ($LASTEXITCODE -ne 0) { throw "$What failed (exit $LASTEXITCODE)." } }

if ($Stop) {
    ssh @Opt $Pve "pct status $Ct | grep -q running && pct shutdown $Ct --timeout 60 || true"; Need 'Shutdown'
    'Dev box is off.'; return
}

# Programs talk on stderr without anything being wrong (npm warnings, a host
# that is asleep), and 'Stop' would treat that as a crash. Exit codes decide.
$ErrorActionPreference = 'Continue'
ssh @Opt $Pve "pct status $Ct | grep -q running || pct start $Ct" 2>$null
if ($LASTEXITCODE -ne 0) { Write-Host 'The homelab (192.168.0.100) does not answer. Is it switched on?' -ForegroundColor Red; exit 1 }
foreach ($i in 1..30) { ssh @Opt "dev@$Box" true 2>$null; if ($LASTEXITCODE -eq 0) { break }; Start-Sleep 1 }
Need 'Connecting to the dev box'

$Tmp = Join-Path $env:TEMP 'techplay-dev'
New-Item -ItemType Directory -Force $Tmp | Out-Null
$Utf8 = New-Object Text.UTF8Encoding $false

function Send-Files([string[]]$Files) {
    if (-not $Files) { return }
    [IO.File]::WriteAllText("$Tmp\send.txt", (($Files -join "`n") + "`n"), $Utf8)
    # cmd, because a PowerShell pipe re-encodes bytes as text and ruins the archive.
    cmd /c "tar.exe -C `"$Repo`" -cf - -T `"$Tmp\send.txt`" | $SshLine `"tar -xf - -C /srv/techplay --no-same-owner`""
    Need 'Sending files'
}

function Send-Everything {
    # What git tracks plus what is new and not ignored: no .env, vendor or builds.
    $all = & $Git -C $Repo -c core.quotepath=off ls-files -co --exclude-standard -- backend frontend
    $all = @($all | Sort-Object -Unique | Where-Object { Test-Path -LiteralPath "$Repo\$_" -PathType Leaf })
    Send-Files $all
    # Files sent last time and gone now are removed; anything made on the box stays.
    [IO.File]::WriteAllText("$Tmp\manifest.txt", (($all -join "`n") + "`n"), $Utf8)
    cmd /c "type `"$Tmp\manifest.txt`" | $SshLine `"cd /srv/techplay && LC_ALL=C sort -u > .manifest.new && { [ ! -f .manifest ] || LC_ALL=C comm -23 .manifest .manifest.new | tr '\n' '\0' | xargs -0 -r rm -f --; } && mv .manifest.new .manifest`""
    Need 'Removing deleted files'
    "Sent $($all.Count) files."
}

function Run-Script($Name) {
    cmd /c "type `"$PSScriptRoot\$Name`" | $SshLine `"tr -d '\r' > /tmp/$Name && bash /tmp/$Name`""
    Need $Name
}

Send-Everything
Run-Script 'after-sync.sh'

if ($Test) {
    # A failing test is an answer, so it is an exit code rather than an exception.
    cmd /c "type `"$PSScriptRoot\check.sh`" | $SshLine `"tr -d '\r' > /tmp/check.sh && bash /tmp/check.sh`""
    exit $LASTEXITCODE
}

$root = "root@$Box"
if ($Build) {
    Write-Host 'Building (a minute or two; the domain keeps showing the previous build)...'
    ssh @Opt $root techplay-build
    exit $LASTEXITCODE
}
$mode = if ($Octane) { 'octane' } else { 'fpm' }
ssh @Opt $root "techplay-mode $mode"; Need "Switching the API to $mode"
ssh @Opt $root 'systemctl start techplay-next'; Need 'Starting the frontend'

Write-Host 'Waiting for the site (the first page compiles)...'
$up = $false
foreach ($i in 1..60) { if ((curl.exe -s -o NUL -m 60 -w '%{http_code}' "http://${Box}:3000/") -eq '200') { $up = $true; break }; Start-Sleep 2 }
if ($up) { Write-Host "Site   http://${Box}:3000`nAdmin  http://${Box}:8000/admin" -ForegroundColor Green }
else { Write-Host "The site does not answer yet. Log: ssh $root journalctl -u techplay-next -n 50" -ForegroundColor Yellow }

if ($NoWatch) { return }

Write-Host 'Sending changes as you save. Ctrl+C to stop; the site keeps running until dev.ps1 -Stop.'
$skip = '\\(node_modules|(?<!lang\\)vendor|\.next|\.git|storage\\(logs|framework))(\\|$)|\.env|tsconfig\.tsbuildinfo$|~$|\.tmp$'
$watchers = foreach ($d in 'backend', 'frontend') {
    $w = New-Object IO.FileSystemWatcher "$Repo\$d"
    $w.IncludeSubdirectories = $true; $w.InternalBufferSize = 65536
    foreach ($e in 'Changed', 'Created', 'Deleted', 'Renamed', 'Error') { Register-ObjectEvent $w $e -SourceIdentifier "tp-$d-$e" }
    $w.EnableRaisingEvents = $true; $w
}
try {
    while ($true) {
        Start-Sleep -Milliseconds 400
        $events = @(Get-Event | Where-Object SourceIdentifier -like 'tp-*')
        if (-not $events) { continue }
        $events | ForEach-Object { Remove-Event -EventIdentifier $_.EventIdentifier }

        $paths = @($events | ForEach-Object { $_.SourceEventArgs.FullPath; $_.SourceEventArgs.OldFullPath } | Where-Object { $_ -and $_ -notmatch $skip } | Sort-Object -Unique)
        $lost = @($events | Where-Object SourceIdentifier -like '*-Error').Count -gt 0
        if (-not $paths -and -not $lost) { continue }
        try {
            $folder = @($paths | Where-Object { Test-Path -LiteralPath $_ -PathType Container }).Count -gt 0
            $files = @($paths | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | ForEach-Object { $_.Substring($Repo.Length + 1).Replace('\', '/') })
            $gone = @($paths | Where-Object { -not (Test-Path -LiteralPath $_) })
            # A branch switch, a rename or a deletion: compare everything instead of guessing.
            if ($lost -or $folder -or $gone -or $files.Count -gt 100) { Send-Everything | Out-Null; $what = 'everything' }
            else {
                $ignored = @($files | & $Git -C $Repo -c core.quotepath=off check-ignore --stdin)
                $files = @($files | Where-Object { $ignored -notcontains $_ })
                if (-not $files) { continue }
                Send-Files $files; $what = $files -join ', '
            }
            if ($paths -match 'composer\.lock$|package-lock\.json$|\\migrations\\|resources\\css\\') { Run-Script 'after-sync.sh' }
            # Octane goes on running the code it started with until it is restarted.
            if ($Octane -and ($lost -or $paths -match '\\backend\\')) { ssh @Opt $root 'techplay-mode octane' | Out-Null; Need 'Restarting Octane'; $what += '  (Octane restarted)' }
            Write-Host ("{0:HH:mm:ss}  {1}" -f (Get-Date), $what)
        } catch { Write-Host ("{0:HH:mm:ss}  not sent: {1}" -f (Get-Date), $_.Exception.Message) -ForegroundColor Yellow }
    }
} finally {
    Get-EventSubscriber | Where-Object SourceIdentifier -like 'tp-*' | Unregister-Event
    $watchers | Where-Object { $_ -is [IO.FileSystemWatcher] } | ForEach-Object { $_.Dispose() }
}
