import { ROBOTS_NOINDEX } from "@/lib/seo";
import { getShop } from "../shop/data";
import { ShopShell } from "../shop/Shell";
import { Cart } from "./Cart";

export const metadata = { title: "Shopping cart", robots: ROBOTS_NOINDEX };
export const revalidate = 60;

/* The cart. The lines live in the browser (lib/cart); the server only hands over each product's colour.
   The page before this one is in _obrisano/2026-12-24/shop-varijante/cart; Lines.tsx stays for checkout, which still wears the old look. */
export default async function CartPage() {
  const products = await getShop();
  return <ShopShell><Cart tones={Object.fromEntries(products.map((p) => [p.slug, p.field]))} /></ShopShell>;
}
