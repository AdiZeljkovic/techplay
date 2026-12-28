import "../gw2.css";
import { getCraftable, getTracks } from "@/lib/gw2";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";
import { Planner } from "../Planner";

export const metadata = { title: "Crafting planner: GW2 Advisor", robots: { index: false, follow: true } };

export default async function Page() {
  const [items, tracks] = await Promise.all([getCraftable(), getTracks()]);
  return <Shell><AccountHost tracks={tracks}><Planner items={items} /></AccountHost></Shell>;
}
