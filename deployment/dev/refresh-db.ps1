# Replaces the dev database with a fresh copy of production, without the people.
#
# The cleaning happens on production, inside the SELECTs (export-clean-db.sh),
# and the result is piped straight through to the dev box: nothing is written to
# this computer or left on the server. Production is only read.
# Programs write notices to stderr, which 'Stop' would treat as a crash; the
# exit codes are what is checked.
$ErrorActionPreference = 'Continue'
$Prod = "ssh -i `"$env:USERPROFILE\.ssh\techplay_deploy`" -o BatchMode=yes root@46.224.110.57"
$Dev  = "ssh -i `"$env:USERPROFILE\.ssh\homelab_ed25519`" -o BatchMode=yes root@192.168.0.32"

cmd /c "type `"$PSScriptRoot\restore-db.sh`" | $Dev `"tr -d '\r' > /root/restore-db.sh`""
if ($LASTEXITCODE) { throw 'The dev box does not answer. Start it with dev.ps1 -NoWatch.' }

$export = 'f=$(mktemp) && tr -d ''\r'' > $f && cd / && { bash $f; r=$?; rm -f $f; exit $r; } | gzip -1'
cmd /c "type `"$PSScriptRoot\export-clean-db.sh`" | $Prod `"$export`" | $Dev `"bash /root/restore-db.sh`""
if ($LASTEXITCODE) { throw 'The copy failed. The previous dev database is still in place.' }

# The copy has no usable password in it, so give the owner's account one.
$login = '. /root/dev-secrets; cd /srv/techplay/backend; sudo -u dev P=$LOGIN_PASS php artisan tinker --execute=''DB::table("users")->where("id",1)->update(["password"=>Hash::make(getenv("P"))]);'' >/dev/null; sudo -u dev php artisan migrate --force --no-interaction | tail -1; sudo -u dev php artisan cache:clear -q; echo "Login: user1@dev.invalid / $LOGIN_PASS"'
cmd /c "echo $([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($login))) | $Dev `"base64 -d -i | bash`""
