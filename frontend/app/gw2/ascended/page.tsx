import "../gw2.css";
import { Ascended } from "../Ascended";
import armour from "../armour.json";
import { getTracks } from "@/lib/gw2";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";

export const metadata = { title: "Ascended armour: GW2 Advisor" };

export default async function Page() {
  const tracks = await getTracks();
  return <Shell><AccountHost tracks={tracks}><Ascended armour={armour as any} /></AccountHost></Shell>;
}
