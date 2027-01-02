#!/usr/bin/env python3
"""TechPlay — is the platform doing what it is supposed to.

That Octane and Reverb and the queue workers are running, that the last backup
is less than a day old and left the machine, that the site answers 200. It is
the only thing watching: Netdata, which used to watch the machine itself, was
removed on 2 Jan 2027. CPU and memory history is in sysstat (`sar -u`, `sar -r`).

    Install (as root):
      install -m 0755 deployment/healthcheck.sh /usr/local/bin/techplay-healthcheck
      echo '*/5 * * * * root /usr/local/bin/techplay-healthcheck' > /etc/cron.d/techplay-healthcheck

## Why it only writes on a change

A check that reports every five minutes trains you to ignore it, and then it is
worth less than nothing — it is noise that looks like diligence. This keeps the
last result on disk and writes a line only when a check crosses from passing to
failing or back. Recovery is written too, because "is it still broken?" is the
next question.

## Whom it tells

The newsroom's private Mattermost channel, through an incoming webhook whose
address is a secret and lives only in /etc/techplay-health.env (root, 600):

    MM_WEBHOOK=https://…

Without that file it only writes the log. `techplay-healthcheck --proba` sends
one test message and checks nothing. A message that cannot be delivered waits in
unsent.json and goes with the next run, because the chat server sits on a
machine at home that is sometimes off.

A new failure is looked at twice, RECHECK_AFTER_S apart, before it counts: a
deploy restarts everything this script asks about, and a message for each one
would teach people to ignore the channel.

What it cannot report is this whole machine being gone. That has to be watched
from outside.
"""
import json
import os
import re
import shutil
import ssl
import socket
import subprocess
import sys
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

STATE = Path("/var/lib/techplay-health/state.json")
LOG = Path("/var/log/techplay-health.log")
CHANNEL_ENV = Path("/etc/techplay-health.env")
UNSENT = Path("/var/lib/techplay-health/unsent.json")
UNSENT_MAX = 50
RECHECK_AFTER_S = 45
BACKUP_DIR = Path("/var/backups/techplay")
BACKUP_MAX_AGE_H = 26  # nightly at 03:15, so 26 hours is one missed run
CERT_WARN_DAYS = 14
DISK_WARN_PCT = 85
QUEUE_WARN = {"default": 1000, "live": 200}  # poslova na cekanju; preko toga worker ne stize ili stoji


def sh(cmd, timeout=20):
    """Run a command, return (ok, stdout). Never raises — a broken check must
    report as a failed check, not as a crashed script."""
    try:
        r = subprocess.run(cmd, shell=True, capture_output=True, text=True, timeout=timeout)
        return r.returncode == 0, (r.stdout or "").strip()
    except Exception as e:
        return False, str(e)


def http_status(url, host=None, timeout=15):
    req = urllib.request.Request(url, headers={"Host": host} if host else {})
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE  # we are talking to ourselves over loopback
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=ctx) as r:
            return r.status
    except urllib.error.HTTPError as e:
        return e.code
    except Exception:
        return 0


# ── the checks ───────────────────────────────────────────────────────────────
#
# Each returns (ok: bool, detail: str). Detail is shown only when failing, so
# it should say what would help at 3am, not restate the check's name.

def check_supervisor():
    ok, out = sh("supervisorctl status")
    if not out:
        return False, "supervisorctl gave no output"
    down = [ln.split()[0] for ln in out.splitlines() if "RUNNING" not in ln]
    return (not down), "ne radi: " + ", ".join(down) if down else ""


def check_pm2():
    # pm2 je per-korisnik, a od 28.08.2026 frontend i bot rade kao `techplay`,
    # ne kao root. `pm2 jlist` kao root od tada vraca praznu listu i provjera je
    # javljala pad na sistemu koji radi — sto je gore od provjere koja ne
    # postoji, jer se nauci da se ignorise.
    ok, out = sh("sudo -u techplay -H pm2 jlist")
    try:
        procs = json.loads(out or "[]")
    except Exception:
        return False, "pm2 jlist nije dao ispravan JSON"
    if not procs:
        return False, "pm2 ne vodi nijedan proces"
    down = [p["name"] for p in procs if p.get("pm2_env", {}).get("status") != "online"]
    return (not down), "ne radi: " + ", ".join(down) if down else ""


def check_site():
    code = http_status("https://127.0.0.1/", host="techplay.gg")
    return code == 200, f"techplay.gg vraća {code}"


def check_api():
    code = http_status("http://127.0.0.1:8000/api/v1/games/hub")
    return code == 200, f"API vraća {code}"


def check_consent():
    """Pristanak za Analytics i AdSense odlucuje nginx po drzavi citaoca, na
    /consent, iz dva fajla koja aplikacija ne vidi (deployment/nginx-consent-*).
    Kad se konfiguracija sajta zamijeni bez njih, nista ne pukne: /consent ode
    Nextu, on vrati 404, stranica radi dalje, a Njemacka se mjeri kao Bosna.
    Zato se pita ono sto pita citalac."""
    got = {}
    for country in ("DE", "BA"):
        ok, out = sh(
            "curl -sk --max-time 6 -H 'Host: techplay.gg' "
            f"-H 'CF-IPCountry: {country}' https://127.0.0.1/consent"
        )
        found = re.search(r'analytics_storage:"([a-z]+)"', out or "")
        got[country] = found.group(1) if found else "bez odgovora"
    return got == {"DE": "denied", "BA": "granted"}, (
        f"/consent kaže DE={got['DE']}, BA={got['BA']}, a treba denied i granted; "
        "vidi deployment/nginx-consent-js.conf i nginx-consent-map.conf"
    )


def check_websocket():
    """Reverb answered 404 for months without anybody noticing, because nothing
    ever asked it anything."""
    ok, key = sh("grep -m1 '^REVERB_APP_KEY=' /var/www/techplay/backend/.env | cut -d= -f2-")
    if not key:
        return True, ""  # not configured; not this script's business
    ok, out = sh(
        "curl -s -o /dev/null -w '%{http_code}' --max-time 6 "
        "-H 'Connection: Upgrade' -H 'Upgrade: websocket' "
        "-H 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==' -H 'Sec-WebSocket-Version: 13' "
        f"--resolve api-beta.techplay.gg:443:127.0.0.1 https://api-beta.techplay.gg/app/{key}"
    )
    return out == "101", f"websocket vraća {out or '—'} umjesto 101"


def last_job_in_journal(unit):
    """Kad je systemd zadnji put zavrsio pokretanje jedinice i kako: (vrijeme, ishod).

    Ishod je systemd-ov JOB_RESULT: 'done' kad je jedinica zavrsila uredno,
    'failed' i ostalo kad nije. Poruka "Starting ..." nosi isti JOB_TYPE, ali
    nema ishoda, pa se preskace: dok jedinica radi, vazi pokretanje prije njega.
    """
    _, out = sh(f"journalctl --no-pager -q -o json -n 6 UNIT={unit} JOB_TYPE=start")
    for line in reversed(out.splitlines()):
        try:
            entry = json.loads(line)
            if entry.get("JOB_RESULT"):
                when = datetime.fromtimestamp(int(entry["__REALTIME_TIMESTAMP"]) / 1e6)
                return when, entry["JOB_RESULT"]
        except Exception:
            continue
    return None, ""


def check_backup():
    """Da li je kopija napravljena i, vaznije, da li je otisla s masine.

    Ovo je gledalo u /var/backups/techplay i trazilo da tamo nesto stoji. Od
    28.08.2026 to je naopako: kopija se poslije uspjesnog slanja **brise** s
    diska, pa prazan direktorij znaci da je sve proslo, a pun znaci da nesto
    nije otislo. Stara provjera bi od sada javljala pad svaku noc kad sve radi.

    Istina se cita iz systemd-a: kad je jedinica zadnji put zavrsila i kako.
    Skript izlazi s 2 kad kopija ne napusti masinu, pa 'success' ovdje znaci i
    da je napravljena i da je na Storage Boxu.
    """
    ok, out = sh("systemctl show techplay-backup.service "
                 "--property=Result,ExecMainExitTimestamp,ExecMainStatus --value")
    if not ok or not out:
        return False, "ne mogu procitati stanje techplay-backup.service"

    lines = [l.strip() for l in out.splitlines()]
    result = lines[0] if lines else ""
    stamp = lines[1] if len(lines) > 1 else ""
    status = lines[2] if len(lines) > 2 else ""

    if stamp:
        try:
            # systemd daje npr. "Fri 2026-08-29 02:31:44 UTC"
            when = datetime.strptime(" ".join(stamp.split()[1:3]), "%Y-%m-%d %H:%M:%S")
            age_h = (datetime.now() - when).total_seconds() / 3600
        except Exception:
            return False, f"ne razumijem vrijeme zadnjeg backupa: {stamp}"

        if result != "success" or status not in ("0", ""):
            # Izlaz 2 je skriptova rijec za "nije otislo s masine".
            why = "nije prenesen na Storage Box" if status == "2" else f"zavrsio s {result}/{status}"
            return False, f"zadnji backup ({age_h:.0f} h) {why}"
    else:
        # Poslije restarta masine systemd vise ne zna kad je jedinica zadnji put
        # zavrsila: polje je prazno do sljedeceg nocnog pokretanja. Tako je
        # 30.12.2026, poslije restarta zbog zakrpa, ovdje pisalo da backup "jos
        # nijednom nije zavrsio", osam sati nakon sto je uredno otisao na Storage
        # Box. Journal prezivi restart, pa se tada pita on.
        when, how = last_job_in_journal("techplay-backup.service")
        if when is None:
            return False, "backup jos nijednom nije zavrsio"
        age_h = (datetime.now() - when).total_seconds() / 3600
        if how != "done":
            return False, (f"zadnji backup ({age_h:.0f} h) nije uspio ({how}) "
                           "— journalctl -u techplay-backup -n 40")

    if age_h >= BACKUP_MAX_AGE_H:
        return False, f"zadnji uspjesan backup star {age_h:.0f} h"

    leftovers = 0
    if BACKUP_DIR.exists():
        leftovers = len([d for d in BACKUP_DIR.iterdir()
                         if d.is_dir() and d.name.startswith("20")])
    extra = f", {leftovers} neposlanih na disku" if leftovers else ""

    return True, f"zadnji backup prije {age_h:.0f} h, prenesen{extra}"


def check_certificate():
    try:
        ctx = ssl.create_default_context()
        with socket.create_connection(("127.0.0.1", 443), timeout=10) as sock:
            with ctx.wrap_socket(sock, server_hostname="techplay.gg") as ssock:
                not_after = ssock.getpeercert()["notAfter"]
        expires = datetime.strptime(not_after, "%b %d %H:%M:%S %Y %Z").replace(tzinfo=timezone.utc)
        days = (expires - datetime.now(timezone.utc)).days
        return days > CERT_WARN_DAYS, f"certifikat ističe za {days} dana"
    except Exception as e:
        return False, f"certifikat se ne može pročitati: {e}"


_JOBS = None


def jobs():
    """(neuspjelih, ceka na default, ceka na live), ili () kad se ne moze
    procitati. Jedno dizanje frameworka odgovara na sve tri provjere ispod, pa
    skripta po pokretanju kosta jedno, kao i prije."""
    global _JOBS
    if _JOBS is None:
        ok, out = sh(
            "cd /var/www/techplay/backend && sudo -u www-data php artisan tinker "
            "--execute='echo \"q=\".\\Illuminate\\Support\\Facades\\DB::table(\"failed_jobs\")->count()"
            ".\",\".\\Illuminate\\Support\\Facades\\Queue::size(\"default\")"
            ".\",\".\\Illuminate\\Support\\Facades\\Queue::size(\"live\");' 2>/dev/null | tail -1",
            timeout=60,
        )
        m = re.search(r"q=(\d+),(\d+),(\d+)", out or "")
        _JOBS = tuple(int(x) for x in m.groups()) if m else ()
    return _JOBS


def check_failed_jobs():
    if not jobs():
        return True, ""  # could not read; not worth an alert of its own
    n = jobs()[0]
    return n < 20, f"{n} neuspjelih poslova u redu"


def check_queues():
    """Stoji li red. Worker koji visi ne pada: supervisor ga vodi kao RUNNING,
    neuspjelih poslova nema, a poslovi se samo gomilaju — objava ne stigne na
    Discord, mail za potvrdu adrese ne krene. Jedini trag je duzina reda."""
    if not jobs():
        return True, ""
    waiting = {"default": jobs()[1], "live": jobs()[2]}
    long = [f"{name}: {n}" for name, n in waiting.items() if n > QUEUE_WARN[name]]
    return (not long), "poslovi cekaju (" + ", ".join(long) + ") — supervisorctl status; tail storage/logs/worker.log"


def check_disk():
    """Pun disk ne javlja nista dok baza ne stane. Na 85 % ostaju dani, ne sati."""
    disk = shutil.disk_usage("/")
    pct = round(disk.used * 100 / disk.total)
    return pct < DISK_WARN_PCT, f"disk je {pct} % pun — du -xh / --max-depth=2 | sort -h | tail"


def check_scheduler():
    """Kuca li raspored. Cron koji stane nista ne javi: sajt radi, a objave po
    rasporedu, podsjetnici i ciscenje se vise nikad ne dese."""
    beat = Path("/var/www/techplay/backend/storage/framework/scheduler-heartbeat")
    if not beat.exists():
        return False, "raspored nikad nije otkucao — provjeri crontab -l -u www-data"
    age = int(datetime.now().timestamp() - beat.stat().st_mtime)
    return age < 600, f"raspored stoji {age // 60} min — provjeri crontab -l -u www-data"


def check_units():
    """Servisi koje niko drugi ne gleda. logrotate je u decembru 2026. padao
    svake noci, a vidjelo se samo u systemctl --failed."""
    ok, out = sh("systemctl --failed --no-legend --plain")
    down = [ln.split()[0] for ln in out.splitlines() if ln.strip()]
    return (not down), "pali servisi: " + ", ".join(down) if down else ""


def check_glitchtip():
    """Prati li nas jos iko.

    Ovo je jedina provjera koja gleda alat za pracenje gresaka, i postoji zato
    sto je 29.08.2026. GlitchTip bio mrtav sat vremena a da niko nije mogao
    saznati. Postgres slusa i na docker0 bridgeu, digao se tri sekunde prije
    Dockera, bind je pao uz WARNING (ne gresku) i baza je nastavila normalno.
    GlitchTip je od tada dobijao Connection refused.

    Nista nije vristalo: `docker ps` je javljao healthy, web je vracao 200,
    kontejneri su imali nula restarta. Jedini vidljivi trag bio je 30 od 34
    petstotinke u nginx logu na /api/2/envelope — dakle same prijave gresaka
    koje nikad nisu stigle.

    Zato se ne gleda ni HTTP status ni stanje kontejnera, nego jedino sto ne moze
    lagati: moze li proces stvarno procitati svoju bazu.
    """
    ok, out = sh(
        "docker exec glitchtip-web-1 ./manage.py shell -c "
        "'from apps.issue_events.models import Issue; print(Issue.objects.count())' 2>&1 | tail -1",
        timeout=45,
    )

    if not ok:
        return False, "GlitchTip ne odgovara — greske se nigdje ne biljeze"

    if not re.fullmatch(r"\d+", (out or "").strip()):
        return False, f"GlitchTip ne moze do baze: {(out or '').strip()[:80]}"

    return True, ""


CHECKS = [
    ("supervisor", check_supervisor),
    ("pm2", check_pm2),
    ("sajt", check_site),
    ("api", check_api),
    ("websocket", check_websocket),
    ("pristanak", check_consent),
    ("backup", check_backup),
    ("certifikat", check_certificate),
    ("redovi", check_failed_jobs),
    ("red-ceka", check_queues),
    ("disk", check_disk),
    ("raspored", check_scheduler),
    ("servisi", check_units),
    ("glitchtip", check_glitchtip),
]


# Sta pise u kanalu, za ljude koji ne znaju imena provjera: (kad padne, kad se vrati).
SAYS = {
    "supervisor": ("Jedan od programa na serveru ne radi", "Programi na serveru opet rade"),
    "pm2": ("Sajt ili Discord bot ne radi", "Sajt i Discord bot opet rade"),
    "sajt": ("Sajt techplay.gg se ne otvara", "Sajt techplay.gg se opet otvara"),
    "api": ("Sajt ne dobija podatke (API ne radi)", "Sajt opet dobija podatke (API radi)"),
    "websocket": ("Poruke i obavijesti na sajtu ne stižu uživo", "Poruke i obavijesti opet stižu uživo"),
    "pristanak": ("Pitanje za kolačiće ne radi kako treba", "Pitanje za kolačiće opet radi"),
    "backup": ("Rezervna kopija nije uspjela", "Rezervna kopija je opet uredna"),
    "certifikat": ("Sigurnosni certifikat sajta treba obnoviti", "Sigurnosni certifikat je uredan"),
    "redovi": ("Previše pozadinskih poslova je propalo", "Pozadinski poslovi su opet uredni"),
    "red-ceka": ("Pozadinski poslovi kasne", "Pozadinski poslovi više ne kasne"),
    "disk": ("Ponestaje mjesta na disku", "Na disku opet ima mjesta"),
    "raspored": ("Zakazane objave i poslovi stoje", "Zakazane objave i poslovi opet idu"),
    "servisi": ("Pao je sistemski servis", "Sistemski servisi opet rade"),
    "glitchtip": ("Dnevnik grešaka (GlitchTip) ne radi", "Dnevnik grešaka (GlitchTip) opet radi"),
}
# Ove dvije zovu sve u kanalu, jer bez toga telefon ne zazvoni.
WAKES = {"sajt", "api"}


def webhook():
    try:
        m = re.search(r"^MM_WEBHOOK=[\"']?(https?://[^\s\"']+)", CHANNEL_ENV.read_text(encoding="utf-8"), re.M)
        return m.group(1) if m else None
    except OSError:
        return None


def post(text):
    """Posalje jednu poruku. Adresu ne ispisuje ni kad pukne: ko je ima, pise u kanal."""
    req = urllib.request.Request(
        webhook(), data=json.dumps({"username": "Professor Buffy", "text": text}).encode("utf-8"),
        headers={"Content-Type": "application/json", "User-Agent": "healthcheck/1"},
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status == 200
    except Exception as e:
        print(f"poruka nije poslana: {type(e).__name__} {getattr(e, 'code', '')}".rstrip(), file=sys.stderr)
        return False


def say(name, ok, detail):
    now = datetime.now(ZoneInfo("Europe/Sarajevo"))
    when = f"{now.day}. {now.month}. u {now:%H:%M}"
    down, up = SAYS.get(name, (f"Provjera {name} ne prolazi", f"Provjera {name} opet prolazi"))
    if ok:
        return f"🟢 **{up}** ({when})"
    call = "@channel " if name in WAKES else ""
    return f"🔴 {call}**{down}** ({when})" + (f"\n`{detail.replace('`', '')}`" if detail else "")


def tell(messages):
    """Novo i ono sto je ostalo od prosli put, kao jedna poruka."""
    if not webhook():
        return
    try:
        waiting = json.loads(UNSENT.read_text(encoding="utf-8"))
    except Exception:
        waiting = []
    waiting = (waiting + messages)[-UNSENT_MAX:]
    if not waiting:
        return
    if post("\n\n".join(waiting)):
        UNSENT.unlink(missing_ok=True)
    else:
        UNSENT.parent.mkdir(parents=True, exist_ok=True)
        UNSENT.write_text(json.dumps(waiting, ensure_ascii=False), encoding="utf-8")


def run(fn):
    try:
        return fn()
    except Exception as e:  # a check that throws is a check that failed
        return False, f"provjera pukla: {e}"


def record(lines):
    """Promjene idu u zapis, s vremenom: sta je palo i kad, sta se vratilo i kad.

    Vraca False ako se u fajl ne moze pisati. Tada se promjena ne pamti kao
    zapisana, pa je sljedece pokretanje, za pet minuta, proba zapisati opet.
    """
    stamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    try:
        with LOG.open("a", encoding="utf-8") as fh:
            for line in lines:
                fh.write(f"{stamp}  {line}\n")
        return True
    except OSError as e:
        print(f"ne mogu pisati u {LOG}: {e}", file=sys.stderr)
        return False


def main():
    global _JOBS

    if "--proba" in sys.argv[1:]:
        if not webhook():
            sys.exit(f"nema MM_WEBHOOK u {CHANNEL_ENV}")
        sent = post("✅ **Proba:** ovdje će stizati obavijest kad nešto na TechPlay serveru padne i kad se vrati.")
        print("poslano" if sent else "nije poslano")
        sys.exit(0 if sent else 1)

    previous = {}
    if STATE.exists():
        try:
            previous = json.loads(STATE.read_text(encoding="utf-8"))
        except Exception:
            previous = {}

    results = {name: run(fn) for name, fn in CHECKS}

    fresh = [name for name, (ok, _) in results.items() if not ok and previous.get(name) is True]
    if fresh:
        time.sleep(RECHECK_AFTER_S)
        _JOBS = None
        results.update({name: run(fn) for name, fn in CHECKS if name in fresh})

    lines, messages = [], []
    for name, (ok, detail) in results.items():
        # First run records state without writing it down: there is no
        # transition yet, only what was already so when the script arrived.
        if previous.get(name) in (True, False) and previous[name] != ok:
            lines.append(f"RADI   {name} — opet radi" if ok else f"PAO    {name} — {detail}")
            messages.append(say(name, ok, detail))
        print(f"{'OK  ' if ok else 'FAIL'}  {name}{'' if ok else '  — ' + detail}")

    saved = {name: ok for name, (ok, _) in results.items()}
    if lines and not record(lines):
        messages = []
        for name, ok in saved.items():
            if previous.get(name) in (True, False) and previous[name] != ok:
                saved[name] = previous[name]

    STATE.parent.mkdir(parents=True, exist_ok=True)
    STATE.write_text(json.dumps(saved), encoding="utf-8")
    tell(messages)
    sys.exit(0 if all(ok for ok, _ in results.values()) else 1)


if __name__ == "__main__":
    main()
