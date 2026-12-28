import "../gw2.css";
import { Story } from "../Story";
import { getTracks } from "@/lib/gw2";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";

export const metadata = { title: "Story: GW2 Advisor" };

export default async function Page() {
  const tracks = await getTracks();
  return <Shell><AccountHost tracks={tracks}><Story /></AccountHost></Shell>;
}
