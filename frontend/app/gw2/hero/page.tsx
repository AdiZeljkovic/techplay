import "../gw2.css";
import { HeroPanel } from "../HeroPanel";
import { getTracks } from "@/lib/gw2";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";

export const metadata = { title: "Hero: GW2 Advisor" };

export default async function Page() {
  const tracks = await getTracks();
  return <Shell><AccountHost tracks={tracks}><HeroPanel /></AccountHost></Shell>;
}
