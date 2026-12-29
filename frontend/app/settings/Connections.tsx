"use client";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Glyph } from "@/components/Glyph";
import { useSession, type Account } from "@/components/Session";
import { API, refresh, say, send, useApi, why } from "@/lib/client";
import { HELP } from "@/lib/api";
import { startSteam } from "@/lib/newcomer";
import { Card } from "./Settings";

/* GET /connected-accounts, one row */
export type Link = { id: number; provider: string; display_name: string | null; sync_status: "idle" | "pending" | "syncing" | "done" | "error" | "expired" | "private"; sync_error?: string | null; sync_stale?: boolean; last_synced_at: string | null; visibility: "public" | "private"; verified?: boolean; reconnect_after?: string | null };
type Id = "steam" | "xbox" | "playstation" | "epic" | "gog";
const out = (href: string, text: string) => <a href={href} target="_blank" rel="noopener noreferrer">{text}</a>;

/* The stores. Steam has a sign-in of its own and Xbox its own two steps; the others are told who you are by something you paste, and the steps say what the
   page they send you to will look like, because two of them look broken. body: the field the API reads. */
const STORES: { id: Id; name: string; gives: string; form?: { steps: ReactNode[]; note?: ReactNode; label: string; body: string; min: number; short: string; take?: (s: string) => string } }[] = [
  { id: "steam", name: "Steam", gives: "Your library, hours and achievements." },
  { id: "xbox", name: "Xbox", gives: "Games you played and achievements. Xbox does not share hours." },
  { id: "playstation", name: "PlayStation", gives: "Games you have trophies in, and how far you got. It has to be renewed about every two months.",
    form: { steps: [<>Sign in at {out("https://www.playstation.com", "playstation.com")} in this browser.</>, <>{out("https://ca.account.sony.com/api/v1/ssocookie", "Open this Sony page")} and copy the long value next to <b>npsso</b>.</>, <>Paste it here straight away. It expires within minutes.</>],
      note: <>Sony has no sign-in for other sites, so this is the only way in. The token is encrypted and used only to read your trophies. {out(`${HELP}/connected-accounts/connect-your-playstation-account`, "More on this")}</>, label: "npsso token", body: "npsso", min: 32, short: "That does not look like an npsso token.", take: (s) => /"npsso"\s*:\s*"([^"]+)"/.exec(s)?.[1] ?? s } },
  { id: "epic", name: "Epic Games", gives: "The games you own. Epic does not share hours or achievements.",
    form: { steps: [<>Sign in to Epic in this browser, in another tab.</>, <>{out("https://www.epicgames.com/id/api/redirect?clientId=34a02cf8f4414e29b15921876da36f9a&responseType=code", "Open this Epic page")}. It answers with one line of plain text. That is how it should look.</>, <>Copy that line and paste it here.</>],
      note: "The code works once and expires in minutes.", label: "What the page showed", body: "code", min: 10, short: "That does not look like an Epic code.", take: (s) => /"authorizationCode"\s*:\s*"([^"]+)"/.exec(s)?.[1] ?? s.replace(/^"|"$/g, "") } },
  { id: "gog", name: "GOG", gives: "The games you own. GOG does not share hours or achievements.",
    form: { steps: [<>{out("https://auth.gog.com/auth?client_id=46899977096215655&redirect_uri=https%3A%2F%2Fembed.gog.com%2Fon_login_success%3Forigin%3Dclient&response_type=code&layout=client2", "Open GOG's sign-in page")} and sign in.</>, <>The page then goes blank. That is how it should look.</>, <>Copy the whole address from the address bar and paste it here.</>],
      note: "The code in it works once and expires quickly.", label: "The address, or just the code", body: "code", min: 10, short: "That does not look like a GOG code.", take: (s) => { const m = /[?&]code=([^&\s]+)/.exec(s); return m ? decodeURIComponent(m[1]) : s; } } },
];

const day = (s: string) => new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const running = (l: Link) => l.sync_status === "pending" || (l.sync_status === "syncing" && !l.sync_stale);
function state(l: Link): [string, string] {
  if (running(l)) return ["is-wait", "Importing"];
  if (l.sync_status === "expired") return ["is-warn", "Expired"];
  if (l.sync_status === "private") return ["is-warn", "Your library there is private"];
  if (l.sync_status === "error" || l.sync_status === "syncing") return ["is-bad", "The last import did not finish"];
  return l.last_synced_at ? ["is-ok", `Imported ${day(l.last_synced_at)}`] : ["", "Not imported yet"];
}

/* What is connected, read again every ten seconds while something is importing */
export function useLinks() {
  const { renew } = useSession(), [every, setEvery] = useState(0), q = useApi<{ data?: Link[] }>("/connected-accounts", { every }), rows = q.data?.data;
  const busy = !!rows?.some(running), was = useRef(false);
  useEffect(() => { setEvery(busy ? 10000 : 0); if (was.current && !busy) { void renew(); void refresh("/users/"); } was.current = busy; }, [busy, renew]);
  return { ...q, rows, of: (p: string) => rows?.find((r) => r.provider === p) };
}

function Paste({ id, form, onDone, onClose }: { id: Id; form: NonNullable<(typeof STORES)[number]["form"]>; onDone: () => void; onClose: () => void }) {
  const [v, setV] = useState(""), [bad, setBad] = useState(""), [busy, setBusy] = useState(false), box = useRef<HTMLInputElement>(null);
  useEffect(() => box.current?.focus({ preventScroll: true }), []);
  const go = async (e: FormEvent) => {
    e.preventDefault(); if (busy) return;
    const x = (form.take ?? ((s: string) => s))(v.trim()).trim();
    if (x.length < form.min) { setBad(form.short); return; }
    setBusy(true); setBad("");
    try { const r = await send(`/connected-accounts/${id}/connect`, { method: "POST", body: { [form.body]: x } }); say(r?.message ?? "Connected. Importing now."); onDone(); } catch (z) { setBad(why(z)); setBusy(false); }
  };
  return (
    <form className="st__paste" onSubmit={go} noValidate>
      <ol className={form.steps.length === 1 ? "is-one" : undefined}>{form.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      <div className="st__f"><label htmlFor={`st-p-${id}`}>{form.label}</label><input ref={box} id={`st-p-${id}`} type="text" value={v} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-invalid={!!bad} aria-describedby={bad ? `st-p-${id}-e` : undefined} onChange={(e) => { setV(e.target.value); setBad(""); }} />{bad && <p className="st__fe" id={`st-p-${id}-e`} role="alert">{bad}</p>}</div>
      <div className="st__acts"><button type="submit" className="cmd" disabled={busy}>{busy ? "Connecting" : "Connect"}</button><button type="button" className="btn" onClick={onClose}>Cancel</button></div>
      {form.note && <p className="st__hint">{form.note}</p>}
    </form>
  );
}

/* A gamertag can be typed by anybody, so nothing is connected yet when it is: the code goes in the Xbox bio, which only its owner can write */
function Xbox({ tag, onDone, onClose }: { tag: string; onDone: () => void; onClose: () => void }) {
  const [v, setV] = useState(tag), [c, setC] = useState<{ gamertag: string; code: string } | null>(null), [bad, setBad] = useState(""), [busy, setBusy] = useState(false), box = useRef<HTMLInputElement>(null);
  useEffect(() => box.current?.focus({ preventScroll: true }), []);
  const run = async (f: () => Promise<void>) => { if (busy) return; setBusy(true); setBad(""); try { await f(); } catch (e) { setBad(why(e)); } setBusy(false); };
  const ask = (e: FormEvent) => {
    e.preventDefault(); const x = v.trim();
    if (x.length < 2) { setBad("Enter your gamertag first."); return; }
    void run(async () => { const r = await send("/connected-accounts/xbox/connect", { method: "POST", body: { gamertag: x } }); if (!r?.data?.code) throw new Error("no code"); setC(r.data); });
  };
  const confirm = () => void run(async () => { const r = await send("/connected-accounts/xbox/verify/confirm", { method: "POST" }); say(r?.message ?? "Connected. Importing now."); onDone(); });
  if (!c) return (
    <form className="st__paste" onSubmit={ask} noValidate>
      <p>Type your gamertag. We give you a short code to put in your Xbox bio, which shows the account is yours. No password is needed.</p>
      <div className="st__f"><label htmlFor="st-p-xbox">Gamertag</label><input ref={box} id="st-p-xbox" type="text" value={v} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-invalid={!!bad} aria-describedby={bad ? "st-p-xbox-e" : undefined} onChange={(e) => { setV(e.target.value); setBad(""); }} />{bad && <p className="st__fe" id="st-p-xbox-e" role="alert">{bad}</p>}</div>
      <div className="st__acts"><button type="submit" className="cmd" disabled={busy}>{busy ? "Looking it up" : "Get the code"}</button><button type="button" className="btn" onClick={onClose}>Cancel</button></div>
    </form>
  );
  return (
    <div className="st__paste">
      <p className="st__code" role="status">Your code: <code>{c.code}</code></p>
      <ol>
        <li>Open the profile of <b>{c.gamertag}</b> on your console or in the Xbox app and choose <b>Customize profile</b>.</li>
        <li>Put the code anywhere in the <b>bio</b> and save.</li>
        <li>Come back and press <b>I added it</b>. After that you can take the code out.</li>
      </ol>
      {bad && <p className="st__fe" role="alert">{bad}</p>}
      <div className="st__acts"><button type="button" className="cmd" disabled={busy} onClick={confirm}>{busy ? "Checking" : "I added it"}</button><button type="button" className="btn" disabled={busy} onClick={() => { setC(null); setBad(""); }}>Another gamertag</button><button type="button" className="btn" onClick={onClose}>Cancel</button></div>
      <p className="st__hint">The code works for 24 hours. Your bio has to be visible to everyone while we read it.</p>
    </div>
  );
}

export function Connections({ a }: { a: Account }) {
  const { renew } = useSession(), l = useLinks(), [open, setOpen] = useState(""), [busy, setBusy] = useState(""), [sure, setSure] = useState("");
  const act = async (key: string, f: () => Promise<{ message?: string } | null>, done: string) => {
    setBusy(key);
    try { const r = await f(); say(r?.message ?? done); await l.reload(); } catch (e) { say(why(e), "bad"); }
    setBusy(""); setSure("");
  };
  const steam = async () => { setBusy("steam"); try { await startSteam(); } catch (e) { say(why(e), "bad"); setBusy(""); } };
  /* The member says who is asking before the browser leaves, so the answer is attached to this account and to no other */
  const social = async (p: "discord" | "google") => {
    setBusy(p);
    try { const r = await send(`/auth/${p}/link-intent`, { method: "POST" }), s = r?.data?.state; if (!s) throw new Error("no state"); location.assign(`${API}/auth/${p}/redirect?state=${encodeURIComponent(s)}`); }
    catch (e) { say(why(e), "bad"); setBusy(""); }
  };
  const done = () => { setOpen(""); void l.reload(); };
  const cut = (key: string, name: string, f: () => Promise<any>, text: string) => sure === key
    ? <div className="st__sure"><p>{text}</p><div className="st__acts"><button type="button" className="cmd" disabled={!!busy} onClick={() => void act(key, f, `${name} is disconnected.`)}>{busy === key ? "Disconnecting" : "Disconnect"}</button><button type="button" className="btn" onClick={() => setSure("")}>Keep it</button></div></div> : null;
  const gw = l.of("gw2");

  if (!l.rows) return <Card title="Platforms">{l.error ? <p className="st__none" role="alert">{l.error.message} <button type="button" onClick={() => void l.reload()}>Try again</button></p> : <p className="st__none" role="status">Loading your connections.</p>}</Card>;
  return (
    <>
      <Card title="Platforms" text="Connect a store and what it shares comes onto your shelf. We only read. Tokens are encrypted, and you can disconnect at any time.">
        <ul className="st__l">
          {STORES.map((s) => {
            /* a gamertag from before it had to be shown to be yours: kept, but neither imported from nor shown to others */
            const row = l.of(s.id), unproven = s.id === "xbox" && !!row && !row.verified, [cls, words] = !row ? ["", ""] : unproven ? ["is-warn", "Not verified"] : state(row), hidden = row?.visibility === "private";
            const start = () => (s.id === "steam" ? void steam() : setOpen(open === s.id ? "" : s.id));
            /* The API queues a new import by itself only for these three; Epic and GOG need a new code every time */
            const again = s.id === "steam" || s.id === "xbox" || (s.id === "playstation" && row?.sync_status !== "expired");
            return (
              <li key={s.id}>
                <div className="st__row">
                  <span className="st__g"><Glyph n={s.id} /></span>
                  <div className="st__x">
                    <b>{s.name}{row?.display_name && <em>{row.display_name}</em>}</b>
                    {row ? <small className={cls}>{words}{hidden && !unproven ? ". Hidden from your profile" : ""}</small> : <small>{s.gives}</small>}
                    {row?.sync_error && <small>{row.sync_error}</small>}
                    {row?.reconnect_after && row.sync_status !== "expired" && <small>Connect it again after {day(row.reconnect_after)}</small>}
                    {unproven && <small>Show that this gamertag is yours. Until then we do not import from it or show it on your profile.</small>}
                  </div>
                  <div className={`st__acts${row ? "" : " is-one"}`}>
                    {!row ? <button type="button" className="btn" disabled={!!busy} aria-expanded={s.id === "steam" ? undefined : open === s.id} aria-label={`Connect ${s.name}`} onClick={start}>{busy === s.id ? "Opening" : "Connect"}</button> : <>
                      {unproven ? <button type="button" className="btn" disabled={!!busy} aria-expanded={open === s.id} aria-label="Verify your gamertag" onClick={start}>Verify</button> : <>
                      <button type="button" className="btn" disabled={!!busy || running(row)} aria-label={`Import from ${s.name} again`} onClick={() => (again ? void act(s.id, () => send(`/connected-accounts/${row.id}/sync`, { method: "POST" }).then(() => null), `${s.name}: importing again.`) : start())}>{running(row) ? "Importing" : row.sync_status === "expired" ? "Connect again" : "Import again"}</button>
                      <button type="button" className="btn" disabled={!!busy} aria-label={`${hidden ? "Show" : "Hide"} ${s.name} on your profile`} onClick={() => void act(s.id, () => send(`/connected-accounts/${row.id}/visibility`, { method: "PATCH", body: { visibility: hidden ? "public" : "private" } }), "Saved.")}>{hidden ? "Show" : "Hide"}</button></>}
                      <button type="button" className="btn" disabled={!!busy} aria-expanded={sure === s.id} aria-label={`Disconnect ${s.name}`} onClick={() => setSure(sure === s.id ? "" : s.id)}>Disconnect</button>
                    </>}
                  </div>
                </div>
                {s.form && open === s.id && <Paste id={s.id} form={s.form} onDone={done} onClose={() => setOpen("")} />}
                {s.id === "xbox" && open === "xbox" && <Xbox tag={row?.display_name ?? ""} onDone={done} onClose={() => setOpen("")} />}
                {row && cut(s.id, s.name, () => send(`/connected-accounts/${row.id}`, { method: "DELETE" }).then(() => null), `Disconnect ${row.display_name ?? s.name}? Games already on your shelf stay there.`)}
              </li>
            );
          })}
          {/* Not a store: it feeds the GW2 advisor, with a key given on that page and its own endpoints */}
          <li>
            <div className="st__row">
              <span className="st__g is-t">GW2</span>
              <div className="st__x"><b>Guild Wars 2{gw?.display_name && <em>{gw.display_name}</em>}</b>{gw ? <small className={state(gw)[0]}>{state(gw)[1]}</small> : <small>Your account for the GW2 advisor, with a read-only key.</small>}{gw?.sync_error && <small>{gw.sync_error}</small>}</div>
              <div className={`st__acts${gw ? "" : " is-one"}`}>
                <a className="btn" href="/gw2">{gw ? "Open the advisor" : "Connect"}</a>
                {gw && <><button type="button" className="btn" disabled={!!busy || running(gw)} onClick={() => void act("gw2", () => send("/gw2/sync", { method: "POST" }), "Reading your account.")}>{running(gw) ? "Reading" : "Read again"}</button><button type="button" className="btn" disabled={!!busy} aria-expanded={sure === "gw2"} aria-label="Disconnect Guild Wars 2" onClick={() => setSure(sure === "gw2" ? "" : "gw2")}>Disconnect</button></>}
              </div>
            </div>
            {gw && cut("gw2", "Guild Wars 2", () => send("/gw2/connection", { method: "DELETE" }), "The key is deleted together with everything read with it, including your history since you connected. The game cannot give that history back.")}
          </li>
        </ul>
      </Card>
      <Card title="Accounts" text="Ways to sign in, and your place on our Discord server.">
        <ul className="st__l">
          <li>
            <div className="st__row">
              <span className="st__g"><Glyph n="discord" /></span>
              <div className="st__x"><b>Discord</b>{a.discord_linked ? <small className="is-ok">Connected</small> : <small>Sign in with it, and Professor Buffy knows you on our server. Connecting also adds you to that server.</small>}</div>
              <div className="st__acts is-one">{a.discord_linked ? <button type="button" className="btn" disabled={!!busy} aria-expanded={sure === "discord"} aria-label="Disconnect Discord" onClick={() => setSure(sure === "discord" ? "" : "discord")}>Disconnect</button>
                : <button type="button" className="btn" disabled={!!busy} aria-label="Connect Discord" onClick={() => void social("discord")}>{busy === "discord" ? "Opening" : "Connect"}</button>}</div>
            </div>
            {a.discord_linked && cut("discord", "Discord", async () => { await send("/auth/discord", { method: "DELETE" }); await renew(); return null; }, "Disconnect Discord? From then on you sign in with your email and password. If you never made a password, \u201cForgot password\u201d on the sign-in page sets one. You stay on our server until you leave it there.")}
          </li>
          <li><div className="st__row"><span className="st__g"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z" /></svg></span><div className="st__x"><b>Google</b>{a.google_linked ? <small className="is-ok">Connected</small> : <small>Sign in with your Google account as well as your password.</small>}</div><div className="st__acts is-one">{!a.google_linked && <button type="button" className="btn" disabled={!!busy} aria-label="Connect Google" onClick={() => void social("google")}>{busy === "google" ? "Opening" : "Connect"}</button>}</div></div></li>
        </ul>
      </Card>
    </>
  );
}
