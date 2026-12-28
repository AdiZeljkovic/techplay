import "./settings.css";
import { ROBOTS_NOINDEX } from "@/lib/seo";
import { Shell } from "../studios/Shell";
import { sectionOf } from "./sections";
import { Settings } from "./Settings";

export const metadata = { title: "Settings", robots: ROBOTS_NOINDEX };

/* The account's own page. The server only knows which section was asked for; everything in it is read in the browser, with the
   member's token. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Shell><Settings start={sectionOf(await searchParams)} /></Shell>;
}
