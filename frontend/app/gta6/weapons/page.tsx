import "../gta.css";
import { Ld } from "@/components/Ld";
import { getThings } from "@/lib/gta6";
import { Shell } from "../../studios/Shell";
import { DoneHost } from "../Done";
import { Head, More } from "../Parts";
import { Show } from "../Show";
import { crumbs, game, gtaMeta, listOf } from "../meta";
import { DisplayAd } from "@/components/ads/AdSense";

export const revalidate = 3600;
export const generateMetadata = () => gtaMeta("/gta6/weapons", "weapons", {
  title: "GTA 6 Weapons List: Guns, Melee and Explosives",
  description: "The GTA 6 weapon list with pictures: pistols, rifles, shotguns, SMGs, melee weapons and explosives from Leonida. Search the arsenal and mark what you have used.",
  keywords: ["GTA 6 weapons", "GTA 6 guns", "GTA VI arsenal", "GTA 6 weapons list", "GTA 6 all weapons"],
});

export default async function Weapons() {
  const items = await getThings("weapons");
  return <Shell><Ld of={[crumbs(["Weapons", "/gta6/weapons"]), game(), ...(items.length ? [listOf("GTA 6 Weapons", items)] : [])]} /><DoneHost><main id="main" className="vc vc--sub"><Head art="/gta6/card-weapons.webp" pos="50% 42%" title="GTA 6 weapons">Firearms, melee weapons and explosives of Leonida. Tick off what you have used.</Head><Show items={items} what="weapons" verb="used" /><aside className="wrap ad adb" aria-label="Advertisement"><DisplayAd /></aside><More at="/gta6/weapons" /></main></DoneHost></Shell>;
}
