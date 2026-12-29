import { shot } from "@/lib/shot";
import type { ReactNode } from "react";

/* What the pages under the hub share. They have no bar of their own: a link back at the top, the rest of the hub at the bottom. */
export type Door = { h: string; art: string; pos: string; t: string; s: string };
export const DOORS: Door[] = [
  { h: "/gta6/map", art: "/gta6/leonida.webp", pos: "50% 50%", t: "Interactive map", s: "Every collectible, safe and shop" },
  { h: "/gta6/characters", art: "/gta6/hero.jpg", pos: "62% 20%", t: "Characters", s: "Jason, Lucia and the rest" },
  { h: "/gta6/vehicles", art: "/gta6/card-vehicles.webp", pos: "50% 60%", t: "Vehicles", s: "Cars, bikes, boats and aircraft" },
  { h: "/gta6/weapons", art: "/gta6/card-weapons.webp", pos: "50% 40%", t: "Weapons", s: "Guns, melee and explosives" },
  { h: "/gta6/everything-we-know", art: "/gta6/card-everything.webp", pos: "50% 70%", t: "Facts and FAQ", s: "Platforms, price, storage, PC" },
];

export const Doors = ({ items }: { items: Door[] }) => (
  <section className="ghd wrap" aria-label="More in the hub">
    <ul>{items.map((d) => <li key={d.h}><a href={d.h}><img src={shot(d.art, 640)} alt="" style={{ objectPosition: d.pos }} loading="lazy" /><span><b>{d.t}</b><small>{d.s}</small></span></a></li>)}</ul>
  </section>
);
export const More = ({ at }: { at: string }) => <Doors items={DOORS.filter((d) => d.h !== at)} />;

export const Back = ({ to = [] }: { to?: [string, string][] }) => (
  <nav className="gtb" aria-label="Breadcrumb"><a href="/gta6">GTA 6 Hub</a>{to.map(([t, h]) => <a key={h} href={h}>{t}</a>)}</nav>
);

export const Head = ({ art, pos, title, children }: { art: string; pos: string; title: string; children: ReactNode }) => (
  <section className="gth">
    <img src={shot(art, 1920)} alt="" style={{ objectPosition: pos }} fetchPriority="high" />
    <div className="wrap"><Back /><h1>{title}</h1><p>{children}</p></div>
  </section>
);
