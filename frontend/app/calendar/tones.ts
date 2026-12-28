import { vivid } from "@/lib/game";
import { ground } from "@/lib/premiere";

/* The colour a game's card stands on: taken from its own picture, as everywhere on the site */
export const tones = async (l: { slug: string; cover?: string }[]) =>
  Object.fromEntries(await Promise.all(l.filter((g) => g.cover).map(async (g) => [g.slug, ground(await vivid(g.cover as string))] as const))) as Record<string, string>;
