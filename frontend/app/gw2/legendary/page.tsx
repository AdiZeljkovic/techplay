import "../gw2.css";
import { Legendary, type Leg, type Source } from "../Legendary";
import all from "../legendary.json";
import sources from "../forge-sources.json";
import { getTracks } from "@/lib/gw2";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";

export const metadata = { title: "Legendary: GW2 Advisor" };

export default async function Page() {
  const tracks = await getTracks();
  return <Shell><AccountHost tracks={tracks}><Legendary all={all as Leg[]} sources={sources as Source[]} /></AccountHost></Shell>;
}
