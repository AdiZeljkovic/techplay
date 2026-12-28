"""The TechPlay mark as vectors, measured from public/brand/mark.png (256 x 189).
Writes public/company/mark.svg and scripts/company/mark.json (outlines as point lists, for the 3D render).
Usage: mark.py [check]   'check' prints how closely the vectors cover the bitmap."""
import json, math, pathlib, sys
WEB = pathlib.Path(__file__).resolve().parents[2]
W, H = 256.0, 189.0
T = [((28.3, 0), 5), ((256, 0), 0), ((224.9, 45.2), 6), ((136.3, 45.2), 8), ((79.0, 188.1), 0), ((44.0, 138.7), 3.5), ((80.4, 45.2), 0), ((0, 45.2), 0)]
P = [((159.8, 63.4), 5), ((247.0, 122.2), 5), ((110.6, 187.1), 5)]

def fillet(poly, steps=10):
    """every corner with a radius becomes an arc that touches both of its edges"""
    out = []; n = len(poly)
    for i, ((x, y), r) in enumerate(poly):
        if not r: out.append((x, y)); continue
        (ax, ay), _ = poly[i - 1]; (bx, by), _ = poly[(i + 1) % n]
        ux, uy = ax - x, ay - y; vx, vy = bx - x, by - y
        lu, lv = math.hypot(ux, uy), math.hypot(vx, vy); ux, uy, vx, vy = ux / lu, uy / lu, vx / lv, vy / lv
        ang = math.acos(max(-1, min(1, ux * vx + uy * vy))); d = r / math.tan(ang / 2)
        p1 = (x + ux * d, y + uy * d); p2 = (x + vx * d, y + vy * d)
        bis = (ux + vx, uy + vy); lb = math.hypot(*bis); c = (x + bis[0] / lb * r / math.sin(ang / 2), y + bis[1] / lb * r / math.sin(ang / 2))
        a1 = math.atan2(p1[1] - c[1], p1[0] - c[0]); a2 = math.atan2(p2[1] - c[1], p2[0] - c[0]); da = a2 - a1
        while da > math.pi: da -= 2 * math.pi
        while da < -math.pi: da += 2 * math.pi
        out += [(c[0] + r * math.cos(a1 + da * k / steps), c[1] + r * math.sin(a1 + da * k / steps)) for k in range(steps + 1)]
    return out

shapes = [fillet(T), fillet(P)]
d = " ".join("M" + " L".join(f"{x:.2f} {y:.2f}" for x, y in s) + "Z" for s in shapes)
(WEB / "public" / "company").mkdir(parents=True, exist_ok=True)
(WEB / "public" / "company" / "mark.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 189"><path fill="#DC143C" d="{d}"/></svg>\n', encoding="utf-8")
(pathlib.Path(__file__).parent / "mark.json").write_text(json.dumps({"w": W, "h": H, "shapes": shapes}), encoding="utf-8")
(WEB / "app" / "_company" / "mark.ts").write_text(f'/* The TechPlay mark as one path, 256 x 189. Written by scripts/company/mark.py from public/brand/mark.png. */\nexport const MARK = "{d}";\n', encoding="utf-8")
print("mark.svg", len(d), "chars;", [len(s) for s in shapes], "points")
if len(sys.argv) > 1 and sys.argv[1] == "check":
    from PIL import Image, ImageDraw, ImageChops
    K = 4; im = Image.new("L", (int(W * K), int(H * K)), 0); dr = ImageDraw.Draw(im)
    for s in shapes: dr.polygon([(x * K, y * K) for x, y in s], fill=255)
    ref = Image.open(WEB / "public" / "brand" / "mark.png").getchannel("A").resize(im.size, Image.LANCZOS).point(lambda v: 255 if v >= 128 else 0)
    diff = ImageChops.difference(im, ref); bad = sum(1 for v in diff.getdata() if v); tot = sum(1 for v in ref.getdata() if v)
    print(f"mismatch {bad} px of {tot} filled = {100 * bad / tot:.2f}%")
    Image.merge("RGB", (ref, im, im)).save(sys.argv[2])
