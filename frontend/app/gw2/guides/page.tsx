import "../gw2.css";
import type { Metadata } from "next";
import { Ld } from "@/components/Ld";
import { getGuides } from "@/lib/gw2";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";
import { ART } from "../art";
import { Page } from "../Frame";
import { GuideNav, inOrder } from "../GuideNav";
import { crumbs } from "../jsonld";

export const revalidate = 3600;
export const metadata: Metadata = {
  title: "Guild Wars 2 Guides — Fractals, Masteries, Mounts and Legendaries",
  description: "Guild Wars 2 guides from TechPlay: Agony Resistance and fractals, masteries, mounts, the Wizard's Vault, legendaries and your first ascended set. Each one shows your own progress once an account is connected.",
  keywords: ["guild wars 2 guides", "gw2 guide", "gw2 agony resistance guide", "gw2 mastery guide", "gw2 mount guide", "gw2 legendary guide"],
  alternates: { canonical: "/gw2/guides" },
  openGraph: { title: "Guild Wars 2 Guides", description: "Fractals, masteries, mounts, the Wizard's Vault, legendaries and your first ascended set. Each guide is complete as it is, and personal once an account is connected.", type: "website" },
};

export default async function Guides() {
  const guides = await getGuides(), { road, mounts } = inOrder(guides);
  return (
    <Shell><AccountHost>
      <Ld of={crumbs(["Guild Wars 2 guides", "/gw2/guides"])} />
      <Page art="guides" on="Guides" title="How the game actually works" line="What each system does and what it asks of you. Start at the top if you just hit 80." side={<GuideNav guides={guides} />}>
        {guides.length === 0 && <section className="pl"><p>No guide is published yet.</p></section>}
        <ol className="gds">{road.map((g) => <li key={g.path}><a href={g.path}><img src={`/gw2/${ART[g.family] ?? "guides"}.webp`} alt="" loading="lazy" /><b>{g.title}</b>{g.standfirst && <small>{g.standfirst}</small>}</a></li>)}</ol>
        {mounts.length > 0 && <section className="pl"><h2>How to get every mount</h2><ul className="mts">{mounts.map((g) => <li key={g.path}><a href={g.path}>{g.icon && <img src={g.icon} alt="" width={48} height={48} loading="lazy" />}{g.title}</a></li>)}</ul></section>}
      </Page>
    </AccountHost></Shell>
  );
}
