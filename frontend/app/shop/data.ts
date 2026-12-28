import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { api, STORAGE } from "@/lib/api";
import { clean } from "@/lib/format";
import { vivid } from "@/lib/game";
import { ground } from "@/lib/premiere";

/* Exactly what a live product has (Product model): name, slug, description, price in KM, stock and one image.
   No categories, sizes or galleries exist on the live shop, so none are shown here. `wide` is the same image unless a sample
   has its own wider cut (only the pages still in the old look use it).
   `field` is the colour the product's card stands on and `edge` the colour at the rim of its photo; both are read from the photo. */
export type Product = { id: number; name: string; slug: string; description: string; price: number; stock: number; image: string | null; wide: string | null; sample: boolean; field: string; edge: string };

/* The live shop (ShopController@index): active products, newest first */
export async function getProducts(): Promise<Product[]> {
  const r = await api<any>("/shop/products", 300);
  return ((r?.data ?? []) as any[]).map((p) => {
    const image = p.image_url ? (String(p.image_url).startsWith("http") ? p.image_url : `${STORAGE}${p.image_url}`) : null;
    return { id: Number(p.id), name: clean(p.name), slug: String(p.slug), description: clean(p.description ?? ""), price: Number(p.price ?? 0), stock: Number(p.stock ?? 0), image, wide: image, sample: false, field: "", edge: "" };
  });
}

/* The shop has no products yet. These stand in so the layout can be judged, and every screen that shows one says it is a sample.
   Their photographs are generated mock-ups (2026-12-24, made from TechPlay's own logo and Buffy), not photos of real goods:
   no real item, price or stock is implied. The full-size files are in workspace/shop-slike. */
const s = (id: number, kind: string, name: string, price: number, stock: number, description: string, slug = kind): Product =>
  ({ id, name, slug: `sample-${slug}`, description, price, stock, image: `/shop/sample-${kind}.webp`, wide: `/shop/sample-${kind}-wide.webp`, sample: true, field: "", edge: "" });
export const SAMPLE: Product[] = [
  s(-1, "hoodie", "TechPlay hoodie", 79, 12, "Placeholder for a clothing item. Name, price, stock and photo come from the live shop once products are added."),
  s(-2, "mat", "Desk mat", 39, 3, "Placeholder for a desk accessory, shown with low stock so that state can be seen.", "desk-mat"),
  s(-6, "stand", "Buffy controller stand", 25, 8, "Placeholder for gear."),
  s(-5, "stickers", "Sticker pack", 9, 50, "Placeholder for a low-priced item."),
  s(-3, "mug", "Mug", 19, 25, "Placeholder for a small item."),
  s(-4, "cap", "Cap", 29, 0, "Placeholder shown as sold out, so that state can be seen."),
];

/* The colour a product stands on. A product is photographed on a backdrop: when the backdrop has a colour of its own the card
   takes that hue (read from the rim of the photo); on a white or grey backdrop the card takes the colour of the product itself.
   Either way the hue is set as deep as every other card on the site (ground). */
const tones = new Map<string, { field: string; edge: string }>();
async function tone(src: string | null) {
  if (!src) return { field: "hsl(252 14% 24%)", edge: "" };
  const hit = tones.get(src);
  if (hit) return hit;
  let out: { field: string; edge: string };
  try {
    const data = src.startsWith("/") ? await readFile(join(process.cwd(), "public", src)) : Buffer.from(await (await fetch(src, { cache: "no-store", signal: AbortSignal.timeout(5000) })).arrayBuffer());
    const px = await sharp(data).resize(16, 16, { fit: "fill" }).removeAlpha().raw().toBuffer();
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      if (x > 0 && x < 15 && y > 0 && y < 15) continue;
      const i = (y * 16 + x) * 3;
      r += px[i]; g += px[i + 1]; b += px[i + 2]; n++;
    }
    const [R, G, B] = [r / n / 255, g / n / 255, b / n / 255], hi = Math.max(R, G, B), d = hi - Math.min(R, G, B);
    const edge = `rgb(${Math.round(R * 255)} ${Math.round(G * 255)} ${Math.round(B * 255)})`;
    if (d >= 0.1) {
      const h = hi === R ? ((G - B) / d) % 6 : hi === G ? (B - R) / d + 2 : (R - G) / d + 4;
      out = { field: ground(`hsl(${Math.round((h * 60 + 360) % 360)} 50% 30%)`), edge };
    } else out = { field: ground(await vivid(src)), edge };
  } catch { out = { field: ground(await vivid(src)), edge: "" }; }
  tones.set(src, out);
  return out;
}

export async function getShop() {
  const live = await getProducts(), products = live.length ? live : SAMPLE;
  return { products: await Promise.all(products.map(async (p) => ({ ...p, ...(await tone(p.image)) }))), sample: !live.length };
}
