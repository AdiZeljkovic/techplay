import type { ReactNode } from "react";
import { day } from "./hero";

/* The small parts every page of the advisor is made of. No hooks, so server pages and client islands both read them. */
export const Bar = ({ a, b }: { a: number; b: number }) => <i className="br" aria-hidden="true"><u style={{ width: `${Math.min(100, Math.max(0, a / Math.max(1, b) * 100))}%` }} /></i>;
export const Pic = ({ src, n = 40 }: { src: string | null | undefined; n?: number }) => src ? <img src={src} alt="" width={n} height={n} loading="lazy" /> : <span className="nop" style={{ width: n, height: n }} />;
export const Facts = ({ list }: { list: [ReactNode, ReactNode][] }) => <ul className="pl fc">{list.map(([v, l], i) => <li key={i}><b>{v}</b><span>{l}</span></li>)}</ul>;
/* A link out to the wiki when we have one, the bare name when we do not */
export const Out = ({ w, children }: { w?: { url: string } | null; children: ReactNode }) => w ? <a href={w.url} target="_blank" rel="noopener noreferrer">{children}</a> : <>{children}</>;

/* Game weeks as columns, oldest first. The count sits on the column, so no axis is needed. */
export function Weeks({ list, what }: { list: { starts_at: string; n: number }[]; what: string }) {
  const top = Math.max(1, ...list.map((w) => w.n));
  return <ul className="wks" aria-label={`${what} per week: ${list.map((w) => w.n).join(", ")}`}>{list.map((w) => <li key={w.starts_at} title={`Week of ${day(w.starts_at)}`}><b>{w.n}</b><i style={{ height: `${w.n ? Math.round(w.n / top * 72) + 6 : 2}px` }} /></li>)}</ul>;
}
