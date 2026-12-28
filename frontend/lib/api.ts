/* Public reads of our own API, from the server. What a member does goes through lib/client.ts, in the browser with their token. */

/* Links inside the site are relative, so one build works on techplay.gg, on the dev domain and on the home network. */
export const SITE = "";
/* The site's own public address, for what leaves it: canonicals, share links, structured data. */
export const ORIGIN = (process.env.NEXT_PUBLIC_APP_URL || "https://techplay.gg").replace(/\/$/, "");
/* True only for a build made for techplay.gg itself. A dev box, a preview or a laptop is never live. */
export const LIVE = process.env.NODE_ENV === "production" && /^https:\/\/(www\.)?techplay\.gg$/.test(ORIGIN);
/* The help centre has its own hostname on the live site and is a folder everywhere else */
export const HELP = LIVE ? "https://help.techplay.gg" : "/help";
export const STORAGE = `${(process.env.NEXT_PUBLIC_STORAGE_URL || "https://api-beta.techplay.gg/storage").replace(/\/$/, "")}/`;

/* The server asks Octane directly: the public hostname leads out to Cloudflare, which answers a server with a 403 challenge. */
export const getServerApiUrl = () => (process.env.NEXT_PRIVATE_API_URL || process.env.NEXT_PUBLIC_API_URL || "https://api-beta.techplay.gg/api/v1").replace(/\/$/, "");

/* The internal token lifts the per-IP rate limit for our own renders, which all arrive from one address. Server only: without a
   NEXT_PUBLIC_ prefix it is undefined in a browser. */
export const serverHeaders = (extra?: HeadersInit): HeadersInit => ({ Accept: "application/json", ...(process.env.INTERNAL_API_TOKEN ? { "X-Internal-Token": process.env.INTERNAL_API_TOKEN } : {}), ...extra });

/* The tags the backend purges when an editor saves (it posts to /api/revalidate). A read without its tag keeps the old text
   until its time runs out, so they are derived from the path here and no caller has to remember them. */
const ONE: Record<string, string> = { news: "news", reviews: "review", guides: "guide", tech: "tech" };
function tagsOf(path: string): string[] {
  const [a = "", b, c] = path.split("?")[0].split("/").filter(Boolean).map(decodeURIComponent);
  if (a in ONE) return b ? [a, `${ONE[a]}-${b}`] : [a];
  if (a === "home" || a === "feed" || a === "newsroom") return ["news", "reviews", "tech", "guides"];
  if (a === "authors" && b) return [`author-${b}`];
  if (a === "help") return ["help", ...(b === "answers" && c ? [`help-article-${c}`] : b === "topics" && c ? [`help-category-${c}`] : [])];
  if (a === "gta6") return b === "characters" ? ["gta6-characters", ...(c ? [`gta6-character-${c}`] : [])] : [`gta6-${b}`];
  if (a === "shop") return ["shop", ...(c ? [`product-${c}`] : [])];
  if (a === "calendar" && b && b !== "day") return [`release-${b}`];
  if (a === "games" && b) return [`game-${b}`];
  if (a === "navigation") return ["navigation"];
  return [];
}

export class ApiDown extends Error {
  constructor(path: string, readonly status: number | null) { super(status ? `The API answered ${status} for ${path}` : `No answer from the API for ${path}`); this.name = "ApiDown"; }
}

/* 403 counts as missing: telling a stranger that a private list exists is half of what was being kept from them. */
const GONE = new Set([403, 404, 410]);

async function read<T>(path: string, revalidate: number): Promise<{ data: T | null; status: number | null }> {
  let status: number | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 400));
    try {
      const res = await fetch(getServerApiUrl() + path, { next: { revalidate, tags: tagsOf(path) }, signal: AbortSignal.timeout(12000), headers: serverHeaders() });
      if (res.ok) return { data: (await res.json()) as T, status: 200 };
      status = res.status;
      if (status < 500 && status !== 429) break;
    } catch { status = null; }
  }
  return { data: null, status };
}

/* null when there is nothing there and also when the API is down: for a part of a page, which then simply stays away. */
export async function api<T = any>(path: string, revalidate = 300): Promise<T | null> {
  return (await read<T>(path, revalidate)).data;
}

/* For the thing a page is about. null only when it really does not exist (then notFound()); an API that does not answer throws,
   so a reader gets an error to retry and not a page that claims the article is gone. A build skips it and renders it later. */
export async function need<T = any>(path: string, revalidate = 300): Promise<T | null> {
  const { data, status } = await read<T>(path, revalidate);
  if (data !== null || (status !== null && GONE.has(status))) return data;
  if (process.env.NEXT_PHASE === "phase-production-build") return null;
  throw new ApiDown(path, status);
}