# Rebuilds and restarts this prototype on :3210. Only stops what is listening on that port.
. "E:\Projekti\Redizajn\web\tools.ps1"
Set-Location "E:\Projekti\Redizajn\web"
Get-NetTCPConnection -LocalPort 3210 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
npx next build 2>&1 | Select-Object -Last 3
Start-Process -FilePath "E:\Projekti\Redizajn\.tools\node\node.exe" -ArgumentList "node_modules/next/dist/bin/next", "start", "-p", "3210", "-H", "127.0.0.1" -WorkingDirectory "E:\Projekti\Redizajn\web" -WindowStyle Hidden
$ok = $false
1..40 | ForEach-Object { if (-not $ok) { try { if ((Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:3210/' -TimeoutSec 3).StatusCode -eq 200) { $ok = $true } } catch { Start-Sleep 1 } } }
"server up: $ok"
