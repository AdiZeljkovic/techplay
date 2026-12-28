import "./gv.css";
import { getHub } from "@/lib/giveaways";
import { Shell } from "../studios/Shell";
import { Hub } from "./Hub";

export const metadata = { title: "Giveaways: TechPlay" };

/* The giveaways in production's order: the header with its numbers, the one ending soonest in the crate, the list with its filters,
   and the rail (how it works, recent winners, your entries). ?sample=1 shows a labelled sample while production runs none. */
export default async function Giveaways({ searchParams }: { searchParams: Promise<{ sample?: string }> }) {
  const q = await searchParams, { hub, list } = await getHub(!!q.sample);
  return <Shell><Hub hub={hub} list={list} /></Shell>;
}
