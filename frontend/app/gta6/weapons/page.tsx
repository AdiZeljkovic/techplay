import "../gta.css";
import { getThings } from "@/lib/gta6";
import { Shell } from "../../studios/Shell";
import { PhaseHost, Tabs } from "../Phase";
import { Show } from "../Show";

export const metadata = { title: "GTA 6 Weapons: TechPlay" };

export default async function Weapons() {
  return <Shell><PhaseHost><main id="main" className="vc"><Tabs at="/gta6/weapons" /><Show items={await getThings("weapons")} what="weapons" title="GTA 6 Weapons" lead="Every confirmed firearm, melee weapon and explosive in Grand Theft Auto VI." verb="Mark as used" verbOn="Used" /></main></PhaseHost></Shell>;
}
