/* Pages, newer to older. The address of each page comes from the caller, so a filter in the query survives */
export function Pager({ d, url: at }: { d: { pages: { current: number; last: number }; base: string }; url?: (n: number) => string }) {
  const { current: p, last } = d.pages;
  if (last < 2) return null;
  const url = at ?? ((n: number) => (n === 1 ? d.base : `${d.base}/page/${n}`));
  const near = [p - 1, p, p + 1].filter((n) => n > 1 && n < last);
  const list: (number | string)[] = [1, ...(near[0] > 2 ? ["a"] : []), ...near, ...(near[near.length - 1] < last - 1 ? ["b"] : []), last];
  return (
    <nav className="pg" aria-label="Pages">
      {p > 1 && <a href={url(p - 1)}>Newer</a>}
      {list.map((n) => (typeof n === "string" ? <span key={n} aria-hidden="true">&hellip;</span> : n === p ? <b key={n} aria-current="page">{n}</b> : <a key={n} href={url(n)} aria-label={`Page ${n}`}>{n}</a>))}
      {p < last && <a href={url(p + 1)}>Older</a>}
    </nav>
  );
}
