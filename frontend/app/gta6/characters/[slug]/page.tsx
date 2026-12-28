import "../../gta.css";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Ld } from "@/components/Ld";
import { ORIGIN, SITE } from "@/lib/api";
import { getCast, getPerson } from "@/lib/gta6";
import { Shell } from "../../../studios/Shell";
import { DoneHost, Tabs } from "../../Done";
import { abs, crumbs } from "../../meta";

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
  const i = cast.findIndex((x) => x.slug === slug), more = i < 0 || cast.length < 2 ? [] : [cast[(i - 1 + cast.length) % cast.length], cast[(i + 1) % cast.length]];
  const person = { "@context": "https://schema.org", "@type": "Person", name: c.name, ...(c.alias ? { alternateName: c.alias } : {}), ...(c.paras.length ? { description: c.paras.join("\n\n") } : {}), ...(c.image ? { image: abs(c.image) } : {}), url: `${ORIGIN}/gta6/characters/${c.slug}` };
  return (
    <Shell><Ld of={[person, crumbs(["Characters", "/gta6/characters"], [c.name, `/gta6/characters/${c.slug}`])]} /><DoneHost>
      <main id="main" className="vc">
        <Tabs at="/gta6/characters" />
        <article className="vcp">
          <div className="vcp__i">{c.image && <img src={c.image} alt={c.name} />}</div>
          <div className="vcp__t">
            <p>{c.role[0].toUpperCase() + c.role.slice(1)}</p>
            <h1>{c.name}</h1>
            {c.paras.length ? c.paras.map((t) => <p key={t.slice(0, 40)} className="vcp__b">{t}</p>) : <p className="vcp__b">There is no profile for this character yet.</p>}
            {more.length > 0 && <nav aria-label="More characters">{more.map((x, k) => <a key={k} className="vc__ln" href={`${SITE}/gta6/characters/${x.slug}`}>{x.name}</a>)}</nav>}
          </div>
        </article>
      </main>
    </DoneHost></Shell>
  );
}
