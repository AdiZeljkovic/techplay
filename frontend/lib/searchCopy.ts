import { clean } from "./format";

/* What a search engine is given for a piece: the search title and description an editor wrote, or the headline and standfirst.
   A button in the admin used to fill both by cutting, at sixty and at a hundred and sixty characters. On 2 January 2027 that
   was the search title of 178 pieces out of 875 ("Johnny Depp is reportedly returning as Jack Sparrow in"). A text that is only
   the start of the longer one says less than it, so the whole one goes out; Google shortens a line itself where it has to.
   The admin's preview and checks follow the same rule: SeoCheck::title(). */
const flat = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const pick = (written: unknown, own: unknown) => {
  const w = clean(String(written ?? "")).trim(), o = clean(String(own ?? "")).trim();
  return !w || (flat(w) !== flat(o) && flat(o).startsWith(flat(w))) ? o : w;
};

/* a guide keeps its search pair in columns of its own */
export const searchTitle = (a: any) => pick(a.meta_title || a.seo_title, a.title);
/* One that fills the old limit without an end mark was cut in the middle of a sentence; it stops at the last whole word. */
export const searchDescription = (a: any) => {
  const t = pick(a.meta_description || a.seo_description, a.excerpt);
  return t.length < 148 || /[.!?:\u2026]["')\u201d\u2019]*$/.test(t) ? t : `${t.replace(/\s+\S*$/, "").replace(/[\s,;:\u2013\u2014-]+$/, "")}\u2026`;
};
