"""Snapshots for the GW2 Advisor preview. Public reads only.
insights.json: every mastery insight with its coordinates and nearest waypoint, from TechPlay's public API.
sample.json: the sample account. Titles, steps, tracks and rewards are the game's own, only the progress is made up, and the page says so."""
import json, os, time, urllib.request

T = "https://api-beta.techplay.gg/api/v1/gw2/public"
G = "https://api.guildwars2.com/v2"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app", "gw2")

def get(u):
    r = urllib.request.Request(u, headers={"User-Agent": "techplay-prototype", "Accept": "application/json"})
    with urllib.request.urlopen(r, timeout=40) as f:
        return json.load(f)

# Insights
regions = get(T + "/insights")["data"]
maps = []
for reg in regions:
    for m in reg["maps"]:
        time.sleep(1.25)
        d = get(f"{T}/insights/{m['id']}")["data"]
        maps.append({
            "id": d["id"], "name": d["name"], "slug": d["slug"], "region": reg["region"], "label": reg["label"], "rect": d["continent_rect"],
            "points": [{"id": i["id"], "at": i["coord"], "wp": (i.get("nearest_waypoint") or {}).get("name"), "code": (i.get("nearest_waypoint") or {}).get("chat_link"), "far": (i.get("nearest_waypoint") or {}).get("distance")} for i in d["insights"] if i.get("coord")],
        })
json.dump(maps, open(os.path.join(OUT, "insights.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("maps", len(maps), "points", sum(len(m["points"]) for m in maps))

# Vault objectives, real titles and acclaim
ids = get(G + "/wizardsvault")["objectives"]
objs = get(G + "/wizardsvault/objectives?ids=" + ",".join(map(str, ids[:200])))
pve = [o for o in objs if o.get("track") == "PvE"]
print("objectives", len(objs), "pve", len(pve), [o["title"] for o in pve[:14]])

# Achievements with the game's own step text, that pay a mastery point
every = get(G + "/achievements")
found = []
SKIP = {"IgnoreNearlyComplete", "Hidden", "Daily", "Weekly", "Monthly", "Repeatable", "Pvp", "RequiresUnlock"}
for start in range(2400, min(len(every), 7400), 200):
    for a in get(G + "/achievements?ids=" + ",".join(map(str, every[start:start + 200]))):
        bits = [b.get("text") for b in a.get("bits", []) if b.get("type") == "Text" and b.get("text")]
        pay = [r for r in a.get("rewards", []) if r.get("type") == "Mastery"]
        if len(bits) >= 4 and len(bits) == len(a.get("bits", [])) and pay and not SKIP & set(a.get("flags", [])):
            found.append({"id": a["id"], "name": a["name"], "requirement": a.get("requirement", ""), "icon": a.get("icon"), "steps": bits, "region": pay[0].get("region"), "points": sum(t.get("points", 0) for t in a.get("tiers", []))})
print("achievements", len(found))
for f in found[:40]:
    print(f["id"], f["name"], f["region"], len(f["steps"]), f["steps"][0][:50])

json.dump({"objectives": pve, "achievements": found}, open(os.path.join(OUT, "_raw.json"), "w", encoding="utf-8"), ensure_ascii=False)
