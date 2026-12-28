import { notFound } from "next/navigation";
import { getShop } from "../data";
import { ShopShell } from "../Shell";
import { View } from "./View";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params, { products } = await getShop(), p = products.find((x) => x.slug === slug);
  return { title: p ? `${p.name}: TechPlay Shop` : "Shop: TechPlay" };
}

/* One product. The page before this one (a band of the product's art, a grey rail) is in _obrisano/2026-12-24/shop-varijante. */
export default async function Product({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params, { products } = await getShop(), p = products.find((x) => x.slug === slug);
  if (!p) notFound();
  return <ShopShell><View p={p} more={products.filter((x) => x.slug !== slug).slice(0, 5)} /></ShopShell>;
}
