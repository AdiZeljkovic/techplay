/* The share card is drawn on a canvas, and a canvas can only be saved if its pictures come from this origin. Named hosts only. */
const HOSTS = new Set(["api-beta.techplay.gg", "cdn.mobygames.com", "images.igdb.com", "assets.nintendo.eu", "store-images.s-microsoft.com"]);
const MOST = 6 * 1024 * 1024;

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("u") ?? "";
  let at: URL;
  try { at = new URL(raw); } catch { return new Response("bad", { status: 400 }); }
  if (at.protocol !== "https:" || !HOSTS.has(at.hostname)) return new Response("host", { status: 403 });
  const r = await fetch(at, { redirect: "error", next: { revalidate: 3600 } }).catch(() => null);
  const type = r?.headers.get("content-type") ?? "";
  if (!r?.ok || !type.startsWith("image/")) return new Response("none", { status: 502 });
  const body = await r.arrayBuffer();
  if (body.byteLength > MOST) return new Response("size", { status: 413 });
  return new Response(body, { headers: { "content-type": type, "cache-control": "public, max-age=3600" } });
}
