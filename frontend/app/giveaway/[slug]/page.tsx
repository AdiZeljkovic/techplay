import "../../giveaways/gv.css";
import { notFound } from "next/navigation";
import { getGv, getHub } from "@/lib/giveaways";
import { Shell } from "../../studios/Shell";
import { Drop } from "./Drop";

/* One giveaway: the crate with the prize in it, then enter, earn points and the draw. Sample slugs start with "sample-". */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const g = await getGv((await params).slug);
  return { title: g ? `${g.title}: TechPlay giveaway` : "Giveaway: TechPlay" };
}

export default async function Giveaway({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params, g = await getGv(slug);
  if (!g) notFound();
  const { list } = await getHub(g.sample);
  const more = list.filter((x) => x.slug !== slug && !x.ended);
  return <Shell><Drop g={g} more={more} /></Shell>;
}
