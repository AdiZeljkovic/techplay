import type { Metadata } from "next";
import { ORIGIN } from "@/lib/api";
import { fetchPageSeo, generatePageMetadata } from "@/lib/seo";

/* What every page of the hub tells search engines and share cards. A title or description saved in the admin (SEO, Pages) wins, and so does a share picture set there. */
export const HUB = `${ORIGIN}/gta6`;
export const abs = (s: string) => (s.startsWith("/") ? ORIGIN + s : s);

export async function gtaMeta(path: string, card: string, d: { title: string; description: string; keywords: string[] }, type: "website" | "article" = "website"): Promise<Metadata> {
  const [m, own] = await Promise.all([generatePageMetadata(path, d), fetchPageSeo(path)]);
  if (own?.og_image) return { ...m, openGraph: { ...m.openGraph, url: ORIGIN + path, type } as Metadata["openGraph"] };
  const url = `${ORIGIN}/gta6/og-${card}.jpg`;
  return { ...m, openGraph: { ...m.openGraph, url: ORIGIN + path, type, images: [{ url, width: 1200, height: 630 }] } as Metadata["openGraph"], twitter: { ...m.twitter, images: [url] } };
}
export const crumbs = (...rest: [string, string][]) => ({
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: ([["Home", ""], ["GTA 6 Hub", "/gta6"], ...rest] as [string, string][]).map(([name, p], i) => ({ "@type": "ListItem", position: i + 1, name, item: ORIGIN + p })),
});
export const game = (more: object = {}) => ({
  "@context": "https://schema.org", "@type": "VideoGame", name: "Grand Theft Auto VI", alternateName: "GTA 6", url: HUB, datePublished: "2026-11-19",
  publisher: { "@type": "Organization", name: "Rockstar Games" }, gamePlatform: ["PlayStation 5", "Xbox Series X", "Xbox Series S"], ...more,
});
export const listOf = (name: string, items: { slug: string; name: string; image: string }[], base?: string) => ({
  "@context": "https://schema.org", "@type": "ItemList", name, numberOfItems: items.length,
  itemListElement: items.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.name, ...(x.image ? { image: abs(x.image) } : {}), ...(base ? { url: `${ORIGIN}${base}/${x.slug}` } : {}) })),
});
