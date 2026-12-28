import { Ld } from "@/components/Ld";
import { ORIGIN } from "@/lib/api";
import { generatePageMetadata } from "@/lib/seo";
import { getShop } from "./data";
import { ShopShell } from "./Shell";
import { Store } from "./Store";

const ABOUT = "Official TechPlay merchandise, premium gaming gear, and exclusive hardware accessories. Shop hoodies, peripherals, and more.";
export const generateMetadata = () => generatePageMetadata("/shop", { title: "Shop: Gaming Merchandise & Gear", description: ABOUT });
export const revalidate = 60;

/* The Shop, "Okvir" (chosen 2026-12-24): the front page's frame holding the products, then the catalogue, every product a
   card on the colour of its own photo. */
export default async function Shop() {
  const products = await getShop();
  return (
    <ShopShell>
      {products.length > 0 && <Ld of={{ "@context": "https://schema.org", "@type": "CollectionPage", name: "TechPlay Shop", url: `${ORIGIN}/shop`, description: ABOUT, mainEntity: { "@type": "ItemList", numberOfItems: products.length, itemListElement: products.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.name, url: `${ORIGIN}/shop/${p.slug}` })) } }} />}
      <Store products={products} />
    </ShopShell>
  );
}
