import { createHash, timingSafeEqual } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { after, NextResponse, type NextRequest } from "next/server";
import { ORIGIN } from "@/lib/api";

/* The backend calls this when an editor saves something (App\Services\RevalidationService), so readers get the new text at once and
   not when a timer runs out. POST with x-revalidate-token (or a Bearer token) and one of:
     { type: "article", slug, category }   category is the section: news, reviews, hardware, guides
     { type: "game", slug }  { type: "home" }  { type: "category", category? }  { type: "paths", paths, tags }
   Tags are what reaches the reads: lib/api.ts (tagsOf) puts them on every request by its path. A path clears one page; an address
   under /games/[[...facet]] or /news/[[...path]] is cleared by its literal address. */
const ONE: Record<string, string> = { news: "news", reviews: "review", guides: "guide", tech: "tech" };
const kindOf = (section: string) => (section === "hardware" ? "tech" : section), sectionOf = (kind: string) => (kind === "tech" ? "hardware" : kind);
const strings = (l: unknown) => (Array.isArray(l) ? l.filter((x): x is string => typeof x === "string" && x !== "") : []);

/* Cloudflare keeps the pages too. It is asked after our own cache is clear, or it would fetch the old page again. */
function edge(paths: string[]) {
  const token = process.env.CLOUDFLARE_API_TOKEN, zone = process.env.CLOUDFLARE_ZONE_ID;
  if (!token || !zone || !paths.length) return;
  after(async () => {
    try {
      const r = await fetch(`https://api.cloudflare.com/client/v4/zones/${zone}/purge_cache`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ files: paths.map((p) => ORIGIN + (p === "/" ? "/" : p)) }) });
      if (!r.ok) console.error("[revalidate] Cloudflare refused the purge:", r.status, (await r.text()).slice(0, 300));
    } catch (e) { console.error("[revalidate] Cloudflare could not be reached:", e); }
  });
}

function clear(paths: string[], tags: string[]) {
  /* the hub's own page reads the same lists as its sections, and the backend names only the section's address */
  const gta = paths.filter((p) => p.startsWith("/gta6/")).map((p) => `gta6-${p.split("/")[2]}`);
  const allTags = [...new Set([...tags, ...gta])], allPaths = [...new Set([...paths, ...(gta.length ? ["/gta6"] : [])])];
  /* expire 0: the next reader waits for the new page instead of getting the old one once more */
  allTags.forEach((t) => revalidateTag(t, { expire: 0 }));
  allPaths.forEach((p) => revalidatePath(p));
  edge(allPaths);
  return NextResponse.json({ success: true, revalidated: true, paths: allPaths, tags: allTags, timestamp: new Date().toISOString() });
}
/* compared as hashes, in the same time whatever was sent */
const same = (a: string, b: string) => { const h = (s: string) => createHash("sha256").update(s).digest(); return timingSafeEqual(h(a), h(b)); };
const no = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: NextRequest) {
  /* Two names for one secret are in circulation, and two headers: a queued job written before they were merged still lands */
  const given = request.headers.get("x-revalidate-token") ?? request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  const expected = process.env.REVALIDATE_SECRET_TOKEN || process.env.REVALIDATION_SECRET;
  if (!expected || !given || !same(given, expected)) return no("Invalid or missing revalidate token", 401);

  const body = (await request.json().catch(() => null)) as { type?: string; slug?: string; category?: string; paths?: unknown; tags?: unknown } | null;
  if (!body) return no("The body is not JSON", 400);
  const { type, slug, category } = body, paths = strings(body.paths), tags = strings(body.tags);

  /* an empty list is not a list: the backend sends paths: [] with other types */
  if (paths.length || tags.length) return clear(paths, tags);

  switch (type) {
    case "article": case "news": case "review": case "tech": case "guide": {
      if (!slug || !category) return no('Missing "slug" or "category" for article revalidation', 400);
      const kind = kindOf(category), at = `/${sectionOf(kind)}`;
      return clear([`${at}/${slug}`, at, "/latest", "/"], [`${ONE[kind] ?? kind}-${slug}`, kind]);
    }
    case "game":
      if (!slug) return no('Missing "slug" for game revalidation', 400);
      return clear([`/games/${slug}`, "/games"], [`game-${slug}`]);
    case "home": case "homepage":
      return clear(["/"], []);
    case "navigation": case "category": {
      /* Without a category it is the menu tree that changed, and the menus are on every page */
      if (!category) { revalidateTag("navigation", { expire: 0 }); revalidatePath("/", "layout"); return NextResponse.json({ success: true, revalidated: true, paths: ["/"], tags: ["navigation"], timestamp: new Date().toISOString() }); }
      const kind = kindOf(category);
      return clear([`/${sectionOf(kind)}`], [kind]);
    }
    default:
      return no(type ? `Unknown revalidation type: ${type}` : 'Missing "type" parameter', 400);
  }
}

export const GET = () => NextResponse.json({ message: "Revalidate endpoint is active", note: "Use POST with valid token to trigger revalidation" });
