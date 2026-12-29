/* The way back and the title, for the two checkouts: plain, as the cart is */
export function Head({ title, crumbs }: { title: string; crumbs: [string, string][] }) {
  return (
    <header className="mk__head">
      <div className="wrap">
        <nav className="hero__pg" aria-label="Breadcrumb">{crumbs.map(([l, h]) => <a key={h} href={h}>{l}</a>)}<span>{title}</span></nav>
        <h1>{title}</h1>
      </div>
    </header>
  );
}
