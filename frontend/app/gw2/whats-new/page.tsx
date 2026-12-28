import "../gw2.css";
import { getChanges, getTracks } from "@/lib/gw2";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";
import { Changes } from "../Changes";
import { Banner } from "../Frame";

export const metadata = { title: "What changed in GW2: TechPlay" };

export default async function WhatChanged() {
  const [all, tracks] = await Promise.all([getChanges(), getTracks()]);
  return (
    <Shell><AccountHost tracks={tracks}>
      <main id="main" className="tyr">
        <Banner art="whats-new" on="What changed" title="What changed while you were away" line="Every dated change worth knowing, with a source you can check." />
        <div className="wrap tyr__ch"><Changes all={[...all].sort((a, b) => b.date.localeCompare(a.date))} /></div>
      </main>
    </AccountHost></Shell>
  );
}
