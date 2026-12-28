import "../gw2.css";
import type { Metadata } from "next";
import { Ld } from "@/components/Ld";
import { getChanges } from "@/lib/gw2";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";
import { Changes } from "../Changes";
import { Banner } from "../Frame";
import { crumbs } from "../jsonld";

export const revalidate = 3600;
export const metadata: Metadata = {
  title: "What changed in Guild Wars 2 — for returning players",
  description: "Every change since 2023 that a returning Guild Wars 2 player needs to know, dated and sourced: expansions, the Wizard's Vault, relics, raids, the October 2026 Living World bundling.",
  alternates: { canonical: "/gw2/whats-new" },
};

export default async function WhatChanged() {
  const all = await getChanges();
  return (
    <Shell><AccountHost>
      <Ld of={crumbs(["What changed in Guild Wars 2", "/gw2/whats-new"])} />
      <main id="main" className="tyr">
        <Banner art="whats-new" on="What changed" title="What changed while you were away" line="Every dated change worth knowing, with a source you can check." />
        <Changes all={[...all].sort((a, b) => b.date.localeCompare(a.date))} />
      </main>
    </AccountHost></Shell>
  );
}
