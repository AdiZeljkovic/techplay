import "../gw2.css";
import { Ledger } from "../Ledger";
import type { Leg } from "../Legendary";
import legendary from "../legendary.json";
import { getTracks } from "@/lib/gw2";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";

export const metadata = { title: "Account: GW2 Advisor" };

export default async function Page() {
  const tracks = await getTracks();
  return <Shell><AccountHost tracks={tracks}><Ledger legendary={legendary as Leg[]} /></AccountHost></Shell>;
}
