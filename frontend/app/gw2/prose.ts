const EDGE = /<(\/?)(?:table|thead|tbody|tfoot|tr|td|th|ul|ol|li|dl|blockquote|figure|pre|aside|details)\b[^>]*>|<\/p\s*>/gi;

/* Cuts a guide in two between top-level paragraphs, where an in-article ad may sit. A paragraph end inside a table or a list does not
   count: cutting there would tear it in two. A short guide comes back whole. */
export function splitForAd(html: string, least = 6): [string, string | null] {
  const ends: number[] = []; let depth = 0;
  for (const m of html.matchAll(EDGE)) { if (m[1] === undefined) { if (!depth) ends.push(m.index + m[0].length); } else depth = m[1] ? Math.max(0, depth - 1) : depth + 1; }
  if (ends.length < least) return [html, null];
  const at = ends[Math.max(2, Math.floor(ends.length / 2) - 1)];
  return [html.slice(0, at), html.slice(at)];
}