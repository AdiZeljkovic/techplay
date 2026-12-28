"use client";

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/* A game in play as the console draws it; art is its own wide picture, cover_url its box */
export type Play = { slug: string; name: string; cover_url: string | null; art: string | null; pos?: string; hours: number; tracked: boolean; platform: string | null; progress?: number; source?: string | null; tone?: string };

export const sinceOf = (u: any) => u.created_at ? `${MON[Number(u.created_at.slice(5, 7)) - 1]} ${u.created_at.slice(0, 4)}` : null;
