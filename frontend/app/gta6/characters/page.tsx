import "../gta.css";
import { SITE } from "@/lib/api";
import { getCast } from "@/lib/gta6";
import { Shell } from "../../studios/Shell";
import { PhaseHost, Tabs } from "../Phase";
import { Cast } from "./Cast";

export const metadata = { title: "GTA 6 Characters: TechPlay" };

export default async function Characters() {
  const cast = await getCast();
  return <Shell><PhaseHost><main id="main" className="vc"><Tabs at="/gta6/characters" /><Cast cast={cast} site={SITE} /></main></PhaseHost></Shell>;
}
