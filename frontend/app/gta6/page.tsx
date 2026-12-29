import "../premiere/home.css";
import "./gta.css";
import "./map.css";
import "./hub.css";
import { Ld } from "@/components/Ld";
import { getCast, getHelp, getMapCounts, getNews, getReview, getThings } from "@/lib/gta6";
import { Shell } from "../studios/Shell";
import { HubView } from "./HubView";
import { crumbs, game, gtaMeta, HUB } from "./meta";
import { DoneHost } from "./Done";

export const revalidate = 900;
export const generateMetadata = () => gtaMeta("/gta6", "hub", {
  title: "GTA 6 Hub: Interactive Map, Collectibles, Cheats, Missions and News",
  description: "Everything for Grand Theft Auto VI in one place: an interactive map with 11,000+ places and a 100% checklist, cheats, the mission list, characters, vehicles, weapons, our review and the latest news.",
  keywords: ["GTA 6", "Grand Theft Auto VI", "GTA 6 map", "GTA 6 characters", "GTA 6 vehicles", "GTA 6 review", "GTA VI", "GTA 6 guide"],
});

export default async function Gta6() {
  const [map, cast, cars, guns, help, news, review] = await Promise.all([getMapCounts(), getCast(), getThings("vehicles"), getThings("weapons"), getHelp(), getNews(), getReview()]);
  return (
    <Shell>
      <Ld of={[game({ description: "Open-world action-adventure game set in Vice City and the state of Leonida, out since November 19, 2026.", applicationCategory: "Game", image: `${HUB}/og-hub.png` }), crumbs()]} />
      <DoneHost><HubView counts={map.counts} total={map.total} cast={cast} things={{ vehicles: cars.length, weapons: guns.length }} help={help} news={news} review={review} /></DoneHost>
    </Shell>
  );
}
