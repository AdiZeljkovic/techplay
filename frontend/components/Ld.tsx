/* What a page tells search engines about itself. "<" is escaped, so nothing a member typed can close the script. */
export const Ld = ({ of }: { of: object | object[] }) => <>{(Array.isArray(of) ? of : [of]).map((g, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(g).replace(/</g, "\\u003c") }} />)}</>;

/* The way down to a page: [name, path] from the first step under the front page */
export const trail = (at: string, ...steps: [string, string][]) => ({
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: [["Home", ""] as [string, string], ...steps].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: at + path })),
});
/* A page that is a list: what it is called and what stands on it, in the order it stands there. Only what a reader sees is said. */
export const listing = (at: string, path: string, name: string, items: { name: string; href: string }[], description?: string) => ({
  "@context": "https://schema.org", "@type": "CollectionPage", name, url: at + path, ...(description ? { description } : {}), isPartOf: { "@id": `${at}/#website` },
  ...(items.length ? { mainEntity: { "@type": "ItemList", numberOfItems: items.length, itemListElement: items.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.name, url: at + x.href })) } } : {}),
});