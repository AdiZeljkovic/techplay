import "../../giveaways/gv.css";
import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { ORIGIN } from "@/lib/api";
import { getAll, getGv } from "@/lib/giveaways";
import { ROBOTS_NOINDEX } from "@/lib/seo";
import { Shell } from "../../studios/Shell";
import { Drop } from "./Drop";

type P = { params: Promise<{ slug: string }> };
const one = cache(getGv);
export const revalidate = 60;

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params, g = await one(slug);
  if (!g) return { title: "Giveaway", robots: ROBOTS_NOINDEX };
  const description = `Win ${g.prize}${g.value > 0 ? ` worth €${g.value}` : ""}. Enter the giveaway and complete tasks to raise your chances.`, url = `${ORIGIN}/giveaway/${slug}`;
  /* The banner's own pixel size, as the API measured it. No size beats a wrong one: a scraper lays the card out to what it is told. */
  const images = g.image ? [{ url: g.image, alt: g.title, ...(g.size ?? {}) }] : [];
  return {
    title: g.title, description, alternates: { canonical: url },
    openGraph: { title: g.title, description, type: "website", siteName: "TechPlay", url, images },
    twitter: { card: "summary_large_image", title: g.title, description, images: images.map((i) => i.url) },
  };
}

/* One giveaway: the crate with the prize in it, then enter, earn points and the draw */
export default async function Giveaway({ params }: P) {
  const { slug } = await params, [g, list] = await Promise.all([one(slug), getAll()]);
  if (!g) notFound();
  return <Shell><Drop g={g} more={list.filter((x) => x.slug !== slug && !x.ended)} /></Shell>;
}
