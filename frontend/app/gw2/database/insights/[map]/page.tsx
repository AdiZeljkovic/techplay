import "../../../gw2.css";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Ld } from "@/components/Ld";
import { getAtlas, getMapDetail } from "@/lib/gw2";
import { Shell } from "../../../../studios/Shell";
import { AccountHost } from "../../../Account";
import { Atlas } from "../../../Atlas";
import { mapHref } from "../../../insights";
import { crumbs } from "../../../jsonld";

/* Built the first time somebody asks for one */
export const revalidate = 86400;
export const dynamicParams = true;
export const generateStaticParams = () => [];

type P = { params: Promise<{ map: string }> };
const idOf = async (p: P["params"]) => Number.parseInt((await p).map, 10) || 0;

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const m = await getMapDetail(await idOf(params));
  if (!m) return { title: "Not found", robots: { index: false, follow: false } };
  return { title: `${m.name} mastery insights — Guild Wars 2`, description: `All ${m.total} Mastery Insights in ${m.name}, with the nearest waypoint's chat code for each.`, alternates: { canonical: mapHref(m) } };
}

/* One map's insights, the atlas opened on it. The address is "id-slug"; the id decides. */
export default async function Page({ params }: P) {
  const id = await idOf(params), [atlas, map] = await Promise.all([getAtlas(), getMapDetail(id)]), exp = atlas.findIndex((a) => a.maps.some((m) => m.id === id));
  if (!map || exp < 0) notFound();
  return <Shell><AccountHost><Ld of={crumbs(["Guild Wars 2 database", "/gw2/database"], ["Mastery insights", "/gw2/database/insights"], [map.name, mapHref(map)])} /><Atlas atlas={atlas} start={{ exp, map }} /></AccountHost></Shell>;
}
