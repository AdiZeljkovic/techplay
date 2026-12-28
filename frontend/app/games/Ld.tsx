/* Structured data, for search engines only. "<" is written out, so no name in the catalogue can close the script. */
export const Ld = ({ d }: { d: object }) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(d).replace(/</g, "\\u003c") }} />;
export const crumbs = (at: string, l: [string, string][]) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: l.map(([name, to], i) => ({ "@type": "ListItem", position: i + 1, name, item: to === "/" ? at : at + to })) });
