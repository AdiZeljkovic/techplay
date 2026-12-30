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
export const generateMetadata = () => gtaMeta("/gta6/vehicles", "vehicles", {
  title: "GTA 6 Vehicles List: Cars, Bikes, Boats and Aircraft",
  description: "The GTA 6 vehicle list with pictures: cars, motorcycles, boats and aircraft of Leonida. Search the garage and mark what you have driven.",
  keywords: ["GTA 6 vehicles", "GTA 6 cars", "GTA 6 all cars", "GTA VI vehicle list", "GTA 6 motorcycles"],
});

export default async function Vehicles() {
  const items = await getThings("vehicles");
  return <Shell><Ld of={[crumbs(["Vehicles", "/gta6/vehicles"]), game(), ...(items.length ? [listOf("GTA 6 Vehicles", items)] : [])]} /><DoneHost><main id="main" className="vc vc--sub"><Head art="/gta6/card-vehicles.webp" pos="50% 62%" title="GTA 6 vehicles">Cars, motorcycles, boats and aircraft of Leonida. Tick off what you have driven.</Head><Show items={items} what="vehicles" verb="driven" /><aside className="wrap ad adb" aria-label="Advertisement"><DisplayAd /></aside><More at="/gta6/vehicles" /></main></DoneHost></Shell>;
}
