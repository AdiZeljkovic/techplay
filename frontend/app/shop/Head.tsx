import { SITE } from "@/lib/api";

/* The plain section header of the site (art, shade, the red-dash eyebrow), for the cart and checkout */
export function Head({ title, crumbs }: { title: string; crumbs: [string, string][] }) {
  return (
    <header className="mk__head">
      <img className="mk__headi" src="/brand/page-hero.webp" alt="" fetchPriority="high" />
      <div className="wrap">
        <nav className="hero__pg" aria-label="Breadcrumb">{crumbs.map(([l, h]) => <a key={h} href={SITE + h}>{l}</a>)}<span>{title}</span></nav>
        <h1>{title}</h1>
      </div>
    </header>
  );
}
