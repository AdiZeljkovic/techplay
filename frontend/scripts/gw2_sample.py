"""Builds sample.json from _raw.json and insights.json. Every title, step, track and place is the game's own; only the progress numbers are chosen here."""
import json, os, re, urllib.request

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app", "gw2")
raw = json.load(open(os.path.join(OUT, "_raw.json"), encoding="utf-8"))
maps = json.load(open(os.path.join(OUT, "insights.json"), encoding="utf-8"))
REGION = {"Tyria": "Central Tyria", "Maguuma": "Heart of Thorns", "Desert": "Path of Fire", "Tundra": "Icebrood Saga", "Jade": "End of Dragons", "Sky": "Secrets of the Obscure", "Wild": "Janthir Wilds", "Magic": "Visions of Eternity"}

def obj(title, period, current, claimed=False):
    o = next(x for x in raw["objectives"] if x["title"] == title)
    n = re.search(r"\d+", title)
    target = int(n.group()) if n else 1
    return {"id": o["id"], "title": title, "track": o["track"], "acclaim": o["acclaim"], "current": target if current is None else current, "target": target, "claimed": claimed, "period": period}

vault = [
    obj("Perform 3 Combo Skills in Combat", "daily", None),
    obj("Complete 3 Events", "daily", 1),
    obj("Craft 10 Items", "daily", 4),
    obj("Defeat 50 Veteran-Rank Enemies", "weekly", 31),
    obj("Complete 5 Bounty Missions in Crystal Oasis or Group Events", "weekly", 2),
    obj("Complete Any Raid Encounter", "weekly", 0),
]

picks = {8293: 1, 2613: 1, 7208: 1, 3420: 1, 8173: 3, 6448: 1}
nearly = []
for a in raw["achievements"]:
    if a["id"] not in picks:
        continue
    n, left = len(a["steps"]), picks[a["id"]]
    nearly.append({"id": a["id"], "name": a["name"], "current": n - left, "max": n, "points": a["points"], "region": REGION.get(a["region"]), "requirement": a["requirement"], "steps": a["steps"], "done": list(range(n - left)), "icon": a["icon"]})
nearly.sort(key=lambda x: (x["max"] - x["current"], x["id"]))

tracks = json.load(urllib.request.urlopen(urllib.request.Request("https://api.guildwars2.com/v2/masteries?ids=all", headers={"User-Agent": "techplay-prototype"}), timeout=40))
paid = {}
for i, t in enumerate(sorted(tracks, key=lambda x: x["id"])):
    n = len(t["levels"])
    paid[str(t["id"])] = n if i % 3 == 0 else max(0, n - 1 - i % 4)
regions = [("Central Tyria", 42, 38), ("Heart of Thorns", 57, 49), ("Path of Fire", 31, 30), ("Icebrood Saga", 16, 16), ("End of Dragons", 22, 19)]

keep_open = {"Crystal Oasis", "Desert Highlands", "Auric Basin"}
unlocked = [p["id"] for m in maps if m["name"] not in keep_open for p in m["points"]]

sample = {
    "vault": vault, "weekly": {"current": 2, "target": 3}, "regions": [{"region": r, "earned": e, "spent": s} for r, e, s in regions], "paid": paid, "nearly": nearly,
    "mounts": ["raptor", "springer", "skimmer", "jackal"],
    "gear": {"character": "Sample Hero", "ascended": 9, "total": 14, "below": [{"slot": "Helm", "rarity": "Exotic"}, {"slot": "Boots", "rarity": "Exotic"}, {"slot": "Second ring", "rarity": "Exotic"}, {"slot": "Back item", "rarity": "Exotic"}, {"slot": "Amulet", "rarity": "Exotic"}], "empty": [], "agony": 20, "fractal": 24, "disciplines": 1},
    "unlocked": unlocked,
}
json.dump(sample, open(os.path.join(OUT, "sample.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("nearly", [(x["name"], x["max"] - x["current"]) for x in nearly])
print("open", sum(len(m["points"]) for m in maps if m["name"] in keep_open), [(m["name"], len(m["points"])) for m in maps if m["name"] in keep_open])
print("acclaim", [(o["title"], o["acclaim"]) for o in vault])
