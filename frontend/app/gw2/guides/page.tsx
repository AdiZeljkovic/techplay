import "../gw2.css";
import { getGuides, getTracks, type Guide } from "@/lib/gw2";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";
import { Banner } from "../Frame";

export const metadata = { title: "GW2 Guides: TechPlay" };

export const ART: Record<string, string> = { fractals: "fractals", masteries: "masteries", achievements: "achievements", mounts: "mounts", legendary: "legendary", goals: "ascended", "wizards-vault": "vault", progression: "dashboard", "level-80": "next" };
const FIRST = ["level-80", "progression", "masteries", "fractals", "goals", "wizards-vault", "achievements", "legendary"];

export default async function Guides() {
  const [guides, tracks] = await Promise.all([getGuides(), getTracks()]);
  const road = FIRST.flatMap((f) => guides.filter((g) => g.family === f)), mounts = guides.filter((g) => g.family === "mounts");
  const card = (g: Guide) => <li key={g.path}><a href={g.path}><img src={`/gw2/${ART[g.family] ?? "guides"}.webp`} alt="" loading="lazy" /><span><b>{g.title}</b><small>{g.standfirst}</small></span></a></li>;
  return (
    <Shell><AccountHost tracks={tracks}>
      <main id="main" className="tyr">
        <Banner art="guides" on="Guides" title="How the game actually works" line="What each system does and what it asks of you. Start at the top if you just hit 80." />
        <div className="wrap tyr__gd">
          <ol className="tyr__road">{road.map(card)}</ol>
          {mounts.length > 0 && <section><h2 className="tyr__h">How to get every mount</h2><ul className="tyr__mts">{mounts.map((g) => <li key={g.path}><a href={g.path}>{g.title}</a></li>)}</ul></section>}
        </div>
      </main>
    </AccountHost></Shell>
  );
}
