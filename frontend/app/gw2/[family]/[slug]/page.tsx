import "../../gw2.css";
import { notFound } from "next/navigation";
import { getGuide, getTracks } from "@/lib/gw2";
import { Shell } from "../../../studios/Shell";
import { AccountHost } from "../../Account";
import { Banner } from "../../Frame";
import { ART } from "../../guides/page";

export async function generateMetadata({ params }: { params: Promise<{ family: string; slug: string }> }) {
  const { family, slug } = await params, g = await getGuide(family, slug);
  return { title: `${g?.title ?? "Guide"}: GW2 Advisor` };
}

const day = (s: string) => new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export default async function GuidePage({ params }: { params: Promise<{ family: string; slug: string }> }) {
  const { family, slug } = await params;
  const [g, tracks] = await Promise.all([getGuide(family, slug), getTracks()]);
  if (!g) notFound();
  const next = Object.entries(g.next_steps ?? {});
  return (
    <Shell><AccountHost tracks={tracks}>
      <main id="main" className="tyr">
        <Banner art={ART[g.family] ?? "guides"} on="Guides" title={g.title} line={g.standfirst} />
        <div className="wrap tyr__rd">
          <article className="tyr__prose" dangerouslySetInnerHTML={{ __html: g.body }} />
          <div className="tyr__side">
            {next.length > 0 && <nav aria-label="Where to go from here"><h2 className="tyr__h">Where next</h2><ul>{next.map(([t, h]) => <li key={h}><a href={h}>{t}</a></li>)}</ul></nav>}
            {(g.sources?.length ?? 0) > 0 && <><h2 className="tyr__h">Sources</h2><ul>{g.sources!.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a></li>)}</ul></>}
            {g.wiki?.url && <p><a href={g.wiki.url} target="_blank" rel="noopener noreferrer">Read on the wiki</a></p>}
            <p className="tyr__fine">Updated {day(g.updated_at)}{g.reviewed_at ? `, reviewed ${day(g.reviewed_at)}` : ""}.</p>
          </div>
        </div>
      </main>
    </AccountHost></Shell>
  );
}
