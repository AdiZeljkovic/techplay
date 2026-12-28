"""One sheet of every Meshy owl, front view, numbered in the order they were made (Meshy's timestamp in the file name).
Usage: owl_sheet.py <shots_dir> <out.png> [front|34]"""
import re, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

src, out = Path(sys.argv[1]), Path(sys.argv[2]); view = sys.argv[3] if len(sys.argv) > 3 else "front"
shots = sorted(src.glob(f"*-{view}.png"), key=lambda p: re.search(r"_(\d{10})-", p.name).group(1))
COLS, T, PAD, LAB = 5, 300, 16, 54
rows = (len(shots) + COLS - 1) // COLS
sheet = Image.new("RGB", (COLS * (T + PAD) + PAD, rows * (T + LAB + PAD) + PAD), (14, 13, 19))
d = ImageDraw.Draw(sheet)
try: f1, f2 = ImageFont.truetype("segoeuib.ttf", 18), ImageFont.truetype("segoeui.ttf", 14)
except OSError: f1 = f2 = ImageFont.load_default()
for i, p in enumerate(shots):
    x, y = PAD + (i % COLS) * (T + PAD), PAD + (i // COLS) * (T + LAB + PAD)
    d.rounded_rectangle((x, y, x + T, y + T), 12, fill=(26, 24, 34))
    im = Image.open(p).convert("RGBA"); bb = im.getbbox()
    if bb: im = im.crop(bb)
    im.thumbnail((T - 20, T - 20)); sheet.paste(im, (x + (T - im.width) // 2, y + (T - im.height) // 2), im)
    name = re.sub(r"_\d{10}-.*$", "", p.name).replace("_", " ")
    d.text((x + 4, y + T + 6), f"{i + 1}. {name}", font=f1, fill=(255, 255, 255))
    d.text((x + 4, y + T + 30), re.search(r"_(\d{10})-", p.name).group(1), font=f2, fill=(150, 148, 160))
sheet.save(out); print(out, len(shots))
