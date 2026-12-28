import "./gta.css";
import { getCast, getNews, getPlaces, getReview, getThings } from "@/lib/gta6";
import { Shell } from "../studios/Shell";
import { Hub } from "./Hub";
import { PhaseHost } from "./Phase";

export const metadata = { title: "GTA 6 Hub: TechPlay" };

export default async function Gta6() {
  const [places, cast, cars, guns, news, review] = await Promise.all([getPlaces(), getCast(), getThings("vehicles"), getThings("weapons"), getNews(), getReview()]);
  return <Shell><PhaseHost><Hub places={places} cast={cast} counts={{ vehicles: cars.length, weapons: guns.length }} news={news} review={review} /></PhaseHost></Shell>;
}
