"use client";
import { useState, type ReactNode } from "react";
import { asset } from "@/lib/profile";
import { plain, type Conv, type Who } from "./data";

/* The small parts every view of the chat shares: a face, a group's faces, the red disc, a few glyphs and the "more" menu. */
export const Disc = () => <span className="disc" aria-hidden="true" />;

export const Pic = ({ src, name, s = 40, dot }: { src?: string | null; name: string; s?: number; dot?: boolean | null }) => (
  <span className="cq__pic" style={{ width: s, height: s }}>
    {src ? <img src={asset(src)!} alt="" width={s} height={s} referrerPolicy="no-referrer" /> : <i aria-hidden="true" style={{ fontSize: Math.round(s * 0.4) }}>{name[0]?.toUpperCase()}</i>}
    {dot != null && <b className={dot ? "is-on" : ""} aria-hidden="true" />}
  </span>
);

export const Stack = ({ who, s = 48 }: { who: Who[]; s?: number }) => (
  <span className={`cq__stk is-${Math.max(1, Math.min(3, who.length))}`} style={{ width: s, height: s }} aria-hidden="true">
    {who.length === 0 && <i>G</i>}
    {who.slice(0, 3).map((w) => (w.avatar_url ? <img key={w.id} src={asset(w.avatar_url)!} alt="" referrerPolicy="no-referrer" /> : <i key={w.id}>{w.username[0]?.toUpperCase()}</i>))}
  </span>
);

export const last = (c: Conv) => {
  const l = c.last_message;
  return l ? `${l.is_mine ? "You: " : c.type === "group" && l.sender ? `${l.sender}: ` : ""}${plain(l.body)}` : "No messages yet";
};

const G = {
  img: <><rect x="3.5" y="5" width="17" height="14" rx="3" /><circle cx="9" cy="10" r="1.5" /><path d="M4.5 17.2l4.7-4.5 3.3 3 2.7-2.4 4.3 3.9" /></>,
  smile: <><circle cx="12" cy="12" r="8.5" /><path d="M8.5 14.2c1.6 2 5.4 2 7 0" /><path d="M9.4 9.7v.5M14.6 9.7v.5" /></>,
  dots: <><circle cx="5.5" cy="12" r="1.3" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" /><circle cx="18.5" cy="12" r="1.3" fill="currentColor" stroke="none" /></>,
  talk: <path d="M5.5 5.5h13A2 2 0 0 1 20.500 7.500v7a2 2 0 0 1-2 2H12l-4.500 3.800V16.500h-2a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z" />,
  tick: <path d="M5.5 12.5l4.200 4.200 8.800-9.200" />,
};
export const Glyph = ({ n }: { n: keyof typeof G }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{G[n]}</svg>
);

/* A round key that opens a short menu. The panel closes any open one on Escape and on a press beside it (data-pop). */
export function More({ label, children }: { label: string; children: (shut: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="cq__mw" data-popbox="">
      <button type="button" className="cq__k" data-pop="" aria-haspopup="menu" aria-expanded={open} aria-label={label} onClick={() => setOpen(!open)}><Glyph n="dots" /></button>
      {open && <span className="cq__menu" role="menu">{children(() => setOpen(false))}</span>}
    </span>
  );
}