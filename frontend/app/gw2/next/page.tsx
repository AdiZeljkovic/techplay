import "../gw2.css";
import { getTracks } from "@/lib/gw2";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";
import { Next } from "../Next";

export const metadata = { title: "What should I do next? GW2 Advisor: TechPlay" };

export default async function NextPage() {
  const tracks = await getTracks();
  return <Shell><AccountHost tracks={tracks}><Next /></AccountHost></Shell>;
}
