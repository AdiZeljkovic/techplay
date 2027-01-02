import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Story } from "../../_story/StoryView";
import { getDraft } from "@/lib/article";
import { ROBOTS_NOINDEX } from "@/lib/seo";

/* A piece before it is out, for the newsroom: the admin opens this in a frame (next.config.ts lets that one address do so). The key
   is made on the writing screen and runs out in an hour. Never cached, never indexed, never measured, no ads (layout.tsx, ads/config.ts). */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Preview", robots: ROBOTS_NOINDEX };

export default async function Page({ params }: { params: Promise<{ key: string }> }) {
  const a = await getDraft((await params).key);
  if (!a) notFound();
  return <Story a={a} draft />;
}