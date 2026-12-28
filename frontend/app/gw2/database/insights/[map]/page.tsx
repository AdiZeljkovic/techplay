import "../../../gw2.css";
import { notFound } from "next/navigation";
import { getTracks } from "@/lib/gw2";
import { Shell } from "../../../../studios/Shell";
import { AccountHost } from "../../../Account";
import { Atlas } from "../../../Atlas";
import { getAtlas, getMapDetail } from "../../../insights";

type P = { params: Promise<{ map: string }> };

/* One map's insights, the atlas opened on it. The address is "id-slug", as on the live site; the id decides. */
export default async function Page({ params }: P) {
  const id = Number.parseInt((await params).map, 10), [atlas, tracks] = await Promise.all([getAtlas(), getTracks()]);
  const exp = atlas.findIndex((a) => a.maps.some((m) => m.id === id));
  const map = exp < 0 ? null : await getMapDetail(id, atlas[exp].label);
  if (!map) notFound();
  return <Shell><AccountHost tracks={tracks}><Atlas atlas={atlas} start={{ exp, map }} /></AccountHost></Shell>;
}

export async function generateMetadata({ params }: P) {
  const m = await getMapDetail(Number.parseInt((await params).map, 10));
  return { title: m ? `${m.name} mastery insights: TechPlay` : "Not found" };
}
