import { cache } from "react";
import sharp from "sharp";
import { need } from "@/lib/api";
import { clean } from "@/lib/format";
import { ground, once, open, vivid } from "@/lib/colour";
import { picture } from "@/lib/picture";

/* Exactly what a product has (Product model): name, slug, description, price in KM, stock and one image.
   No categories, sizes or galleries exist in the shop, so none are shown here.
   `field` is the colour the product's card stands on and `edge` the colour at the rim of its photo; both are read from the photo. */
export type Product = { id: number; name: string; slug: string; description: string; price: number; stock: number; image: string | null; field: string; edge: string };

/* The shop's products (ShopController@index): active ones, newest first, twelve to a page. An API that does not answer throws: an
   empty shop is something the page says out loud, so it has to be true. */
async function getProducts(): Promise<Omit<Product, "field" | "edge">[]> {
  const page = (n: number) => need<any>(`/shop/products?page=${n}`, 60), first = await page(1), last = Math.min(20, Number(first?.last_page ?? 1));
  const rest = await Promise.all(Array.from({ length: Math.max(0, last - 1) }, (_, i) => page(i + 2)));
  return [first, ...rest].flatMap((r) => (r?.data ?? []) as any[]).map((p) => ({ id: Number(p.id), name: clean(p.name), slug: String(p.slug), description: String(p.description ?? "").trim(), price: Number(p.price ?? 0), stock: Number(p.stock ?? 0), image: picture(p.image_url) }));
}
/* The colour a product stands on. A product is photographed on a backdrop: when the backdrop has a colour of its own the card
   takes that hue (read from the rim of the photo); on a white or grey backdrop the card takes the colour of the product itself.
   Either way the hue is set as deep as every other card on the site (ground). */
const rim = once("rim", { field: "", edge: "" }, async (src) => {
  const px = await sharp(await open(src)).resize(16, 16, { fit: "fill" }).removeAlpha().raw().toBuffer();
  let r = 0, g = 0, b = 0, n = 0;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (x > 0 && x < 15 && y > 0 && y < 15) continue;
    const i = (y * 16 + x) * 3;
    r += px[i]; g += px[i + 1]; b += px[i + 2]; n++;
  }
  const [R, G, B] = [r / n / 255, g / n / 255, b / n / 255], hi = Math.max(R, G, B), d = hi - Math.min(R, G, B);
  const h = d < 0.1 ? null : hi === R ? ((G - B) / d) % 6 : hi === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return { field: h == null ? "" : ground(`hsl(${Math.round((h * 60 + 360) % 360)} 50% 30%)`), edge: `rgb(${Math.round(R * 255)} ${Math.round(G * 255)} ${Math.round(B * 255)})` };
});
async function tone(src: string | null) {
  if (!src) return { field: "hsl(252 14% 24%)", edge: "" };
  const { field, edge } = await rim(src);
  return { field: field || ground(await vivid(src)), edge };
}
export const getShop = cache(async (): Promise<Product[]> => Promise.all((await getProducts()).map(async (p) => ({ ...p, ...(await tone(p.image)) }))));
