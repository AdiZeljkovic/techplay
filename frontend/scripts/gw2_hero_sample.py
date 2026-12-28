"""hero.json, the sample account: every item, boss, chapter and price is the game's own; which of them the sample has is chosen here. Run after gw2_hero.py."""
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

SLOTS = ["Helm", "Shoulders", "Coat", "Gloves", "Leggings", "Boots"]
load = lambda n: json.load(open(os.path.join(APP, n), encoding="utf-8"))
refs, armour, story = load("refs.json"), load("armour.json"), load("story.json")
cur = refs["currencies"]

def scan(want):
    found = {}
    for start in range(10000, 16000, 200):
        for i in get(f"{G}/items?ids=" + ",".join(map(str, range(start, start + 200))), soft=True) or []:
            k = want(i)
            if k and k not in found: found[k] = i
        if len(found) >= 6: break
    return found
pick = lambda i: {"id": i["id"], "name": i["name"], "icon": i["icon"], "rarity": i["rarity"]}
exo = scan(lambda i: i["details"].get("type") if i["type"] == "Armor" and i["rarity"] == "Exotic" and i["details"].get("weight_class") == "Heavy" and i["details"].get("type") in SLOTS and i["name"].startswith("Berserker") else None)
if len(exo) < 6:
    exo = {**scan(lambda i: i["details"].get("type") if i["type"] == "Armor" and i["rarity"] == "Exotic" and i["details"].get("weight_class") == "Heavy" and i["details"].get("type") in SLOTS else None), **exo}
def ascended_kit():
    trinkets, backs = [], []
    for start in range(36000, 100000, 200):
        for i in get(f"{G}/items?ids=" + ",".join(map(str, range(start, start + 200))), soft=True) or []:
            if i["rarity"] == "Ascended" and i.get("icon") and "NoSell" in i.get("flags", []) or i["rarity"] == "Ascended" and i.get("icon"):
                if i["type"] == "Trinket": trinkets.append(i)
                if i["type"] == "Back": backs.append(i)
        if backs and {"Accessory", "Amulet", "Ring"} <= {i["details"]["type"] for i in trinkets} and sum(i["details"]["type"] == "Accessory" for i in trinkets) >= 2: break
    kinds = {}
    for i in trinkets: kinds.setdefault(i["details"]["type"], []).append(i)
    return [kinds["Accessory"][0], kinds["Accessory"][1], kinds["Amulet"][0], kinds["Ring"][0]], backs[:1]
trk, bk = ascended_kit()
asc = armour["Heavy"].get("Berserker") or next(iter(armour["Heavy"].values()))
ascI = lambda s: {"id": asc[s]["id"], "name": asc[s]["name"], "icon": asc[s]["icon"], "rarity": "Ascended"}
tI = lambda x: {"id": x["id"], "name": x["name"], "icon": x["icon"], "rarity": x["rarity"]}
ring = {"id": 0, "name": "Exotic ring", "icon": None, "rarity": "Exotic"}
gearA = {"Helm": pick(exo["Helm"]), "Shoulders": pick(exo["Shoulders"]), "Coat": ascI("Coat"), "Gloves": ascI("Gloves"), "Leggings": ascI("Leggings"), "Boots": pick(exo["Boots"]), "Backpack": tI(bk[0]) if bk else None, "Accessory1": tI(trk[0]), "Accessory2": tI(trk[1]), "Amulet": tI(trk[2]), "Ring1": tI(trk[3]), "Ring2": None}
gearB = {s: pick(exo[s]) for s in SLOTS}
gearB.update({"Backpack": None, "Accessory1": tI(trk[0]), "Accessory2": None, "Amulet": None, "Ring1": None, "Ring2": None})
legend = json.load(open(os.path.join(APP, "legendary.json"), encoding="utf-8")) if os.path.exists(os.path.join(APP, "legendary.json")) else []
minis = many("minis", get(f"{G}/minis")[:120])
mp = {p["id"]: p for p in get(f"{G}/commerce/prices?ids=" + ",".join(str(m["item_id"]) for m in minis if m.get("item_id")), soft=True) or []}
cheap = sorted([(mp[m["item_id"]]["sells"]["unit_price"], m) for m in minis if m.get("item_id") in mp and mp[m["item_id"]]["sells"]["unit_price"]], key=lambda x: x[0])[:3]
skinp = {p["id"]: p for p in get(f"{G}/commerce/prices?ids=" + ",".join(str(i["id"]) for i in exo.values()), soft=True) or []}
tp_items = many("items", [19721, 19976, 46731])
seen = []
for s in story[:6]:
    for st in s["stories"]:
        if st["races"] and "Human" not in st["races"]: continue
        seen += st["quests"][: max(1, len(st["quests"]) * 3 // 4)]
lengths = {k: len(get(f"{G}/{k}")) for k in ("skins", "minis", "outfits", "titles")}
hero = {
    "chars": [
        {"name": "Sample Hero", "profession": "Guardian", "race": "Human", "level": 80, "gear": gearA, "weapons": [1, 2], "agony": 20, "crafting": [{"discipline": "Armorsmith", "rating": 400, "active": True}, {"discipline": "Jeweler", "rating": 400, "active": True}]},
        {"name": "Sample Ranger", "profession": "Ranger", "race": "Sylvari", "level": 80, "gear": gearB, "weapons": [0, 2], "agony": 0, "crafting": [{"discipline": "Huntsman", "rating": 500, "active": True}]},
        {"name": "Sample Alt", "profession": "Necromancer", "race": "Norn", "level": 64, "gear": {s: None for s in gearA}, "weapons": [0, 2], "agony": 0, "crafting": []},
    ],
    "fractal": 24, "dailyAp": 8640, "monthlyAp": 420, "wvw": 112,
    "access": ["GuildWars2", "HeartOfThorns", "PathOfFire", "EndOfDragons"],
    "raids": ["vale_guardian", "gorseval", "sabetha", "slothasor"], "bosses": ["shadow_behemoth", "the_shatterer", "fire_elemental", "svanir_shaman_chief"], "dungeons": ["ac_story", "cm_story"],
    "crafted": ["charged_quartz_crystal"], "chests": ["verdant_brink_heros_choice_chest", "crystal_oasis_heros_choice_chest"],
    "wallet": {str(c["id"]): a for c, a in zip(cur, (1840, 96, 212))},
    "stock": {"19700": 420, "19699": 310, "19722": 140, "19724": 80, "19725": 55, "19721": 62},
    "armory": {str(l["id"]): 1 for l in [x for x in legend if x["type"] == "Weapon"][:1] + [x for x in legend if x["type"] == "UpgradeComponent"][:1]},
    "armoryMax": len(legend),
    "seen": seen,
    "collections": {"skins": [3120, lengths["skins"]], "minis": [214, lengths["minis"]], "outfits": [31, lengths["outfits"]], "titles": [118, lengths["titles"]]},
    "cheapest": {"minis": [{"id": m["item_id"], "name": m["name"], "icon": m.get("icon"), "price": p} for p, m in cheap], "skins": [{"id": i["id"], "name": i["name"], "icon": i["icon"], "price": skinp[i["id"]]["sells"]["unit_price"]} for i in list(exo.values())[:3] if i["id"] in skinp], "outfits": []},
    "tp": {"coins": 18450, "waiting": [{"id": tp_items[0]["id"], "name": tp_items[0]["name"], "icon": tp_items[0]["icon"], "count": 12}], "buys": [{"id": tp_items[1]["id"], "name": tp_items[1]["name"], "icon": tp_items[1]["icon"], "price": 3050, "quantity": 2}], "sells": [{"id": tp_items[2]["id"], "name": tp_items[2]["name"], "icon": tp_items[2]["icon"], "price": 840, "quantity": 25}]},
    "history": [{"name": "Unlocked the Jackal", "date": "2026-10-28"}, {"name": "Coat turned ascended", "date": "2026-10-19"}, {"name": "Gloves turned ascended", "date": "2026-10-12"}],
    "weeks": [[1, 3], [0, 5], [2, 7], [1, 2]],
}
save(APP, "hero.json", hero)
s = json.load(open(os.path.join(APP, "sample.json"), encoding="utf-8"))
below = [{"slot": k, "rarity": v["rarity"]} for k, v in gearA.items() if v and v["rarity"] not in ("Ascended", "Legendary")]
LABEL = {"Ring1": "First ring", "Ring2": "Second ring", "Accessory1": "First accessory", "Accessory2": "Second accessory", "Backpack": "Back item"}
s["gear"] = {"character": "Sample Hero", "ascended": sum(1 for v in gearA.values() if v and v["rarity"] in ("Ascended", "Legendary")), "total": 12, "below": [{"slot": LABEL.get(b["slot"], b["slot"]), "rarity": b["rarity"]} for b in below], "empty": [LABEL.get(k, k) for k, v in gearA.items() if v is None], "agony": 20, "fractal": 24, "disciplines": 2}
json.dump(s, open(os.path.join(APP, "sample.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("sample gear", s["gear"]["ascended"], s["gear"]["empty"], [b["slot"] for b in s["gear"]["below"]])
