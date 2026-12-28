/* What a page tells search engines about itself. "<" is escaped, so nothing a member typed can close the script. */
export const Ld = ({ of }: { of: object | object[] }) => <>{(Array.isArray(of) ? of : [of]).map((g, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(g).replace(/</g, "\\u003c") }} />)}</>;
