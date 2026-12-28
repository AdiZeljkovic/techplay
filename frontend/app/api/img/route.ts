import { allowed } from "./hosts";

/* The share card is drawn on a canvas, and a canvas can only be saved if its pictures come from this origin. Named hosts only. */
const MOST = 6 * 1024 * 1024;

export async function GET(req: Request) {
  const at = allowed(new URL(req.url).searchParams.get("u") ?? "");
  if (!at) return new Response("host", { status: 403 });
  const r = await fetch(at, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8000) }).catch(() => null);
  const type = r?.headers.get("content-type") ?? "";
  /* a drawing can carry a script, and this answer would be read as ours */
  if (!r?.ok || !r.body || !type.startsWith("image/") || type.includes("svg")) return new Response("none", { status: 502 });
  if (Number(r.headers.get("content-length") ?? 0) > MOST) return new Response("size", { status: 413 });
  /* a server that does not say how big its file is, or says it wrong, is stopped at the same size */
  const parts: Uint8Array[] = []; let n = 0;
  try { for await (const x of r.body as unknown as AsyncIterable<Uint8Array>) { n += x.byteLength; if (n > MOST) return new Response("size", { status: 413 }); parts.push(x); } } catch { return new Response("none", { status: 502 }); }
  return new Response(new Blob(parts as BlobPart[]), { headers: { "content-type": type, "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff" } });
}
