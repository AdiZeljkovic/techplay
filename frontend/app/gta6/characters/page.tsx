import "../gta.css";
import { Ld } from "@/components/Ld";
import { getCast } from "@/lib/gta6";
import { Shell } from "../../studios/Shell";
import { More } from "../Parts";
import { crumbs, game, gtaMeta, listOf } from "../meta";
import { Cast } from "./Cast";
import { DisplayAd } from "@/components/ads/AdSense";

export const revalidate = 3600;
export const generateMetadata = () => gtaMeta("/gta6/characters", "characters", {
  title: "GTA 6 Characters: Jason, Lucia and the Full Cast",
  description: "Meet the characters of GTA 6, from protagonists Jason Duval and Lucia Caminos to the supporting cast of Vice City and Leonida, each with a full profile.",
  keywords: ["GTA 6 characters", "GTA 6 characters list", "Jason Duval", "Lucia Caminos", "GTA VI cast", "who are the characters in GTA 6"],
});

export default async function Characters() {
  const cast = await getCast();
  return <Shell><Ld of={[crumbs(["Characters", "/gta6/characters"]), game(), ...(cast.length ? [listOf("GTA 6 Characters", cast, "/gta6/characters")] : [])]} /><main id="main" className="vc vc--sub"><Cast cast={cast} /><aside className="wrap ad adb" aria-label="Advertisement"><DisplayAd /></aside><More at="/gta6/characters" /></main></Shell>;
}
