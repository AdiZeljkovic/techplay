import { Ld } from "@/components/Ld";
import { ORIGIN } from "@/lib/api";
import { generatePageMetadata } from "@/lib/seo";
import { getShop } from "./data";
import { ShopShell } from "./Shell";
import { Soon } from "./Soon";
import { Store } from "./Store";

const ABOUT = "Official TechPlay merchandise, premium gaming gear, and exclusive hardware accessories. Shop hoodies, peripherals, and more.";
/* with nothing on sale the page promises nothing it does not have */
export const generateMetadata = async () => generatePageMetadata("/shop", (await getShop()).length ? { title: "Shop: Gaming Merchandise & Gear", description: ABOUT } : { title: "TechPlay Merch: Coming Soon", description: "Official TechPlay merchandise is on its way. This is where you will find it." });
export const revalidate = 60;

/* The Shop, "Okvir" (chosen 2026-12-24): the front page's frame holding the products, then the catalogue, every product a
   card on the colour of its own photo. */
export default async function Shop() {
  const products = await getShop();
  if (!products.length) return <ShopShell><Soon /></ShopShell>;
  return (
    <ShopShell>
      <Ld of={{ "@context": "https://schema.org", "@type": "CollectionPage", name: "TechPlay Shop", url: `${ORIGIN}/shop`, description: ABOUT, mainEntity: { "@type": "ItemList", numberOfItems: products.length, itemListElement: products.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.name, url: `${ORIGIN}/shop/${p.slug}` })) } }} />
      <Store products={products} />
    </ShopShell>
  );
}
