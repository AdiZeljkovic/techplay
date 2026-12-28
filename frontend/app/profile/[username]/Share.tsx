"use client";
import { useEffect, useRef, useState } from "react";
import { ORIGIN } from "@/lib/api";
import { say } from "@/lib/client";
import { asset, shelfOf, shelfPath, type Shelf } from "@/lib/profile";
import { nf, rankArt, rankTitle, useRead } from "./Frame";

const W = 1200, H = 630;
const via = (u: string) => `/api/img?u=${encodeURIComponent(u)}`;
const load = (src: string) => new Promise<HTMLImageElement | null>((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
function fit(c: CanvasRenderingContext2D, im: HTMLImageElement, x: number, y: number, w: number, h: number, top = .25) {
  const s = Math.max(w / im.width, h / im.height), sw = w / s, sh = h / s;
  c.drawImage(im, (im.width - sw) / 2, (im.height - sh) * top, sw, sh, x, y, w, h);
}
const box = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); };

/* The card, drawn to an image the size every network unfurls: the console in the page's colour, the member card in its bay,
   the figures in sunk readouts and the most played games on its screen. Everything on it is the player's own. */
async function draw(cv: HTMLCanvasElement, host: HTMLElement, p: any, top: any[]) {
  const c = cv.getContext("2d"); if (!c) return;
  const cs = getComputedStyle(host), u = p.user, st = p.stats, head = cs.getPropertyValue("--head").trim() || "sans-serif", body = cs.getPropertyValue("--body").trim() || "sans-serif", name = u.display_name ?? u.username;
  await Promise.all([document.fonts.load(`600 64px ${head}`), document.fonts.load(`500 22px ${body}`)]).catch(() => {});
  const games = top.filter((e) => e.hours_played > 0 && e.game.cover_url).slice(0, 3), ava = asset(u.avatar_url);
  const [face, crest, ...art] = await Promise.all([ava ? load(via(ava)) : null, load(rankArt(u.rank?.name ?? "Newcomer")), ...games.map((e) => load(via(e.game.cover_url)))]);
  const wide = (px: number, w = 600) => { c.font = `${w} ${px}px ${head}`; (c as any).fontStretch = "expanded"; }, text = (px: number, w = 500) => { c.font = `${w} ${px}px ${body}`; (c as any).fontStretch = "normal"; };
  /* the console's colour is read off the page; its sunk parts and its edge are mixed from it */
  c.fillStyle = "#2B2440"; c.fillStyle = cs.getPropertyValue("--amb").trim() || "#2B2440";
  const m = /^#(..)(..)(..)$/.exec(String(c.fillStyle)), amb = m ? m.slice(1).map((h) => parseInt(h, 16)) : [43, 36, 64];
  const tone = (k: number) => `rgb(${amb.map((n) => Math.round(n * k)).join(",")})`;
  const sunk = (x: number, y: number, w: number, h: number, r: number) => { c.fillStyle = tone(.62); box(c, x, y, w, h, r); c.fill(); c.save(); box(c, x, y, w, h, r); c.clip(); c.fillStyle = "rgba(0,0,0,.24)"; c.fillRect(x, y, w, 4); c.restore(); };
  c.fillStyle = tone(1); c.fillRect(0, 0, W, H); c.fillStyle = "rgba(255,255,255,.24)"; c.fillRect(0, 0, W, 4); c.fillStyle = tone(.52); c.fillRect(0, H - 14, W, 14);

  sunk(36, 36, 406, 544, 30);
  const cx = 48, cy = 48, cw = 382, ch = 520;
  c.save(); box(c, cx, cy, cw, ch, 20); c.clip(); c.fillStyle = "#17151F"; c.fillRect(cx, cy, cw, ch); if (face) fit(c, face, cx, cy, cw, ch, .2);
  const s = c.createLinearGradient(0, cy, 0, cy + ch); s.addColorStop(0, "rgba(8,7,12,.6)"); s.addColorStop(.3, "rgba(8,7,12,0)"); s.addColorStop(.62, "rgba(8,7,12,0)"); s.addColorStop(1, "rgba(8,7,12,.96)"); c.fillStyle = s; c.fillRect(cx, cy, cw, ch); c.restore();
  c.strokeStyle = u.rank?.color ?? "#fff"; c.lineWidth = 3; box(c, cx, cy, cw, ch, 20); c.stroke();
  c.fillStyle = "#fff"; wide(68); c.fillText(String(st.level), cx + 22, cy + 76); text(16, 600); c.fillText("Level", cx + 24, cy + 100);
  if (crest) c.drawImage(crest, cx + cw - 142, cy + 8, 134, 134);
  wide(30); c.fillText(rankTitle(u.rank?.name), cx + 22, cy + ch - 56); text(18); c.fillStyle = "rgba(255,255,255,.92)"; c.fillText(`${nf(st.xp)} XP`, cx + 22, cy + ch - 26);

  const x = 474, rw = W - 48 - x; c.fillStyle = "#fff"; let px = 60; wide(px); while (c.measureText(name).width > rw && px > 34) { px -= 2; wide(px); } c.fillText(name, x, 104);
  text(24); c.fillStyle = "rgba(255,255,255,.94)"; c.fillText(`@${u.username}`, x, 140);
  const stats = [[nf(st.games_count), "Games"], [nf(p.player_card?.hours ?? st.hours_played), "Hours"], [nf(st.completed_count), "Finished"], [`${st.achievements_count}/${st.achievements_total}`, "Trophies"]];
  stats.forEach(([v, k], n) => { const sx = x + n * 172; sunk(sx, 166, 160, 92, 16); c.fillStyle = "#fff"; wide(32); c.fillText(v, sx + 18, 212); text(17); c.fillStyle = "rgba(255,255,255,.92)"; c.fillText(k, sx + 18, 240); });
  const sy = 276, sh = 252; c.fillStyle = "#0B0A10"; box(c, x, sy, rw, sh, 18); c.fill();
  if (!games.length) { text(20); c.fillStyle = "rgba(255,255,255,.86)"; c.textAlign = "center"; c.fillText("Nothing played yet", x + rw / 2, sy + sh / 2 + 7); c.textAlign = "left"; }
  games.forEach((e, n) => {
    const im = art[n], gx = x + 14 + n * 221, gy = sy + 14, gw = 208, gh = sh - 28, hrs = `${nf(e.hours_played)} h`;
    c.save(); box(c, gx, gy, gw, gh, 6); c.clip(); c.fillStyle = "#17151F"; c.fillRect(gx, gy, gw, gh); if (im) fit(c, im, gx, gy, gw, gh, .2); c.restore();
    text(17, 600); const tw = c.measureText(hrs).width; c.fillStyle = "#0B0A10"; box(c, gx + 8, gy + gh - 38, tw + 20, 30, 8); c.fill(); c.fillStyle = "#fff"; c.fillText(hrs, gx + 18, gy + gh - 17);
  });
  c.textAlign = "right"; wide(24); const tail = "PLAY", tw = c.measureText(tail).width; c.fillStyle = "#FF3B47"; c.fillText(tail, W - 48, 582); c.fillStyle = "#fff"; c.fillText("TECH", W - 48 - tw, 582); c.textAlign = "left";
  text(18); c.fillStyle = "rgba(255,255,255,.92)"; c.fillText(`techplay.gg/profile/${u.username}`, x, 582);
}

export function Share({ p, top: seed, onClose }: { p: any; top?: Shelf; onClose: () => void }) {
  const dlg = useRef<HTMLDialogElement>(null), cv = useRef<HTMLCanvasElement>(null), [ready, setReady] = useState(false), [copied, setCopied] = useState(false), [can, setCan] = useState(false), u = p.user.username, url = `${ORIGIN}/profile/${encodeURIComponent(u)}`;
  const { data: most, wait } = useRead<Shelf>(shelfPath(u, { sort: "hours", size: 12 }), seed, shelfOf), top = most?.items;
  useEffect(() => { const el = dlg.current; if (!el) return; if (!el.open) el.showModal(); setCan(typeof navigator.share === "function"); if (wait) return; draw(cv.current!, el, p, top ?? []).then(() => setReady(true), () => say("The card could not be drawn.", "bad")); }, [p, top, wait]);
  const save = () => cv.current?.toBlob((b) => { if (!b) return; const a = document.createElement("a"), link = URL.createObjectURL(b); a.href = link; a.download = `techplay-${u}.png`; a.click(); URL.revokeObjectURL(link); }, "image/png");
  const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); } catch { say("The link could not be copied. It is in the address bar.", "bad"); } };
  return (
    <dialog ref={dlg} className="gm__dlg gm__sh" aria-label="Share card" onClose={onClose}>
      <header><h2>Share card</h2><button type="button" className="gm__x2" aria-label="Close" onClick={() => dlg.current?.close()}>×</button></header>
      <canvas ref={cv} width={W} height={H} role="img" aria-label={`${p.user.display_name ?? u}'s player card`} aria-busy={!ready} />
      <div>
        {can && <button type="button" className="pill" onClick={() => navigator.share?.({ title: `${p.user.display_name ?? u} on TechPlay`, url }).catch(() => {})}>Share<span className="disc" aria-hidden="true" /></button>}
        <button type="button" className="btn sv__b" disabled={!ready} onClick={save}>Save image</button>
        <button type="button" className="btn sv__b" onClick={copy}>{copied ? "Link copied" : "Copy link"}</button>
      </div>
    </dialog>
  );
}
