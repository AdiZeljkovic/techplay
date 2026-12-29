"use client";
import { shot } from "@/lib/shot";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useSession } from "@/components/Session";
import { ApiError, refresh, say, send, useApi, why } from "@/lib/client";
import { ago, day, resetSince } from "./hero";
import type { Gw2Connection } from "./types";

/* Whose account the pages read. A key is given once to our own server, which keeps it encrypted; this file sends it there and
   forgets it. Everything after that is read from what the server has already collected, never from ArenaNet. */
type Raw<T> = { success: boolean; data?: T | null; message?: string };
/* reading: connected, and the first read has not landed. failed: connected, and the first read did not work. */
export type State = "loading" | "guest" | "none" | "reading" | "failed" | "error" | "ready";
type Ctx = {
  state: State; conn: Gw2Connection | null; why: string | null; open: boolean; setOpen: (b: boolean) => void;
  /* a read is queued or running right now */
  busy: boolean;
  connect: (key: string) => Promise<void>; sync: (full: boolean) => Promise<void>; disconnect: () => Promise<void>; again: () => void;
  /* the character every page is about: the player's choice, or null while the server's own ranking picks */
  chosen: string | null; choosing: boolean; choose: (name: string | null) => Promise<void>;
};
const C = createContext<Ctx | null>(null);
export const useAccount = () => { const c = useContext(C); if (!c) throw new Error("useAccount outside AccountHost"); return c; };

const NEED: [string, string, boolean?][] = [
  ["account", "who you are, your world, your fractal level", true], ["progression", "masteries, achievements, raids, the Wizard's Vault", true],
  ["characters", "your characters, their gear and Agony Resistance"], ["builds", "the gear each character is wearing"], ["inventories", "what you own, for the materials you still need"],
  ["unlocks", "mounts, recipes, collections and the Legendary Armory"], ["wallet", "your currencies"], ["tradingpost", "what is waiting for you, and your orders"],
];

export function AccountHost({ children }: { children: ReactNode }) {
  const { user, ready } = useSession();
  const [every, setEvery] = useState(0), [open, setOpen] = useState(false), [choosing, setChoosing] = useState(false);
  const { data, error, reload, put } = useApi<Raw<Gw2Connection>>(ready && user === "member" ? "/gw2/connection" : null, { every });
  const conn = data?.data ?? null, busy = !!conn && ["pending", "syncing"].includes(conn.sync_status ?? "");
  const state: State = !ready ? "loading" : user === "guest" ? "guest" : data === undefined ? (error ? "error" : "loading") : !conn ? "none" : conn.last_synced_at ? "ready" : conn.sync_status === "error" ? "failed" : "reading";

  /* The read is a queued job, so while one is on its way the page looks again every ten seconds, and draws the figures again when it has landed */
  useEffect(() => setEvery(busy ? 10000 : 0), [busy]);
  const was = useRef(false);
  useEffect(() => { if (was.current && !busy) void refresh("/gw2/"); was.current = busy; }, [busy]);

  const connect = useCallback(async (key: string) => {
    const r = await send<Raw<Gw2Connection>>("/gw2/connect", { method: "POST", body: { api_key: key.trim() } });
    put(r); setOpen(false); say(r.message ?? "Connected."); void refresh("/gw2/");
  }, [put]);
  const sync = useCallback(async (full: boolean) => {
    try {
      const r = await send<Raw<Gw2Connection>>(`/gw2/sync${full ? "?full=1" : ""}`, { method: "POST" });
      put(r); say(r.message ?? "Reading your account.");
    } catch (e) { say(why(e), "bad"); }
  }, [put]);
  const disconnect = useCallback(async () => {
    try {
      const r = await send<Raw<null>>("/gw2/connection", { method: "DELETE" });
      put({ success: true }); setOpen(false); say(r?.message ?? "Disconnected."); void refresh("/gw2/");
    } catch (e) { say(why(e), "bad"); }
  }, [put]);
  const choose = useCallback(async (name: string | null) => {
    setChoosing(true);
    try {
      await send("/gw2/character", { method: "PUT", body: { character: name } });
      await refresh("/gw2/");
    } catch (e) { say(why(e), "bad"); } finally { setChoosing(false); }
  }, []);

  const value = useMemo(() => ({ state, conn, why: error?.message ?? null, open, setOpen, busy, connect, sync, disconnect, again: () => void reload(), chosen: conn?.featured_character ?? null, choosing, choose }), [state, conn, error, open, busy, connect, sync, disconnect, reload, choosing, choose]);
  return <C.Provider value={value}>{children}<Dialog /></C.Provider>;
}

/* One private read. data: undefined until it arrives, null when the server has nothing to say about this account yet. keep: the
   last answer stays on screen while a new question is asked, for the filters that ask often. */
export function useGw2<T>(path: string | null, { keep = false }: { keep?: boolean } = {}) {
  const { state } = useAccount(), last = useRef<T | null | undefined>(undefined);
  const q = useApi<Raw<T>>(state === "ready" ? path : null), now = q.data === undefined ? undefined : q.data.data ?? null;
  if (state !== "ready") last.current = undefined; else if (now !== undefined) last.current = now;
  return { data: now === undefined && keep ? last.current : now, asking: !!path && state === "ready" && now === undefined && !q.error, error: q.error, message: q.data?.message ?? null, reload: q.reload, put: q.put };
}
export type Q = { data: unknown; error: ApiError | null; message: string | null; reload: () => Promise<void> };

/* What a visitor would get for signing in: every part of the advisor in a line */
const PARTS = [["What next", "/gw2/next", "next", "Three things worth doing now, with the reason and how sure we are."], ["Overview", "/gw2/hero", "dashboard", "Your character's gear and the figures that matter, on one screen."], ["Ascended", "/gw2/ascended", "ascended", "Which pieces are left, and what they cost after what you own."], ["Achievements", "/gw2/achievements", "achievements", "Your real point total, and the ones a step from done."], ["Masteries", "/gw2/masteries", "masteries", "What your points buy today, and where the next ones are."], ["Fractals", "/gw2/fractals", "fractals", "Agony Resistance on each character, and today's fractals."], ["Raids and bosses", "/gw2/content", "raids", "What you cleared before the reset, and what is still open."], ["Legendary", "/gw2/legendary", "legendary", "Every legendary, and a plan for each one with a known recipe."]] as const;
const Offer = () => <section aria-labelledby="tyr-of" className="offer"><h2 id="tyr-of">What it reads for you</h2><ul className="gds gds--p">{PARTS.map(([t, h, art, line]) => <li key={h}><a href={h}><img src={shot(`/gw2/${art}.webp`, 640)} alt="" loading="lazy" /><b>{t}</b><small>{line}</small></a></li>)}</ul></section>;

/* What stands in for the figures while there are none to show. what: the page's own sentence about what it would show. needs: the
   permission without which it can never show it, so a key that lacks it is not told to wait for a read. */
export function Gate({ q, what, needs }: { q?: Q; what: string; needs?: string }) {
  const { state, conn, why: broke, again, sync, setOpen } = useAccount(), [sent, setSent] = useState(false);
  const retry = async () => { setSent(true); await sync(true); setSent(false); };
  if (state === "loading") return <p className="tyr__none" role="status">Opening your account</p>;
  if (state === "guest") return <><section className="tyr__gate"><h2 className="tyr__h">Sign in to see your own</h2><p>{what} It takes a free TechPlay account and a read-only key from ArenaNet.</p><p className="tyr__in">{q ? <a className="pill" href="/register">Join TechPlay<span className="disc" aria-hidden="true" /></a> : <a className="cmd" href="/register">Join TechPlay</a>}<a className="btn" href="/login">Sign in</a></p></section>{q && <Offer />}</>;
  if (state === "none") return <section className="tyr__gate"><h2 className="tyr__h">Connect your Guild Wars 2 account</h2><p>{what}</p><KeyForm /></section>;
  if (state === "error") return <section className="tyr__gate" role="alert"><p>{broke ?? "That did not load."}</p><button type="button" className="tyr__sk" onClick={again}>Try again</button></section>;
  if (state === "reading") return <section className="tyr__gate" role="status"><h2 className="tyr__h">Reading {conn?.account_name ?? "your account"}</h2><p>The first read takes about a minute. This page fills in by itself when it is done.</p><button type="button" className="tyr__sk" onClick={again}>Check now</button></section>;
  if (state === "failed") return <section className="tyr__gate"><h2 className="tyr__h">We could not read {conn?.account_name ?? "your account"}</h2><p role="alert">{conn?.sync_error ?? "ArenaNet did not answer."}</p><button type="button" className="tyr__sk" onClick={() => void retry()} disabled={sent}>Try the read again</button><h3 className="tyr__h3">Or use another key</h3><KeyForm /></section>;
  if (q?.error) return <section className="tyr__gate" role="alert"><p>{q.error.message}</p><button type="button" className="tyr__sk" onClick={() => void q.reload()}>Try again</button></section>;
  if (q && q.data === null && needs && !conn?.permissions.includes(needs)) return <p className="tyr__none">Your key has no {needs} permission, so we cannot read this. <button type="button" className="tyr__txt" onClick={() => setOpen(true)}>Use another key</button></p>;
  if (q && q.data === null) return <p className="tyr__none">{q.message ?? "We have not finished reading your account yet."}</p>;
  return <p className="tyr__none" role="status">Reading your account</p>;
}

/* A line above figures that are being read again, or that are older than they look. today: the page counts what resets. */
export function Notice({ today }: { today?: boolean }) {
  const { state, conn, busy, sync } = useAccount();
  if (state !== "ready" || !conn) return null;
  if (busy) return <p className="tyr__note" role="status">We are reading your account again. What you see is from {ago(conn.last_synced_at!)}.</p>;
  if (conn.sync_status === "error") return <p className="tyr__note">The last read did not work{conn.sync_error ? `: ${conn.sync_error.replace(/\.$/, "")}` : ""}. What you see is from {day(conn.last_synced_at)}. <button type="button" onClick={() => void sync(false)}>Read it again</button></p>;
  const past = today ? resetSince(conn.last_synced_at!) : null;
  if (past?.daily || past?.weekly) return <p className="tyr__note">The {past.weekly ? "weekly" : "daily"} reset has passed since we last read your account, so the counts below are from before it. <button type="button" onClick={() => void sync(false)}>Read it again</button></p>;
  return null;
}

/* The one place a key is typed. It lives in this field, goes to our server in the body of one request, and is cleared either way. */
export function KeyForm({ onCancel }: { onCancel?: () => void }) {
  const { connect } = useAccount();
  const [key, setKey] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (busy || !key.trim()) return;
    setBusy(true); setError(null);
    try { await connect(key); } catch (x) { setError(x instanceof ApiError ? x.of("api_key") ?? x.message : why(x)); } finally { setKey(""); setBusy(false); }
  };
  return (
    <form className="tyr__key" onSubmit={submit}>
      <ol>
        <li>Open <a href="https://account.arena.net/applications" target="_blank" rel="noopener noreferrer">your ArenaNet applications page</a> and press New Key.</li>
        <li>Tick what you want to share, then paste the whole key here.<ul>{NEED.map(([p, gives, must]) => <li key={p}><b>{p}</b>{must ? " (needed)" : ""}: {gives}</li>)}</ul></li>
      </ol>
      <label><span>API key</span><input type="password" name="gw2-key" autoComplete="off" spellCheck={false} maxLength={200} value={key} onChange={(e) => setKey(e.target.value)} disabled={busy} aria-invalid={!!error} /></label>
      {error && <p className="tyr__err" role="alert">{error}</p>}
      <p className="tyr__fine">A key can only read. It cannot spend, trade, move or delete anything, and it is not your password. We store it encrypted and never show it again. Disconnecting deletes the key and everything read with it.</p>
      <div className="tyr__dlgdo"><button type="submit" className="tyr__go" disabled={busy || !key.trim()}>{busy ? "Checking the key" : "Connect account"}</button>{onCancel && <button type="button" className="tyr__txt" onClick={onCancel}>Not now</button>}</div>
    </form>
  );
}

/* The connection itself: when it was read, what the key does not share, reading again and taking it away */
export function Connection() {
  const { conn, busy, sync, disconnect } = useAccount();
  const [doing, setDoing] = useState<"quick" | "full" | "off" | null>(null), [ask, setAsk] = useState<"off" | "key" | null>(null);
  if (!conn) return null;
  const run = async (k: "quick" | "full" | "off") => { setDoing(k); await (k === "off" ? disconnect() : sync(k === "full")); setDoing(null); };
  const missing = Object.entries(conn.missing_features ?? {}), when = (t: string | null) => t ? new Date(t).toLocaleString("en-GB", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "never";
  return (
    <>
      <ul className="ls ls--n">
        <li><div><b>Last read</b></div><em>{busy ? "On its way" : when(conn.last_synced_at)}</em></li>
        <li><div><b>Last full read</b></div><em>{when(conn.last_full_sync_at)}</em></li>
        <li><div><b>{conn.key_name ? `Key: ${conn.key_name}` : "Key"}</b><small>{conn.token_kind === "subtoken" ? `We hold a limited token${conn.token_expires_at ? `, until ${day(conn.token_expires_at)}` : ""}` : "We hold the key itself. Connect it again and we keep a limited token that expires in a year instead."}</small></div></li>
      </ul>
      {conn.sync_status === "error" && conn.sync_error && <p className="tyr__err" role="status">{conn.sync_error}</p>}
      {missing.length > 0 && <><h3>Your key does not share</h3><ul className="ls ls--n">{missing.map(([p, gives]) => <li key={p}><div><b>{p}</b><small>{gives}</small></div></li>)}</ul><p className="tyr__fine">A new key with these ticked brings them in.</p></>}
      {ask === "key" ? <KeyForm onCancel={() => setAsk(null)} /> : ask === "off" ? (
        <><p className="tyr__fine">The key is deleted, and so is everything read with it, the history since you connected included. The game does not keep that and cannot give it back.</p>
          <p className="tyr__lk"><button type="button" className="tyr__txt" disabled={doing !== null} onClick={() => void run("off")}>Yes, disconnect</button><button type="button" className="tyr__txt" onClick={() => setAsk(null)}>Keep it</button></p></>
      ) : (
        <p className="tyr__lk">
          <button type="button" className="tyr__txt" title="What changes within a day: the vault, raids, bosses and dungeons" disabled={doing !== null || busy} onClick={() => void run("quick")}>Refresh</button>
          <button type="button" className="tyr__txt" title="Characters, gear, story and inventory too. Once an hour." disabled={doing !== null || busy} onClick={() => void run("full")}>Full read</button>
          <button type="button" className="tyr__txt" onClick={() => setAsk("key")}>Use another key</button>
          <button type="button" className="tyr__txt" onClick={() => setAsk("off")}>Disconnect</button>
        </p>
      )}
    </>
  );
}

function Dialog() {
  const { state, conn, open, setOpen } = useAccount(), box = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = box.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  const mine = state === "ready" || state === "reading" || state === "failed";
  return (
    <dialog ref={box} className="tyr__dlg" aria-labelledby="tyr-key" onClose={() => setOpen(false)}>
      {open && (mine ? <section className="tyr__sec"><h2 id="tyr-key">{conn?.account_name ?? "Your account"}</h2><Connection /><div className="tyr__dlgdo"><button type="button" className="tyr__sk" onClick={() => setOpen(false)}>Close</button></div></section>
        : state === "none" ? <><h2 id="tyr-key">Connect your account</h2><KeyForm onCancel={() => setOpen(false)} /></>
        : <><h2 id="tyr-key">Your own account</h2><Gate what="Connect your Guild Wars 2 account and these pages are about it." /><div className="tyr__dlgdo"><button type="button" className="tyr__txt" onClick={() => setOpen(false)}>Not now</button></div></>)}
    </dialog>
  );
}

/* Which character the pages are about. auto: offer the way back to the server's own pick. */
export function CharacterPick<T extends { name: string }>({ list, current, label, auto, line }: { list: T[]; current: string | null; label: string; auto?: boolean; line: (c: T) => string }) {
  const { chosen, choose, choosing } = useAccount(), [to, setTo] = useState<string | null>(null);
  useEffect(() => { if (!choosing) setTo(null); }, [choosing]);
  return <label><span>{label}</span><select disabled={choosing} value={to ?? (auto ? chosen ?? "" : current ?? "")} onChange={(e) => { setTo(e.target.value); void choose(e.target.value || null); }}>{auto && <option value="">Our pick, by level and gear</option>}{list.map((c) => <option key={c.name} value={c.name}>{line(c)}</option>)}</select></label>;
}