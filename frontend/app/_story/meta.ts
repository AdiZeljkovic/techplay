import type { Metadata } from "next";
import { need, ORIGIN, STORAGE } from "@/lib/api";
import { ROBOTS_INDEX, ROBOTS_NOINDEX } from "@/lib/seo";
import { articleDates } from "@/lib/articleDates";
import { searchDescription, searchTitle } from "@/lib/searchCopy";

const PATH: Record<string, string> = { news: "news", reviews: "reviews", tech: "hardware", guides: "guides" };

/* The search pair keeps the short form the editor wrote; the share pair takes the real headline and standfirst, because nothing
   about a share card wants sixty characters. */
export async function storyMeta(slug: string, kind: string): Promise<Metadata> {
  const r = await need(`/${kind}/${encodeURIComponent(slug)}`, 900), a = kind === "guides" ? r?.guide : r?.data;
  if (!a?.title) return { title: "Article not found", robots: ROBOTS_NOINDEX };
  const { published, modified } = articleDates(a);
  const title = searchTitle(a).replace(/\s+[-–—]\s+((?:early access )?review)$/i, (_, w: string) => (/early/i.test(w) ? " Early Access Review" : " Review")), description = searchDescription(a) || (a.review_score ? `Rating: ${a.review_score}/10. Read our full review of ${a.title}.` : "Read more on TechPlay.");
  const url = a.canonical_url || `${ORIGIN}/${PATH[kind]}/${slug}`, src = a.featured_image_url;
  const images = src ? [{ url: /^https?:/.test(src) ? src : STORAGE + String(src).replace(/^\//, ""), alt: a.featured_image_alt || a.title, ...(a.featured_image_width && a.featured_image_height ? { width: a.featured_image_width, height: a.featured_image_height } : {}) }] : [];
  const social = { title: a.title as string, description: (a.excerpt || description) as string, images };
  return {
    title, description, alternates: { canonical: url }, robots: a.is_noindex ? ROBOTS_NOINDEX : ROBOTS_INDEX,
    keywords: Array.isArray(a.tags) && a.tags.length ? a.tags.map((t: any) => (typeof t === "string" ? t : t?.name)).filter(Boolean).join(", ") : a.focus_keyword || undefined,
    openGraph: { ...social, url, siteName: "TechPlay", type: "article", locale: "en_US", publishedTime: published, modifiedTime: modified, ...(a.category?.name ? { section: a.category.name } : {}), authors: [a.author?.display_name || a.author?.username || "TechPlay"] },
    twitter: { card: "summary_large_image", ...social },
  };
}