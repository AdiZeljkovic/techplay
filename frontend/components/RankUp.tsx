"use client";
import "./rankup.css";
import { useEffect, useRef, useState } from "react";
import { RANK_LIST, rankColor, rankImg, rankOf } from "@/lib/ranks";
import type { Me } from "@/lib/me";
import { RANKS } from "@/lib/profile";
import { mountOwl } from "./owlStage";

export type RankMe = { username: string; xp: number; rank: string; rankMin: number; next: string | null; nextMin: number };
/* The screen for the rank a notification names. The current rank has its figures on the member; an older one takes them from the ladder */
export function rankMe(me: Me, name?: string | null): RankMe {
  const r = rankOf(name ?? me.rank), up = RANK_LIST[r.step + 1];
  return r.step === rankOf(me.rank).step ? { username: me.username, xp: me.xp, rank: me.rank, rankMin: me.rankMin, next: me.next, nextMin: me.nextMin }
    : { username: me.username, xp: me.xp, rank: r.live, rankMin: RANKS[r.step][1], next: up?.live ?? null, nextMin: up ? RANKS[up.step][1] : 0 };
}
const n = (x: number) => x.toLocaleString("en-GB");

/* The rank-up moment. The portal already sends it (RankUpNotification: "You reached {rank}!"); here it gets its screen.
   Buffy drops in spinning and lands in the era's light; then the ladder lights the new step, the bar shows the way to the next rank,
   and the owl can be turned by hand. It opens by itself once, on the first visit after the rank was reached, and again from the bell's row. */
export function RankUp({ me, onClose }: { me: RankMe; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), stage = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "falling" | "landed" | "failed">("loading");
  const r = rankOf(me.rank), color = rankColor(me.rank), next = me.next ? rankOf(me.next) : null;
  const span = Math.max(1, me.nextMin - me.rankMin), pct = next ? Math.max(0, Math.min(100, Math.round(((me.xp - me.rankMin) / span) * 100))) : 100;

  useEffect(() => {
    const d = box.current; if (d && !d.open) d.showModal();
    const html = document.documentElement, prev = html.style.overflow; html.style.overflow = "hidden";
    return () => { html.style.overflow = prev; };
  }, []);
  useEffect(() => {
    const host = stage.current; if (!host) return;
    /* a blocked or very slow 3D file never says it failed: after 12 seconds the words come with the picture */
    let late: ReturnType<typeof setTimeout> | undefined = undefined;
    const stop = mountOwl(host, me.rank, { intro: true, distance: 8.2, lift: .17, zoom: false, onReady: () => { clearTimeout(late); setState("falling"); }, onLanded: () => setState("landed"), onFail: () => { clearTimeout(late); setState("failed"); } });
    late = setTimeout(() => { stop(); setState("failed"); }, 12000);
    return () => { clearTimeout(late); stop(); };
  }, [me.rank]);

  return (
    <dialog ref={box} className={`ru is-${state}`} aria-labelledby="ru-h" aria-describedby="ru-d" onClose={onClose} style={{ ["--era" as string]: color }}>
      <div className="ru__beam" aria-hidden="true" />
      <div className="ru__stage" ref={stage} role="img" aria-label={`${r.title}, Buffy the owl in 3D. Drag to turn it.`}>
        {state === "failed" && <img className="ru__alt" src={rankImg(me.rank, "reveal")} alt="" width={280} height={280} />}
      </div>
      <div className="ru__flash" aria-hidden="true" />
      <p className="ru__eb">Rank up</p>
      <div className="ru__txt">
        <p className="ru__you">You reached</p>
        <h2 id="ru-h">{r.title}</h2>
        <p className="ru__meta" id="ru-d">Rank {r.step + 1} of 20 · {r.era} era · from {n(me.rankMin)} XP</p>
        <ol className="ru__lad" aria-label={`Rank ${r.step + 1} of 20`}>
          {RANK_LIST.map((x) => <li key={x.slug} className={x.step < r.step ? "is-got" : x.step === r.step ? "is-now" : ""} style={{ ["--c" as string]: rankColor(x.slug), ["--i" as string]: x.step }} title={x.title} />)}
        </ol>
        {next ? (
          <div className="ru__next">
            <p><span>Next: <b>{next.title}</b> at {n(me.nextMin)} XP</span><span>{n(Math.max(0, me.nextMin - me.xp))} XP to go</span></p>
            <span className="ru__bar" role="progressbar" aria-label={`Progress to ${next.title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><i style={{ width: `${pct}%` }} /></span>
          </div>
        ) : <p className="ru__meta">The top of the ladder. There is no rank above this one.</p>}
        <p className="ru__btns">
          <a className="btn ru__go" href={`/profile/${me.username}`}>See it on your profile</a>
          <button type="button" className="ru__x" onClick={() => box.current?.close()}>Continue<kbd className="kb">Esc</kbd></button>
        </p>
        <p className="ru__fine">{state === "failed" ? "The 3D owl did not load here, so this is the picture." : "Drag the owl to turn it."}</p>
      </div>
    </dialog>
  );
}
