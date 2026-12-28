import { getShop } from "./data";
import { ShopShell } from "./Shell";
import { Store } from "./Store";

export const metadata = { title: "Shop: TechPlay" };

/* The Shop, "Okvir" (chosen 2026-12-24): the front page's frame holding the products, then the catalogue, every product a
   card on the colour of its own photo. The two other candidates ("Izlog", "Katalog") are in
   _obrisano/2026-12-24/shop-varijante, the page before the redesign in _obrisano/2026-12-24/shop-prije. */
export default async function Shop() {
  const { products, sample } = await getShop();
  return <ShopShell><Store products={products} sample={sample} /></ShopShell>;
}
