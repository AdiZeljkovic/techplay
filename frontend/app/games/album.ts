"use client";
import { createContext, useContext } from "react";
import type { Seed } from "./Shelf";

export { TIERS, tierOf, type Tier } from "./rarity";

/* The album: a game counts as collected when it sits on the shelf as anything but a wish or a drop */
export const HAVE = new Set(["playing", "replaying", "played", "backlog", "completed"]);
export type Album = {
  member: boolean;
  status: (slug: string) => string | undefined;
  has: (slug: string) => boolean;
  hover: (g: Seed | null) => void;
  roll: (q?: Record<string, string>, label?: string) => void;
  say: (text: string, sub?: string) => void;
  play: (f: number, loud?: number) => void;
};
export const AlbumCtx = createContext<Album>({ member: false, status: () => undefined, has: () => false, hover: () => {}, roll: () => {}, say: () => {}, play: () => {} });
export const useAlbum = () => useContext(AlbumCtx);
