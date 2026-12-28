import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Ld } from "@/components/Ld";
import { ORIGIN } from "@/lib/api";
import { clean } from "@/lib/format";
import { ROBOTS_NOINDEX } from "@/lib/seo";
import { getShop, type Product as P } from "../data";
import { ShopShell } from "../Shell";
import { View } from "./View";

type Props = { params: Promise<{ slug: string }> };
export const revalidate = 60;
const about = (p: P) => { const t = clean(p.description); return t.length > 160 ? `${t.slice(0, 157).replace(/\s+\S*$/, "")}...` : t || `${p.name} in the TechPlay Shop.`; };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params, p = (await getShop()).find((x) => x.slug === slug);
  if (!p) return { title: "Product not found", robots: ROBOTS_NOINDEX };
  const url = `${ORIGIN}/shop/${p.slug}`, images = p.image ? [{ url: p.image, alt: p.name }] : [];
  return { title: p.name, description: about(p), alternates: { canonical: url }, openGraph: { title: p.name, description: about(p), url, siteName: "TechPlay", type: "website", images }, twitter: { card: "summary_large_image", title: p.name, description: about(p), images: images.map((i) => i.url) } };
}

/* One product */
export default async function Product({ params }: Props) {
  const { slug } = await params, products = await getShop(), p = products.find((x) => x.slug === slug);
  if (!p) notFound();
  const url = `${ORIGIN}/shop/${p.slug}`;
  return (
    <ShopShell>
      <Ld of={[
        { "@context": "https://schema.org", "@type": "Product", name: p.name, description: about(p), url, ...(p.image ? { image: [p.image] } : {}), brand: { "@type": "Brand", name: "TechPlay" }, offers: { "@type": "Offer", url, price: p.price.toFixed(2), priceCurrency: "BAM", availability: `https://schema.org/${p.stock > 0 ? "InStock" : "OutOfStock"}`, itemCondition: "https://schema.org/NewCondition" } },
        { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Home", ORIGIN], ["Shop", `${ORIGIN}/shop`], [p.name, url]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
      ]} />
      <View p={p} more={products.filter((x) => x.slug !== slug).slice(0, 5)} />
    </ShopShell>
  );
}
