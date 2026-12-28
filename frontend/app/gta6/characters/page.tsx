import "../gta.css";
import { Ld } from "@/components/Ld";
import { SITE } from "@/lib/api";
import { getCast } from "@/lib/gta6";
import { Shell } from "../../studios/Shell";
import { DoneHost, Tabs } from "../Done";
import { crumbs, game, gtaMeta, listOf } from "../meta";
import { Cast } from "./Cast";

export const revalidate = 3600;
export const generateMetadata = () => gtaMeta("/gta6/characters", "characters", {
  title: "GTA 6 Characters: Jason, Lucia and Every Confirmed Cast Member",
  description: "Meet every confirmed GTA 6 character, from protagonists Jason Duval and Lucia Caminos to the supporting cast of Vice City and Leonida, each with a full profile.",
  keywords: ["GTA 6 characters", "GTA 6 characters list", "Jason Duval", "Lucia Caminos", "GTA VI cast", "who are the characters in GTA 6"],
});

export default async function Characters() {
  const cast = await getCast();
  return <Shell><Ld of={[crumbs(["Characters", "/gta6/characters"]), game(), ...(cast.length ? [listOf("GTA 6 Characters", cast, "/gta6/characters")] : [])]} /><DoneHost><main id="main" className="vc"><Tabs at="/gta6/characters" /><Cast cast={cast} site={SITE} /></main></DoneHost></Shell>;
}
