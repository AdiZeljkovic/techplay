import "./gw2.css";
import { getSeason, getTracks } from "@/lib/gw2";
import { Shell } from "../studios/Shell";
import { AccountHost } from "./Account";
import { Tonight } from "./Tonight";

export const metadata = { title: "GW2 Advisor: TechPlay" };

export default async function Gw2() {
  const [tracks, season] = await Promise.all([getTracks(), getSeason()]);
  return <Shell><AccountHost tracks={tracks}><Tonight season={season} /></AccountHost></Shell>;
}
