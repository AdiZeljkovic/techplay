import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SectionView } from "./SectionView";
import { StoryView } from "../_story/StoryView";
import { storyMeta } from "../_story/meta";
import { SECTIONS, getSection } from "@/lib/section";
import { ORIGIN } from "@/lib/api";
import { generatePageMetadata, ROBOTS_NOINDEX } from "@/lib/seo";

/* /news, /reviews, /hardware and /guides are the same four addresses each:
     /news                    the section
     /news/page/3             an older page of it
     /news/gaming[/page/3]    one of its categories
     /news/the-headline       an article
   A category's name wins over an article's, as it always has on the site. */
type P = { params: Promise<{ path?: string[] }> };
type At = { kind: "section"; cat?: string; page: number } | { kind: "article"; slug: string } | null;

function at(section: string, path: string[] = []): At {
  const p = path.map(decodeURIComponent), cats = SECTIONS[section].cats;
  const cat = p[0] && p[0] in cats ? p.shift() : undefined;
  if (p.length === 0) return { kind: "section", cat, page: 1 };
  if (p.length === 2 && p[0] === "page" && /^[1-9]\d{0,4}$/.test(p[1])) return { kind: "section", cat, page: Number(p[1]) };
  return p.length === 1 && !cat && p[0] !== "page" ? { kind: "article", slug: p[0] } : null;
}

export async function sectionMeta(section: string, { params }: P): Promise<Metadata> {
  const x = at(section, (await params).path);
  if (!x) return { title: "Page not found", robots: ROBOTS_NOINDEX };
  if (x.kind === "article") return storyMeta(x.slug, SECTIONS[section].key);
  const d = await getSection(section, x.cat, x.page), c = SECTIONS[section];
  const meta = await generatePageMetadata(`/${section}${x.cat ? `/${x.cat}` : ""}`, { title: d?.name ? `${d.name} - ${c.title}` : c.title, description: c.line });
  /* an empty category is an empty archive, and a deep page is not a landing page of its own */
  if (d && d.pages.total === 0) return { ...meta, robots: ROBOTS_NOINDEX };
  return x.page > 1 ? { ...meta, title: `${d?.name ?? c.title}, page ${x.page}`, alternates: { canonical: `${ORIGIN}/${section}${x.cat ? `/${x.cat}` : ""}/page/${x.page}` } } : meta;
}

export async function SectionRoute({ section, params }: P & { section: string }) {
  const x = at(section, (await params).path);
  if (!x) notFound();
  return x.kind === "article" ? <StoryView slug={x.slug} kind={SECTIONS[section].key} /> : <SectionView section={section} cat={x.cat} page={x.page} />;
}