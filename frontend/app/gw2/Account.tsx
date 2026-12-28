"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Nearly, Objective, Snapshot, TrackRef } from "./advisor";
import sample from "./sample.json";
import heroSample from "./hero.json";
import { CORE, gearFor, rank, type AchRow, type Char, type Hero, type Item } from "./hero";

/* Who the page is reading. A guest gets the sample account, clearly marked.
   A key is typed into this page, kept for this tab only, and sent nowhere except ArenaNet's own API. */
const SLOT = "techplay.gw2.key", MAIN = "techplay.gw2.main";
const GW2 = "https://api.guildwars2.com/v2";
const REGION: Record<string, string> = { Tyria: "Central Tyria", Maguuma: "Heart of Thorns", Desert: "Path of Fire", Tundra: "Icebrood Saga", Jade: "End of Dragons", Sky: "Secrets of the Obscure", Wild: "Janthir Wilds", Magic: "Visions of Eternity" };
export const MOUNTS: Record<string, string> = { raptor: "Raptor", springer: "Springer", skimmer: "Skimmer", jackal: "Jackal", griffon: "Griffon", roller_beetle: "Roller Beetle", warclaw: "Warclaw", skyscale: "Skyscale", turtle: "Siege Turtle" };
const NEED = ["account", "progression", "unlocks"];
export const EXTRA = [["characters", "your characters, their gear and story"], ["builds", "the gear each character is wearing"], ["inventories", "what you own, for the materials you still need"], ["wallet", "your fractal relics"], ["tradingpost", "what is waiting for you, and your orders"]];
const NOT_NEAR = new Set(["IgnoreNearlyComplete", "Hidden", "Daily", "Weekly", "Monthly", "Repeatable", "Pvp", "RequiresUnlock"]);

type Ctx = { snap: Snapshot; busy: string | null; error: string | null; connect: (key: string) => void; leave: () => void; open: boolean; setOpen: (b: boolean) => void; main: Char | undefined; setMain: (name: string | null) => void; chosen: string | null; quests: (name: string) => Promise<number[] | null>; perms: string[] };
const C = createContext<Ctx | null>(null);
export const useAccount = () => { const c = useContext(C); if (!c) throw new Error("useAccount outside AccountHost"); return c; };

const fromSample = (tracks: TrackRef[]): Snapshot => {
  const paid = sample.paid as Record<string, number>;
  return { who: "Sample account", source: "sample", vault: sample.vault as Objective[], weekly: sample.weekly, regions: sample.regions, tracks: tracks.map((t) => ({ ...t, paid: Math.min(paid[t.id] ?? 0, t.costs.length) })), nearly: sample.nearly as Nearly[], mounts: { have: sample.mounts, all: MOUNTS }, gear: sample.gear, unlocked: sample.unlocked, hero: heroSample as unknown as Hero, ach: null };
};

const url = (path: string, key: string) => `${GW2}/${path}${path.includes("?") ? "&" : "?"}v=latest&access_token=${encodeURIComponent(key)}`;
const pub = async (path: string) => { const r = await fetch(`${GW2}/${path}`); return r.ok ? r.json() : null; };
async function items(ids: number[]) {
  const out = new Map<number, any>(), all = [...new Set(ids)].filter(Boolean);
  for (let i = 0; i < all.length; i += 200) for (const x of (await pub(`items?ids=${all.slice(i, i + 200).join(",")}`)) ?? []) out.set(x.id, x);
  return out;
}

async function read(key: string, tracks: TrackRef[], say: (s: string) => void): Promise<{ snap: Snapshot; perms: string[] }> {
  const q = async (path: string, soft = false) => {
    const r = await fetch(url(path, key));
    if (r.ok) return r.json();
    if (soft) return null;
    throw new Error(r.status === 401 || r.status === 403 || r.status === 400 ? "ArenaNet did not accept that key. Check it and paste it again." : "ArenaNet's API did not answer. Try again in a minute.");
  };
  say("Checking the key");
  const token = await q("tokeninfo");
  const missing = NEED.filter((p) => !token.permissions?.includes(p));
  if (missing.length) throw new Error(`This key is missing: ${missing.join(", ")}. Make a new one with those ticked.`);
  const account = await q("account");
  say("Reading the Wizard's Vault");
  const [daily, weekly] = await Promise.all([q("account/wizardsvault/daily", true), q("account/wizardsvault/weekly", true)]);
  const take = (p: any, period: "daily" | "weekly"): Objective[] => (p?.objectives ?? []).map((o: any) => ({ id: o.id, title: o.title, track: o.track, acclaim: o.acclaim, current: o.progress_current, target: o.progress_complete, claimed: !!o.claimed, period }));
  say("Reading masteries");
  const [points, trained] = await Promise.all([q("account/mastery/points"), q("account/masteries")]);
  const level = new Map<number, number>((trained as { id: number; level: number }[]).map((t) => [t.id, t.level + 1]));
  say("Reading achievements");
  const mine = await q("account/achievements") as { id: number; current?: number; max?: number; done: boolean; bits?: number[] }[];
  const close = mine.filter((a) => !a.done && (a.max ?? 0) > 0 && (a.current ?? 0) / (a.max as number) >= .8), nearly: Nearly[] = [];
  for (let i = 0; i < close.length; i += 200) {
    const part = close.slice(i, i + 200), defs = await q(`achievements?ids=${part.map((a) => a.id).join(",")}`, true) as any[] | null;
    for (const d of defs ?? []) {
      if ((d.flags ?? []).some((f: string) => NOT_NEAR.has(f))) continue;
      const a = part.find((x) => x.id === d.id)!, pay = (d.rewards ?? []).find((r: any) => r.type === "Mastery");
      nearly.push({ id: d.id, name: d.name, current: a.current as number, max: a.max as number, points: (d.tiers ?? []).reduce((n: number, t: any) => n + (t.points ?? 0), 0), region: pay ? REGION[pay.region] ?? null : null, requirement: d.requirement ?? "", steps: d.bits?.length ? d.bits.map((b: any) => b.text ?? "") : null, done: a.bits ?? [], icon: d.icon ?? null });
    }
  }
  nearly.sort((a, b) => (b.current / b.max) - (a.current / a.max) || a.id - b.id);
  say("Reading mounts");
  const mounts = await q("account/mounts/types", true) as string[] | null;
  say("Reading your characters");
  const perms: string[] = token.permissions ?? [], has = (p: string) => perms.includes(p);
  const raw = has("characters") ? await q("characters?ids=all", true) as any[] | null : null;
  const equip = (c: any) => (c.equipment ?? []) as { id: number; slot?: string; infusions?: number[] }[];
  const lib = await items((raw ?? []).flatMap((c) => equip(c).flatMap((e) => [e.id, ...(e.infusions ?? [])])));
  const agony = (id: number) => (lib.get(id)?.details?.infix_upgrade?.attributes ?? []).filter((a: any) => a.attribute === "AgonyResistance").reduce((n: number, a: any) => n + (a.modifier ?? 0), 0);
  const chars: Char[] = (raw ?? []).map((c) => {
    const worn = (slot: string): Item | null => { const e = equip(c).find((x) => x.slot === slot), i = e && lib.get(e.id); return i ? { id: i.id, name: i.name, icon: i.icon ?? null, rarity: i.rarity } : null; };
    const held = ["WeaponA1", "WeaponA2", "WeaponB1", "WeaponB2"].map(worn).filter(Boolean) as Item[];
    return { name: c.name, profession: c.profession ?? null, race: c.race ?? null, level: c.level, gear: Object.fromEntries(CORE.map((s) => [s, worn(s)])), weapons: [held.filter((w) => ["Ascended", "Legendary"].includes(w.rarity)).length, held.length], agony: equip(c).reduce((n, e) => n + (e.infusions ?? []).reduce((m, f) => m + agony(f), 0), 0), crafting: c.crafting ?? [] };
  });
  say("Reading what resets");
  const [raids, bosses, dungeons, crafted, chests, wallet, armory, titles] = await Promise.all([q("account/raids", true), q("account/worldbosses", true), q("account/dungeons", true), q("account/dailycrafting", true), q("account/mapchests", true), has("wallet") ? q("account/wallet", true) : null, q("account/legendaryarmory", true), q("account/titles", true)]);
  say("Reading your stock");
  let stock: Record<string, number> | null = null;
  if (has("inventories")) {
    const add = (rows: any[] | null) => { for (const r of rows ?? []) if (r?.id) stock![r.id] = (stock![r.id] ?? 0) + (r.count ?? 1); };
    stock = {}; const [mats, bank, shared] = await Promise.all([q("account/materials", true), q("account/bank", true), q("account/inventory", true)]);
    add(mats); add(bank); add(shared); for (const c of raw ?? []) for (const b of c.bags ?? []) add(b?.inventory);
  }
  const [skins, minis, outfits, tt, mySkins, myMinis, myOutfits] = await Promise.all([pub("skins"), pub("minis"), pub("outfits"), pub("titles"), q("account/skins", true), q("account/minis", true), q("account/outfits", true)]);
  let tp: Hero["tp"] = null;
  if (has("tradingpost")) {
    const [del, buys, sells] = await Promise.all([q("commerce/delivery", true), q("commerce/transactions/current/buys?page_size=200", true), q("commerce/transactions/current/sells?page_size=200", true)]);
    const names = await items([...(del?.items ?? []).map((i: any) => i.id), ...(buys ?? []).map((i: any) => i.item_id), ...(sells ?? []).map((i: any) => i.item_id)]);
    const row = (id: number, extra: object) => ({ id, name: names.get(id)?.name ?? `Item ${id}`, icon: names.get(id)?.icon ?? null, ...extra });
    tp = { coins: del?.coins ?? 0, waiting: (del?.items ?? []).map((i: any) => row(i.id, { count: i.count })), buys: (buys ?? []).map((i: any) => row(i.item_id, { price: i.price, quantity: i.quantity })), sells: (sells ?? []).map((i: any) => row(i.item_id, { price: i.price, quantity: i.quantity })) };
  }
  const hero: Hero = {
    chars, fractal: account.fractal_level ?? null, dailyAp: account.daily_ap ?? null, monthlyAp: account.monthly_ap ?? null, wvw: account.wvw?.rank ?? account.wvw_rank ?? null, access: account.access ?? null,
    raids, bosses, dungeons, crafted, chests, wallet: wallet ? Object.fromEntries(wallet.map((w: any) => [w.id, w.value])) : null, stock,
    armory: armory ? Object.fromEntries(armory.map((a: any) => [a.id, a.count])) : null, seen: null,
    collections: mySkins && skins ? { skins: [mySkins.length, skins.length], minis: [(myMinis ?? []).length, (minis ?? []).length], outfits: [(myOutfits ?? []).length, (outfits ?? []).length], titles: [(titles ?? []).length, (tt ?? []).length] } : null,
    cheapest: null, tp, history: null, weeks: null, titles,
  };
  const snap: Snapshot = {
    who: account.name, source: "key", vault: daily || weekly ? [...take(daily, "daily"), ...take(weekly, "weekly")] : null,
    weekly: weekly ? { current: weekly.meta_progress_current, target: weekly.meta_progress_complete } : null,
    regions: (points.totals ?? []).map((t: any) => ({ region: REGION[t.region] ?? t.region, earned: t.earned, spent: t.spent })),
    tracks: tracks.map((t) => ({ ...t, paid: Math.min(level.get(t.id) ?? 0, t.costs.length) })), nearly,
    mounts: mounts ? { have: mounts, all: MOUNTS } : null, gear: null, unlocked: points.unlocked ?? [], hero, ach: mine as AchRow[],
  };
  return { snap, perms };
}

export function AccountHost({ tracks, children }: { tracks: TrackRef[]; children: ReactNode }) {
  const base = useMemo(() => fromSample(tracks), [tracks]);
  const [raw, setSnap] = useState(base), [busy, setBusy] = useState<string | null>(null), [error, setError] = useState<string | null>(null), [open, setOpen] = useState(false), [chosen, setChosen] = useState<string | null>(null), [perms, setPerms] = useState<string[]>([]);
  const run = useRef(0), keyNow = useRef<string | null>(null);
  useEffect(() => { try { setChosen(localStorage.getItem(MAIN)); } catch { /* private mode */ } }, []);
  const main = useMemo(() => { const l = raw.hero?.chars ?? []; return l.find((c) => c.name === chosen) ?? rank(l)[0]; }, [raw, chosen]);
  /* The advice is always about the character the page is showing */
  const snap = useMemo(() => main || raw.source === "sample" ? { ...raw, gear: gearFor(main, raw.hero?.fractal ?? null) } : raw, [raw, main]);
  const setMain = useCallback((name: string | null) => { setChosen(name); try { if (name) localStorage.setItem(MAIN, name); else localStorage.removeItem(MAIN); } catch { /* private mode */ } }, []);
  const quests = useCallback(async (name: string) => {
    if (raw.source === "sample") return name === rank(raw.hero?.chars ?? [])[0]?.name ? raw.hero?.seen ?? null : null;
    if (!keyNow.current) return null;
    const r = await fetch(url(`characters/${encodeURIComponent(name)}/quests`, keyNow.current));
    return r.ok ? r.json() : null;
  }, [raw]);

  const connect = useCallback(async (key: string) => {
    const k = key.trim(), id = ++run.current; if (!k) return;
    setError(null); setBusy("Checking the key");
    try {
      const s = await read(k, tracks, (t) => { if (id === run.current) setBusy(t); });
      if (id !== run.current) return;
      try { sessionStorage.setItem(SLOT, k); } catch { /* private mode */ }
      keyNow.current = k; setSnap(s.snap); setPerms(s.perms); setOpen(false);
    } catch (e) { if (id === run.current) { setError(e instanceof Error && e.message !== "Failed to fetch" ? e.message : "ArenaNet's API did not answer. Try again in a minute."); try { sessionStorage.removeItem(SLOT); } catch { /* private mode */ } } }
    finally { if (id === run.current) setBusy(null); }
  }, [tracks]);

  const leave = useCallback(() => { run.current++; keyNow.current = null; setPerms([]); try { sessionStorage.removeItem(SLOT); } catch { /* private mode */ } setSnap(base); setError(null); setBusy(null); }, [base]);
  useEffect(() => { let k: string | null = null; try { k = sessionStorage.getItem(SLOT); } catch { /* private mode */ } if (k) connect(k); }, [connect]);

  const value = useMemo(() => ({ snap, busy, error, connect, leave, open, setOpen, main, setMain, chosen, quests, perms }), [snap, busy, error, connect, leave, open, main, setMain, chosen, quests, perms]);
  return <C.Provider value={value}>{children}<Connect /></C.Provider>;
}

function Connect() {
  const { snap, busy, error, connect, leave, open, setOpen } = useAccount();
  const box = useRef<HTMLDialogElement>(null), [key, setKey] = useState("");
  useEffect(() => { const d = box.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={box} className="tyr__dlg" aria-labelledby="tyr-key" onClose={() => setOpen(false)}>
      <h2 id="tyr-key">{snap.source === "key" ? snap.who : "Read your own account"}</h2>
      {snap.source === "key" ? (
        <>
          <p>This tab is reading your account. Closing the tab forgets the key.</p>
          <div className="tyr__dlgdo"><button type="button" className="tyr__go" onClick={() => { leave(); setOpen(false); }}>Go back to the sample</button><button type="button" className="tyr__txt" onClick={() => setOpen(false)}>Stay</button></div>
        </>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); connect(key); setKey(""); }}>
          <ol>
            <li>Open <a href="https://account.arena.net/applications" target="_blank" rel="noopener noreferrer">your ArenaNet applications page</a> and press New Key.</li>
            <li>Tick <b>account</b>, <b>progression</b> and <b>unlocks</b>. Add <b>characters</b>, <b>builds</b>, <b>inventories</b>, <b>wallet</b> and <b>tradingpost</b> for the Hero pages. A key can only read, it can never change anything.</li>
            <li>Paste it here.</li>
          </ol>
          <label htmlFor="tyr-k">API key</label>
          <input id="tyr-k" type="password" autoComplete="off" spellCheck={false} value={key} onChange={(e) => setKey(e.target.value)} />
          <p className="tyr__fine">The key stays in this tab and goes only to ArenaNet. TechPlay never sees it in this preview.</p>
          {error && <p className="tyr__err" role="alert">{error}</p>}
          {busy && <p className="tyr__fine" role="status">{busy}</p>}
          <div className="tyr__dlgdo"><button type="submit" className="tyr__go" disabled={!!busy}>Read my account</button><button type="button" className="tyr__txt" onClick={() => setOpen(false)}>Not now</button></div>
        </form>
      )}
    </dialog>
  );
}
