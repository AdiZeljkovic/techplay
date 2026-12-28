import "../gw2.css";
import { getTracks } from "@/lib/gw2";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";
import { Climb } from "../Climb";
import { getAtlas } from "../insights";

export const metadata = { title: "Masteries: GW2 Advisor", robots: { index: false, follow: true } };

export default async function Page() {
  const [tracks, atlas] = await Promise.all([getTracks(), getAtlas()]);
  return <Shell><AccountHost tracks={tracks}><Climb atlas={atlas} /></AccountHost></Shell>;
}
