"use client";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./ui";
import { Say } from "./Say";
import { forget, refresh, say, send, store, why } from "@/lib/client";
import { meFrom, type Me } from "@/lib/me";
import { cameBack } from "@/lib/newcomer";

type User = "guest" | "member";
/* GET /auth/me: the account itself, private fields included */
export type Account = { id: number; username: string; name?: string; display_name?: string | null; email?: string; avatar_url?: string | null; created_at?: string; [k: string]: any };
export type Status = "playing" | "completed" | "backlog" | "wishlist" | "played" | "paused" | "dropped" | (string & {});
type S = {
  user: User;
  /* false until this browser's session has been read. A page that needs a member waits for it and only then shows the sign-in door */
  ready: boolean;
  account: Account | null;
  /* the member as their profile reports them: level, rank, counts. null for a guest and until it has loaded */
  me: Me | null;
  signIn: (token: string, account?: Account | null) => void;
  signOut: () => Promise<void>;
  /* ask again who this is, after something changed them (a new name, XP, a game more) */
  renew: () => Promise<void>;
  /* the member's library, slug to status */
  lib: Record<string, Status>;
  /* put a game on the shelf, change it, or take it off with null. Answers whether it worked */
  shelve: (slug: string, to: (Record<string, unknown> & { status?: Status }) | null, name?: string) => Promise<boolean>;
  /* releases the member asked to be told about */
  list: Set<string>; toggle: (slug: string, name?: string) => Promise<void>;
  searchOpen: boolean; setSearchOpen: (o: boolean) => void;
};
const Ctx = createContext<S>(null as unknown as S);
export const useSession = () => useContext(Ctx);

const parse = <T,>(k: string): T | null => { try { return JSON.parse(store.get(k) ?? "null") as T; } catch { return null; } };

/* Where a guest should come back to after signing in */
export const loginHref = (to: "login" | "register" = "login") => {
  const at = location.pathname + location.search;
  return `/${to}${/^\/(?:login|register|forgot-password|reset-password|verify-email)\b/.test(at) || at === "/" ? "" : `?redirect=${encodeURIComponent(at)}`}`;
};

/* The session is the live site's: a token and a user under the same two keys in this browser.
   Whether a member is shown is decided before first paint by the inline script in the layout; this provider syncs React with it,
   so the server HTML is the same for everyone. What was known last time is drawn at once and confirmed in the background. */
export function Session({ children }: { children: ReactNode }) {
  const [user, setU] = useState<User>("guest"), [ready, setReady] = useState(false);
  const [account, setAccount] = useState<Account | null>(null), [me, setMe] = useState<Me | null>(null);
  const [lib, setLib] = useState<Record<string, Status>>({}), [list, setList] = useState<Set<string>>(new Set());
  const [searchOpen, setSearchOpen] = useState(false);

  const show = useCallback((u: User) => { document.documentElement.dataset.user = u; setU(u); }, []);
  const clear = useCallback(() => {
    ["token", "user", "tp_me"].forEach(store.del);
    show("guest"); setAccount(null); setMe(null); setLib({}); setList(new Set()); forget();
  }, [show]);

  const renew = useCallback(async () => {
    if (!store.get("token")) return;
    try {
      const r = await send("/auth/me", { quiet: true }), a = (r?.data ?? r) as Account;
      if (!a?.username) return;
      setAccount(a); store.set("user", JSON.stringify(a)); cameBack(a);
      const m = meFrom(await send(`/users/${encodeURIComponent(a.username)}`, { quiet: true }));
      if (m) { setMe(m); store.set("tp_me", JSON.stringify(m)); }
    } catch { /* a 401 has already ended the session; anything else keeps what we have */ }
  }, []);
  const shelf = useCallback(async () => {
    const [a, b] = await Promise.allSettled([send("/collection/index", { quiet: true }), send("/collection/reminders", { quiet: true })]);
    /* an empty map comes back from PHP as [] */
    if (a.status === "fulfilled") setLib(Array.isArray(a.value?.data) ? {} : a.value?.data ?? {});
    if (b.status === "fulfilled") setList(new Set((b.value?.data ?? []) as string[]));
  }, []);

  const signIn = useCallback((token: string, a?: Account | null) => {
    store.set("token", token); store.del("tp_me");
    if (a) { store.set("user", JSON.stringify(a)); setAccount(a); } else store.del("user");
    forget(); show("member"); void renew(); void shelf();
  }, [renew, shelf, show]);
  const signOut = useCallback(async () => { try { await send("/auth/logout", { method: "POST", quiet: true }); } catch { /* the server may already have dropped it */ } clear(); }, [clear]);

  useEffect(() => {
    if (store.get("token")) {
      show("member"); setAccount(parse<Account>("user")); setMe(parse<Me>("tp_me"));
      void renew(); void shelf();
    } else show("guest");
    setReady(true);
    const over = () => clear();
    /* another tab signed out, or in */
    const other = (e: StorageEvent) => { if (e.key !== "token") return; if (!e.newValue) clear(); else { show("member"); setAccount(parse<Account>("user")); void renew(); void shelf(); } };
    /* what a write earned changes the level and the rank the header shows */
    const paid = () => void renew();
    addEventListener("techplay:session-expired", over); addEventListener("storage", other); addEventListener("tp:rewards", paid);
    return () => { removeEventListener("techplay:session-expired", over); removeEventListener("storage", other); removeEventListener("tp:rewards", paid); };
  }, [clear, renew, shelf, show]);

  /* Signing in brings you back to the page you were on, whichever sign-in link it was */
  useEffect(() => {
    const f = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest?.("a[href]") as HTMLAnchorElement | null, h = a?.getAttribute("href") ?? "";
      const m = /^\/(login|register)(?:\?from=[^&]*)?$/.exec(h);
      if (a && m) a.setAttribute("href", loginHref(m[1] as "login" | "register"));
    };
    document.addEventListener("click", f, true);
    return () => document.removeEventListener("click", f, true);
  }, []);

  const shelve: S["shelve"] = useCallback(async (slug, to, name) => {
    const was = lib[slug], n = name ?? "The game";
    /* shown at once, and put back if the server says no */
    setLib((l) => { const x = { ...l }; if (to === null) delete x[slug]; else if (to.status) x[slug] = to.status; return x; });
    try {
      await send(`/collection/games/${encodeURIComponent(slug)}`, to === null ? { method: "DELETE" } : { method: "PUT", body: to });
      if (to === null) say(`${n} is off your shelf.`); else if (!was) say(`${n} is on your shelf.`);
      void refresh("/users/"); void refresh("/collection/"); if (!was || to === null) void renew();
      return true;
    } catch (e) {
      setLib((l) => { const x = { ...l }; if (was) x[slug] = was; else delete x[slug]; return x; });
      say(why(e), "bad"); return false;
    }
  }, [lib, renew]);

  const toggle: S["toggle"] = useCallback(async (slug, name) => {
    const flip = (on: boolean) => setList((l) => { const n = new Set(l); if (on) n.add(slug); else n.delete(slug); return n; });
    const on = !list.has(slug);
    flip(on);
    try {
      const r = await send(`/calendar/${encodeURIComponent(slug)}/reminder`, { method: "POST" });
      flip(!!r?.data?.reminder);
      /* a reminder wishlists the game on the way in (CalendarController) */
      if (r?.data?.reminder) setLib((l) => (l[slug] ? l : { ...l, [slug]: "wishlist" }));
      say(r?.message ?? (name ? `${name}: saved.` : "Saved."));
    } catch (e) { flip(!on); say(why(e), "bad"); }
  }, [list]);

  const v = useMemo(() => ({ user, ready, account, me, signIn, signOut, renew, lib, shelve, list, toggle, searchOpen, setSearchOpen }), [user, ready, account, me, signIn, signOut, renew, lib, shelve, list, toggle, searchOpen]);
  return <Ctx.Provider value={v}>{children}<Say /></Ctx.Provider>;
}

export function Gate({ name, from, onClose, title, text }: { name: string; from: HTMLElement; onClose: (refocus: boolean) => void; title?: string; text?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: -9999, top: 0 });

  useLayoutEffect(() => {
    const r = from.getBoundingClientRect(), h = box.current!.offsetHeight, w = 300;
    setPos({ left: Math.max(12, Math.min(innerWidth - w - 12, r.right - w)), top: r.bottom + h + 16 > innerHeight ? r.top - h - 8 : r.bottom + 8 });
    box.current!.querySelector("a")?.focus({ preventScroll: true });
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node) && !from.contains(e.target as Node)) onClose(false); };
    const scroll = () => onClose(true);
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(true); };
    document.addEventListener("click", away); addEventListener("scroll", scroll, { passive: true }); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("click", away); removeEventListener("scroll", scroll); document.removeEventListener("keydown", esc); };
  }, [from, onClose]);

  const trap = (e: React.KeyboardEvent) => {
    if (e.key !== "Tab") return;
    const f = [...box.current!.querySelectorAll<HTMLElement>("a, button")], first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  return createPortal(
    <div className="pop" ref={box} role="dialog" aria-label={title ?? "Sign in to set a reminder"} style={pos} onKeyDown={trap}>
      <button className="pop__x" type="button" aria-label="Close" onClick={() => onClose(true)}>&times;</button>
      <b>{title ?? `Remind me about ${name}`}</b>
      <p>{text ?? "We'll ring your TechPlay bell on launch day. It takes a free account."}</p>
      <div className="pop__a"><a className="cmd cmd--sm" href="/register">Join TechPlay</a><a className="btn" href="/login">Sign in</a></div>
    </div>, document.body);
}

/* Remind: instant for members, explained in place for guests */
export function Track({ slug, name, kind = "bar" }: { slug: string; name: string; kind?: "bar" | "tile" | "row" }) {
  const { user, list, toggle } = useSession();
  const [gate, setGate] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const on = user === "member" && list.has(slug);
  const close = useCallback((refocus: boolean) => { setGate(false); if (refocus) btn.current?.focus({ preventScroll: true }); }, []);
  const cls = kind === "bar" ? "track" : kind === "tile" ? "rw__bell" : "track track--icon";
  return (
    <>
      <button ref={btn} className={cls} type="button" data-track={name} data-slug={slug} aria-label={`Remind me about ${name}`}
        {...(user === "member" ? { "aria-pressed": on } : { "aria-haspopup": "dialog" as const })}
        onClick={(e) => { e.preventDefault(); if (user === "guest") setGate(true); else void toggle(slug, name); }}>
        <Icon n="bell" />{kind === "bar" && <span data-tl>{on ? "Reminder set" : "Remind me"}</span>}
      </button>
      {gate && btn.current && <Gate name={name} from={btn.current} onClose={close} />}
    </>
  );
}

/* A page only a member can use. Waits for the session to be read, so a signed-in reader never sees the door flash by */
export function Members({ children, title = "Sign in to see this", text = "It takes a free account." }: { children: ReactNode; title?: string; text?: string }) {
  const { user, ready } = useSession();
  if (!ready) return null;
  if (user === "member") return <>{children}</>;
  return <section className="mdoor"><h2>{title}</h2><p>{text}</p><p><a className="cmd" href="/register">Join TechPlay</a><a className="btn" href="/login">Sign in</a></p></section>;
}