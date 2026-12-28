import "../../gw2.css";
import { notFound } from "next/navigation";
import { getTracks } from "@/lib/gw2";
import { Shell } from "../../../studios/Shell";
import { AccountHost } from "../../Account";
import { Atlas } from "../../Atlas";
import { getAtlas } from "../../insights";

export const metadata = { title: "GW2 Mastery insights: TechPlay" };

/* Every map with mastery insights, by expansion, on the game's own map */
export default async function Page({ searchParams }: { searchParams: Promise<{ x?: string }> }) {
  const [atlas, tracks, { x }] = await Promise.all([getAtlas(), getTracks(), searchParams]);
  if (!atlas.length) notFound();
  return <Shell><AccountHost tracks={tracks}><Atlas atlas={atlas} start={{ exp: Math.max(0, atlas.findIndex((a) => a.region === x)), map: null }} /></AccountHost></Shell>;
}
