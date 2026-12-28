import "../../gta.css";
import { notFound } from "next/navigation";
import { SITE } from "@/lib/api";
import { getCast, getPerson } from "@/lib/gta6";
import { Shell } from "../../../studios/Shell";
import { PhaseHost, Tabs } from "../../Phase";

export default async function Character({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [c, cast] = await Promise.all([getPerson(slug), getCast()]);
  if (!c) notFound();
  const i = cast.findIndex((x) => x.slug === slug), prev = cast[(i - 1 + cast.length) % cast.length], next = cast[(i + 1) % cast.length];
  return (
    <Shell><PhaseHost>
      <main id="main" className="vc">
        <Tabs at="/gta6/characters" />
        <article className="vcp">
          <div className="vcp__i"><img src={c.image} alt={c.name} /></div>
          <div className="vcp__t">
            <p>{c.role === "protagonist" ? "Protagonist" : "Supporting"}</p>
            <h1>{c.name}</h1>
            {c.paras.length ? c.paras.map((t) => <p key={t.slice(0, 40)} className="vcp__b">{t}</p>) : <p className="vcp__b">Rockstar has shown this character, and little else so far.</p>}
            <nav aria-label="More characters"><a className="vc__ln" href={`${SITE}/gta6/characters/${prev.slug}`}>{prev.name}</a><a className="vc__ln" href={`${SITE}/gta6/characters/${next.slug}`}>{next.name}</a></nav>
          </div>
        </article>
      </main>
    </PhaseHost></Shell>
  );
}
