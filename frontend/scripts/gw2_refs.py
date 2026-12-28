"""app/gw2/refs.json: the icon of every Guild Wars 2 profession, from ArenaNet's public API. Usage: python gw2_refs.py"""
import json, os, urllib.request

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app", "gw2", "refs.json")
req = urllib.request.Request("https://api.guildwars2.com/v2/professions?ids=all", headers={"User-Agent": "Mozilla/5.0", "Accept": "application/json"})
with urllib.request.urlopen(req, timeout=60) as f:
    refs = {"professions": {p["id"]: {"icon": p.get("icon_big") or p.get("icon")} for p in json.load(f)}}
with open(OUT, "w", encoding="utf-8") as f:
    json.dump(refs, f, ensure_ascii=False, separators=(",", ":"))
print(len(refs["professions"]), "professions")
