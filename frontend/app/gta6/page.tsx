import "./gta.css";
import { Ld } from "@/components/Ld";
import { getCast, getNews, getPlaces, getReview, getThings } from "@/lib/gta6";
import { Shell } from "../studios/Shell";
import { Hub } from "./Hub";
import { crumbs, game, gtaMeta, HUB } from "./meta";
import { DoneHost } from "./Done";

export const revalidate = 900;
export const generateMetadata = () => gtaMeta("/gta6", "hub", {
  title: "GTA 6: Interactive Map, Characters, Vehicles and Complete Guide",
  description: "Everything for Grand Theft Auto VI in one place: an interactive map with 1,000+ locations, the full cast, every known vehicle and weapon, our review and the latest GTA 6 news.",
  keywords: ["GTA 6", "Grand Theft Auto VI", "GTA 6 map", "GTA 6 characters", "GTA 6 vehicles", "GTA 6 review", "GTA VI", "GTA 6 guide"],
});

export default async function Gta6() {
  const [places, cast, cars, guns, news, review] = await Promise.all([getPlaces(), getCast(), getThings("vehicles"), getThings("weapons"), getNews(), getReview()]);
  return (
    <Shell>
      <Ld of={[game({ description: "Open-world action-adventure game set in Vice City and the state of Leonida, out since November 19, 2026.", applicationCategory: "Game", image: `${HUB}/og-hub.png` }), crumbs()]} />
      <DoneHost><Hub places={places} cast={cast} counts={{ vehicles: cars.length, weapons: guns.length }} news={news} review={review} /></DoneHost>
    </Shell>
  );
}
