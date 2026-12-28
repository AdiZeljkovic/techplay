import "./gv.css";
import type { Metadata } from "next";
import { getHub } from "@/lib/giveaways";
import { generatePageMetadata, ROBOTS_NOINDEX } from "@/lib/seo";
import { Shell } from "../studios/Shell";
import { Hub } from "./Hub";

/* Kept out of search, as on the site before: a prize page that is empty most of the year is not what a search should land on */
export async function generateMetadata(): Promise<Metadata> {
  return { ...(await generatePageMetadata("/giveaways", { title: "Giveaways", description: "Browse active and past giveaways. Enter to win gaming prizes." })), robots: ROBOTS_NOINDEX };
}
export const revalidate = 120;

/* The giveaways in production's order: the header with its numbers, the one ending soonest in the crate, the list with its filters,
   and the rail (how it works, recent winners, your entries). */
export default async function Giveaways() {
  const { hub, list } = await getHub();
  return <Shell><Hub hub={hub} list={list} /></Shell>;
}
