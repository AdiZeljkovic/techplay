"use client";
import { send, store } from "./client";

/* Who is new, and where they go first. What is done is read from the account (the shelf, the connections, the picture, the
   ratings); this browser only remembers that the welcome was begun and that the list was put away. */
const DAYS = 14, BEGUN = "tp_welcome", AWAY = "tp_steps_off";
type Who = { id: number; created_at?: string } | null | undefined;

export const isNew = (a: Who) => { const t = a?.created_at ? Date.parse(a.created_at) : NaN; return Date.now() - t < DAYS * 864e5; };
const mine = (key: string, a: Who) => !!a && store.get(key) === String(a.id);
export const begun = (a: Who) => mine(BEGUN, a);
export const begin = (a: Who) => { if (a) store.set(BEGUN, String(a.id)); };
export const away = (a: Who) => mine(AWAY, a);
export const putAway = (a: Who) => { if (a) store.set(AWAY, String(a.id)); };

/* Where a sign-in lands. Only somebody new, with an empty shelf, who was not on their way anywhere, is shown the welcome, and once.
   Anything that does not answer sends them where they were going. */
export async function landing(back: string): Promise<string> {
  if (back !== "/") return back;
  try {
    const stop = AbortSignal.timeout(4000), r = await send("/auth/me", { quiet: true, signal: stop }), a = (r?.data ?? r) as Who;
    if (!isNew(a) || begun(a) || away(a)) return back;
    const shelf = (await send("/collection/index", { quiet: true, signal: stop }))?.data ?? {};
    return Object.keys(shelf).length ? back : "/welcome";
  } catch { return back; }
}

/* The daily counts behind `analytics:funnel`: a number per day on the server, nothing about who. The same name goes to Analytics as
   an event, as the old site sent it (category activation_funnel), so the reports built on those names keep their history. */
export type Mark = "wizard_shown" | "wizard_steam_click" | "wizard_pick_done" | "wizard_skipped" | "checklist_steam_click" | "d1_return";
export const mark = (event: Mark) => {
  void send("/track/event", { method: "POST", body: { event }, quiet: true }).catch(() => {});
  try {
    const gtag = (window as { gtag?: (...a: unknown[]) => void }).gtag;
    if (typeof gtag === "function") gtag("event", event, { event_category: "activation_funnel" });
  } catch { /* Analytics is blocked or not here: the count on the server is the one that matters */ }
};

/* Back the day after: an account between one and two days old that opens the site again, counted once in this browser. Older than
   that it can never count, so the question is not asked again. */
const BACK = "tp_d1_tracked", DAY = 864e5;
export function cameBack(a: Who) {
  if (!a?.created_at || store.get(BACK) === "1") return;
  const age = Date.now() - Date.parse(a.created_at);
  if (!(age >= DAY)) return;
  store.set(BACK, "1");
  if (age < 2 * DAY) mark("d1_return");
}

/* Steam always returns to the settings, which pass a member on to where they started */
export const STEAM_BACK = "tp_steam_back";
export async function startSteam(back?: "/welcome") {
  const r = await send("/connected-accounts/steam/connect");
  try { if (back) sessionStorage.setItem(STEAM_BACK, back); else sessionStorage.removeItem(STEAM_BACK); } catch { /* storage blocked: they end in the settings */ }
  location.assign(r.data.url);
}
