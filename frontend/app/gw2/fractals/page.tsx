import "../gw2.css";
import { Fractals } from "../Fractals";
import { getTracks, getDailyFractals } from "@/lib/gw2";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";

export const metadata = { title: "Fractals: GW2 Advisor" };

export default async function Page() {
  const [tracks, day] = await Promise.all([getTracks(), getDailyFractals()]);
  return <Shell><AccountHost tracks={tracks}><Fractals today={day?.today ?? null} tomorrow={day?.tomorrow ?? null} /></AccountHost></Shell>;
}
