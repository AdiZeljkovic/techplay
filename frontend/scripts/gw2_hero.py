"""Snapshots for the Hero pages. Public reads only.
refs.json, story.json, legendary.json, armour.json in app/gw2; ach.json in public/gw2 (fetched by the Achievements pages).
hero.json is the sample account: every item, boss, chapter and price is the game's own; which of them the sample has is chosen here."""
import json, os, re, time, urllib.error, urllib.request

T = "https://api-beta.techplay.gg/api/v1/gw2/public"
G = "https://api.guildwars2.com/v2"
HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(HERE, "..", "app", "gw2")
PUB = os.path.join(HERE, "..", "public", "gw2")

def get(u, soft=False):
    r = urllib.request.Request(u, headers={"User-Agent": "techplay-prototype", "Accept": "application/json"})
    try:
        with urllib.request.urlopen(r, timeout=60) as f:
            return json.load(f)
    except urllib.error.HTTPError:
        if soft: return None
        raise

def chunks(ids, n=200):
    for i in range(0, len(ids), n):
        yield ids[i:i + n]

def many(path, ids):
    out = []
    for c in chunks(ids):
        out += get(f"{G}/{path}?ids=" + ",".join(map(str, c)))
    return out

def save(folder, name, data):
    json.dump(data, open(os.path.join(folder, name), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(name, os.path.getsize(os.path.join(folder, name)) // 1024, "KB")

def human(s):
    t = " ".join(w.capitalize() if w not in ("of", "the", "and") else w for w in s.replace("_", " ").split()).replace("Ii", "II")
    return t[:1].upper() + t[1:]

# Small references
profs = {p["id"]: {"icon": p.get("icon_big") or p.get("icon")} for p in get(f"{G}/professions?ids=all")}
raids = [{"id": r["id"], "name": human(r["id"]), "wings": [{"id": w["id"], "name": human(w["id"]), "events": [{"id": e["id"], "name": human(e["id"]), "type": e["type"]} for e in w["events"]]} for w in r["wings"]]} for r in get(f"{G}/raids?ids=all")]
bosses = [{"id": b, "name": human(b)} for b in get(f"{G}/worldbosses")]
dungeons = [{"id": d["id"], "name": human(d["id"]), "paths": [{"id": p["id"], "type": p["type"]} for p in d["paths"]]} for d in get(f"{G}/dungeons?ids=all")]
crafts = [{"id": c, "name": human(c)} for c in get(f"{G}/dailycrafting")]
chests = [{"id": c, "name": human(re.sub(r"_heros_choice_chest$", "", c))} for c in get(f"{G}/mapchests")]
cur = [{"id": c["id"], "name": c["name"], "icon": c["icon"]} for c in get(f"{G}/currencies?ids=all") if c["name"] in ("Fractal Relic", "Pristine Fractal Relic", "Unstable Fractal Essence")]
save(APP, "refs.json", {"professions": profs, "raids": raids, "bosses": bosses, "dungeons": dungeons, "crafts": crafts, "chests": chests, "currencies": cur})

# Achievements: groups, categories, tier points, titles
groups = get(f"{G}/achievements/groups?ids=all")
cats = {c["id"]: c for c in get(f"{G}/achievements/categories?ids=all")}
all_ids = get(f"{G}/achievements")
defs = many("achievements", all_ids)
tiers = {}
for a in defs:
    tiers[a["id"]] = [[t["count"], t["points"]] for t in a.get("tiers", [])] + ([a["point_cap"]] if a.get("point_cap") else [])
hidden = {a["id"] for a in defs if "Hidden" in a.get("flags", [])}
daily = {a["id"] for a in defs if "Daily" in a.get("flags", [])}
names = {a["id"]: a["name"] for a in defs}
titles = [{"id": t["id"], "name": t["name"], "ach": (t.get("achievements") or [t.get("achievement")])[0]} for t in get(f"{G}/titles?ids=all") if t.get("achievements") or t.get("achievement")]
titles = [dict(t, name=re.sub(r"<[^>]+>", "", t["name"]), achName=re.sub(r"<[^>]+>", "", names.get(t["ach"]))) for t in titles if t["ach"] in names]
out = []
for g in sorted(groups, key=lambda x: x.get("order", 0)):
    cl = []
    for cid in g["categories"]:
        c = cats.get(cid)
        if not c or c["id"] == 88: continue
        ids = [a for a in c["achievements"] if a not in daily]
        if ids: cl.append({"id": c["id"], "name": c["name"], "icon": c.get("icon"), "ids": ids})
    if cl: out.append({"id": g["id"], "name": g["name"], "description": g.get("description", ""), "retired": g["name"] == "Historical", "icon": cl[0]["icon"], "cats": cl})
save(PUB, "ach.json", {"groups": out, "tiers": tiers, "hidden": sorted(hidden), "titles": titles})

# Story
seasons = sorted(get(f"{G}/stories/seasons?ids=all"), key=lambda s: s["order"])
stories = get(f"{G}/stories?ids=all")
quests = many("quests", get(f"{G}/quests"))
by = {}
for q in quests:
    by.setdefault(q["story"], []).append(q["id"])
story = [{"id": s["id"], "name": s["name"], "order": s["order"], "stories": [{"id": st["id"], "name": st["name"], "timeline": st.get("timeline"), "level": st.get("level"), "races": st.get("races", []), "order": st.get("order", 0), "quests": by.get(st["id"], [])} for st in sorted((x for x in stories if x["season"] == s["id"]), key=lambda x: x.get("order", 0))]} for s in seasons]
save(APP, "story.json", story)

# Ascended armour by weight and stats
items = []
first = get(f"{T}/craftable?rarity=Ascended&type=Armor&page=1")["data"]
items += first["items"]
for p in range(2, first["pages"] + 1):
    time.sleep(1.2); items += get(f"{T}/craftable?rarity=Ascended&type=Armor&page={p}")["data"]["items"]
slug = {i["id"]: i for i in items}
full = many("items", [i["id"] for i in items])
stat_ids = sorted({i["details"]["infix_upgrade"]["id"] for i in full if i["details"].get("infix_upgrade")})
stats = {s["id"]: s["name"] for s in many("itemstats", stat_ids)}
SLOTS = ["Helm", "Shoulders", "Coat", "Gloves", "Leggings", "Boots"]
armour = {}
for i in full:
    d = i["details"]
    if d.get("type") not in SLOTS or not d.get("infix_upgrade"): continue
    st = stats.get(d["infix_upgrade"]["id"], "").replace("'s", "")
    if not st: continue
    armour.setdefault(d["weight_class"], {}).setdefault(st, {}).setdefault(d["type"], {"id": i["id"], "name": i["name"], "slug": slug[i["id"]]["slug"], "icon": i["icon"]})
armour = {w: {s: v for s, v in sorted(x.items()) if len(v) == 6} for w, x in armour.items()}
save(APP, "armour.json", armour)
print({w: len(x) for w, x in armour.items()})
