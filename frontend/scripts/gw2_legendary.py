"""legendary.json: all legendaries in the armory, what each recipe is and where it comes from. Public reads, kept under the API's limit."""
import json, os, time, urllib.error, urllib.request

T = "https://api-beta.techplay.gg/api/v1/gw2/public"
G = "https://api.guildwars2.com/v2"
APP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app", "gw2")
CRAFT = {"Charged Quartz Crystal", "Glob of Elder Spirit Residue", "Lump of Mithrillium", "Spool of Silk Weaving Thread", "Spool of Thick Elonian Cord"}

def get(u, soft=False):
    r = urllib.request.Request(u, headers={"User-Agent": "techplay-prototype", "Accept": "application/json"})
    try:
        with urllib.request.urlopen(r, timeout=60) as f:
            return json.load(f)
    except urllib.error.HTTPError as e:
        if soft and e.code in (404, 422): return None
        raise

arm = get(f"{G}/legendaryarmory?ids=all")
ids = [a["id"] for a in arm]
items = {}
for i in range(0, len(ids), 200):
    for x in get(f"{G}/items?ids=" + ",".join(map(str, ids[i:i + 200]))):
        items[x["id"]] = x
out, sources = [], {}
def walk(n, gates):
    if n.get("name") in CRAFT: gates[n["name"]] = gates.get(n["name"], 0) + n.get("needed", 1)
    for k in n.get("children", []) or []: walk(k, gates)
def forges(n, got):
    f = n.get("forge")
    if f: got.append(f)
    for k in n.get("children", []) or []: forges(k, got)
for a in arm:
    x = items.get(a["id"])
    if not x: continue
    time.sleep(1.15)
    d = None
    for tryit in range(3):
        try: d = get(f"{T}/recipe/{a['id']}", soft=True); break
        except urllib.error.HTTPError as e:
            if e.code == 429: time.sleep(30)
            else: raise
    data = (d or {}).get("data") or {}
    tree = data.get("tree") or {}
    plan = "forge" if tree.get("forge") else ("recipe" if data.get("craftable") else None)
    gates = {}
    if plan: walk(tree, gates)
    got = []
    if plan: forges(tree, got)
    if tree.get("forge"):
        f = tree["forge"]; k = f.get("source_label") or "An editor's entry"
        s = sources.setdefault(k, {"label": k, "url": f.get("source_url"), "recipes": 0, "as_of": f.get("checked_at")}); s["recipes"] += 1
    out.append({"id": a["id"], "name": x["name"], "slug": (data.get("item") or {}).get("slug"), "type": x["type"], "subtype": (x.get("details") or {}).get("type"), "icon": x.get("icon"), "max": a["max_count"], "plannable": plan, "gates": [{"name": k, "needed": v} for k, v in gates.items()]})
json.dump(out, open(os.path.join(APP, "legendary.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
json.dump(sorted(sources.values(), key=lambda s: -s["recipes"]), open(os.path.join(APP, "forge-sources.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("legendaries", len(out), "plannable", sum(1 for x in out if x["plannable"]), "sources", len(sources))
