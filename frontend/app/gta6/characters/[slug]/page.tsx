import "../../gta.css";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Ld } from "@/components/Ld";
import { ORIGIN } from "@/lib/api";
import { getCast, getPerson } from "@/lib/gta6";
import { Shell } from "../../../studios/Shell";
import { abs, crumbs } from "../../meta";
import { Back } from "../../Parts";
import { Faces } from "../Cast";
import { DisplayAd } from "@/components/ads/AdSense";

type Q = { params: Promise<{ slug: string }> };
export const revalidate = 3600;
export const generateStaticParams = async () => (await getCast()).map((c) => ({ slug: c.slug }));

/* Google shows about 155 characters: the text is cut on a word, and the closing line is added only when it fits */
function clamp(text: string, tail: string, max = 155) {
  if (`${text} ${tail}`.length <= max) return `${text} ${tail}`;
  if (text.length <= max) return text;
  return text.slice(0, Math.max(text.lastIndexOf(" ", max), 1)).replace(/[\s,;:-]+$/, "");
}
export async function generateMetadata({ params }: Q): Promise<Metadata> {
  const c = await getPerson((await params).slug);
  if (!c) return { title: "Character not found" };
  const first = c.paras[0]?.match(/^.*?\.(?=\s|$)/)?.[0] ?? "", lead = first.toLowerCase().startsWith(c.name.toLowerCase()) ? "" : `${c.name} is a ${c.role} character in Grand Theft Auto VI. `;
  const title = `${c.name}: GTA 6 Character Profile`, description = clamp(`${lead}${first}`.trim(), "Read the full profile."), url = `${ORIGIN}/gta6/characters/${c.slug}`;
  return { title, description, keywords: [`${c.name} GTA 6`, `${c.name} Grand Theft Auto VI`, "GTA 6 characters"], alternates: { canonical: url }, openGraph: { title, description, url, siteName: "TechPlay", type: "profile", images: c.image ? [{ url: abs(c.image) }] : [] }, twitter: { card: "summary_large_image", title, description, images: c.image ? [abs(c.image)] : [] } };
}

export default async function Character({ params }: Q) {
  const { slug } = await params;
  const [c, cast] = await Promise.all([getPerson(slug), getCast()]);
  if (!c) notFound();
  /* the two leads stand together, then the five who come after this one */
  const i = cast.findIndex((x) => x.slug === slug), rest = [...cast.slice(i + 1), ...cast.slice(0, Math.max(i, 0))].slice(0, 5);
  const person = { "@context": "https://schema.org", "@type": "Person", name: c.name, ...(c.alias ? { alternateName: c.alias } : {}), ...(c.paras.length ? { description: c.paras.join("\n\n") } : {}), ...(c.image ? { image: abs(c.image) } : {}), url: `${ORIGIN}/gta6/characters/${c.slug}` };
  return (
    <Shell><Ld of={[person, crumbs(["Characters", "/gta6/characters"], [c.name, `/gta6/characters/${c.slug}`])]} />
      <main id="main" className="vc vc--sub">
        <article className="gtp wrap">
          <div className="gtp__i">{c.image && <img src={c.image} alt={c.name} />}</div>
          <div className="gtp__t">
            <Back to={[["Characters", "/gta6/characters"]]} />
            <h1>{c.name}</h1>
            <p className="gtp__r">{c.role === "protagonist" ? "Protagonist" : "Supporting character"}{c.alias && `, also known as ${c.alias}`}</p>
            <div className="gtp__b">
              {c.paras.length ? c.paras.map((t, k) => (c.heads.includes(k) ? <h2 key={k}>{t}</h2> : <p key={k}>{t}</p>)) : <p>There is no profile for this character yet.</p>}
            </div>
          </div>
        </article>
        {c.paras.length > 0 && <aside className="wrap ad adb" aria-label="Advertisement"><DisplayAd /></aside>}
        {rest.length > 0 && <section className="gts wrap"><h2>More of the cast</h2><Faces people={rest} /></section>}
      </main>
    </Shell>
  );
}
