"""Renders the owl ranks into public/ranks/o, the same files the voxel set has in public/ranks/v:
<slug>.webp (still, 384), <slug>-mini.webp (bust for 24 to 44 px, 128), <slug>-idle.webp (loop, 280, 16 fps), <slug>-reveal.webp (plays once, 280, 16 fps).
The owl for each rank is the one the owner approved on 2026-12-12 (workspace/sova-rangovi/pregled-20-sova.png).
Usage: owl_run.py <still|idle|reveal|all> [slug ...]"""
import pathlib, subprocess, sys, time
from PIL import Image

HERE = pathlib.Path(__file__).parent
WEB = HERE.parents[2]
SET = WEB.parent / "workspace" / "sova-rangovi" / "meshy" / "set"
FRAMES = WEB.parent / "workspace" / "sova-rangovi" / "_frames"
OUT = WEB / "public" / "ranks" / "o"
BLENDER = r"C:\Program Files\Blender Foundation\Blender 5.2\blender.exe"

# era colours from the voxel set (scripts/blender/rank2.py ERA, the mid tone)
BRONZE, SILVER, GOLD, DIAMOND, MYTHIC, LEGEND, SUMMIT = "#D9782E", "#B8C6D8", "#FFB81E", "#3AAEF5", "#B04CF5", "#FF4A2A", "#FFE08A"
OWLS = [  # rank slug, Meshy file stem, era colour
    ("insert-coin", "TokenWise_Owl_1111200058", BRONZE), ("player-one", "Pixel_Hoot_Champion_1111200702", BRONZE), ("extra-life", "Pixel_Owl_Player_1111214346", BRONZE),
    ("combo", "Turbo_Owl_Mascot_1111220501", SILVER), ("power-up", "Pixel_Heart_Owl_Masco_1111212419", SILVER), ("high-score", "Score_Buff_Owl_1111205111", SILVER),
    ("boss-fight", "Crimson_Owl_Guardian_1111222916", GOLD), ("secret-level", "Owl_Keymaster_1111221717", GOLD), ("speedrunner", "Turbo_Timekeeper_1112051710", GOLD),
    ("hardcore", "Cyber_Owl_Gamer_1112005652", DIAMOND), ("new-game-plus", "Gamer_Owl_Mascot_1111205718", DIAMOND), ("perfect-run", "Starbound_Owl_Hero_1112174456", DIAMOND),
    ("completionist", "Gemstone_Gamer_Owl_1112174008", MYTHIC), ("hall-of-fame", "Champion_Owl_Mascot_1112172615", MYTHIC), ("final-boss", "Cyber_Owl_Guardian_1112171300", MYTHIC),
    ("true-ending", "Gamer_Owl_Mascot_1112172133", LEGEND), ("legendary", "Golden_Owl_Guardian_1111221143", LEGEND), ("godlike", "Golden_Owl_Guardian_1112181414", LEGEND),
    ("endgame", "Turbo_Hoot_1112164441", SUMMIT), ("eternal", "Royal_Owl_Commander_1112181646", SUMMIT),
]

def run(slug, stem, era, mode):
    t = time.time(); dest = FRAMES / f"{slug}-{mode}" if mode not in ("still", "bust") else FRAMES / "still"
    glb = SET / f"Meshy_AI_{stem}_texture.glb"
    p = subprocess.run([BLENDER, "-b", "--factory-startup", "--python", str(HERE / "owl_rank.py"), "--", str(glb), slug, era, str(dest), mode],
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    ok = f"RENDERED {slug} {mode}" in p.stdout + p.stderr
    print(slug, mode, "ok" if ok else "FAILED", f"{time.time() - t:.0f}s", flush=True)
    if not ok: print("\n".join(l for l in (p.stdout + p.stderr).splitlines() if "Error" in l or "Traceback" in l)[-1200:]); return
    OUT.mkdir(parents=True, exist_ok=True)
    if mode == "bust":
        im = Image.open(dest / f"{slug}-bust.png").convert("RGBA").resize((128, 128), Image.LANCZOS)
        fade = Image.linear_gradient("L").resize((128, 128)).point(lambda v: 255 if v < 170 else int(255 * (255 - v) / 85))  # the cut at the chest fades out
        im.putalpha(Image.composite(im.getchannel("A"), Image.new("L", im.size, 0), fade)); im.save(OUT / f"{slug}-mini.webp", quality=90, method=6)
    elif mode == "still":
        im = Image.open(dest / f"{slug}.png").convert("RGBA").resize((384, 384), Image.LANCZOS)
        im.save(OUT / f"{slug}.webp", quality=90, method=6)
    else:
        # 16 fps at 280 px: the owl's detail made 24 fps at 320 px weigh a megabyte a loop; this lands near the voxel set's weight.
        # A reveal plays once and rests on the earned rank; an idle loops forever.
        files = sorted(dest.glob(f"{slug}_*.png")); fr = [Image.open(p).convert("RGBA").resize((280, 280), Image.LANCZOS) for p in files]
        dur = [1000 // 16] * len(fr); once = mode == "reveal"
        if once: dur[-1] = 60000
        out = OUT / f"{slug}-{mode}.webp"; fr[0].save(out, save_all=True, append_images=fr[1:], duration=dur, loop=1 if once else 0, quality=80, method=4)
        print("packed", len(fr), "frames", out.stat().st_size // 1024, "KB", flush=True)

mode, only = sys.argv[1], set(sys.argv[2:])
for slug, stem, era in OWLS:
    if only and slug not in only: continue
    for m in (["still", "bust", "idle", "reveal"] if mode == "all" else [mode]):
        run(slug, stem, era, m)
