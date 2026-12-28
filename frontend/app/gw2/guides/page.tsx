import "../gw2.css";
import type { Metadata } from "next";
import { Ld } from "@/components/Ld";
import { getGuides } from "@/lib/gw2";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";
import { ART } from "../art";
import { Banner } from "../Frame";
import { crumbs } from "../jsonld";
import type { PublicGuideSummary } from "../types";

export const revalidate = 3600;
export const metadata: Metadata = {
  title: "Guild Wars 2 Guides — Fractals, Masteries, Mounts and Legendaries",
  description: "Guild Wars 2 guides from TechPlay: Agony Resistance and fractals, masteries, mounts, the Wizard's Vault, legendaries and your first ascended set. Each one shows your own progress once an account is connected.",
  keywords: ["guild wars 2 guides", "gw2 guide", "gw2 agony resistance guide", "gw2 mastery guide", "gw2 mount guide", "gw2 legendary guide"],
  alternates: { canonical: "/gw2/guides" },
  openGraph: { title: "Guild Wars 2 Guides", description: "Fractals, masteries, mounts, the Wizard's Vault, legendaries and your first ascended set. Each guide is complete as it is, and personal once an account is connected.", type: "website" },
};

const FIRST = ["level-80", "progression", "masteries", "fractals", "goals", "wizards-vault", "achievements", "legendary"];
const rank = (f: string) => { const i = FIRST.indexOf(f); return i < 0 ? FIRST.length : i; };

export default async function Guides() {
  const guides = await getGuides(), road = guides.filter((g) => g.family !== "mounts").sort((a, b) => rank(a.family) - rank(b.family)), mounts = guides.filter((g) => g.family === "mounts");
  const card = (g: PublicGuideSummary) => <li key={g.path}><a href={g.path}><img src={`/gw2/${ART[g.family] ?? "guides"}.webp`} alt="" loading="lazy" /><span><b>{g.title}</b>{g.standfirst && <small>{g.standfirst}</small>}</span></a></li>;
  return (
    <Shell><AccountHost>
      <Ld of={crumbs(["Guild Wars 2 guides", "/gw2/guides"])} />
      <main id="main" className="tyr">
        <Banner art="guides" on="Guides" title="How the game actually works" line="What each system does and what it asks of you. Start at the top if you just hit 80." />
        <div className="wrap tyr__gd">
          {guides.length === 0 && <p className="tyr__none">No guide is published yet.</p>}
          <ol className="tyr__road">{road.map(card)}</ol>
          {mounts.length > 0 && <section><h2 className="tyr__h">How to get every mount</h2><ul className="tyr__mts">{mounts.map((g) => <li key={g.path}><a href={g.path}>{g.title}</a></li>)}</ul></section>}
        </div>
      </main>
    </AccountHost></Shell>
  );
}
