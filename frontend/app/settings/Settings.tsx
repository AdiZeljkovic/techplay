"use client";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Members, useSession, type Account } from "@/components/Session";
import { ApiError, refresh, say, send, why } from "@/lib/client";
import { asset } from "@/lib/profile";
import { STEAM_BACK } from "@/lib/newcomer";
import { signinSays } from "@/lib/signin";
import { ThemePick } from "@/components/Theme";
import { Connections } from "./Connections";
import { SECTIONS, sectionOf, type Section } from "./sections";

export function Settings({ start }: { start: Section }) {
  return <main id="main" className="stg"><Members title="Sign in to open your settings" text="Your name, your connected platforms and your privacy are in here."><Board start={start} /></Members></main>;
}

function Board({ start }: { start: Section }) {
  const { account, renew } = useSession(), [at, setAt] = useState<Section>(start), [note, setNote] = useState<{ ok: boolean; text: string } | null>(null), read = useRef(false), nav = useRef<HTMLElement>(null);

  /* What Steam, Discord or Google came back with. Said once: the flag leaves the address, so a refresh does not repeat it. */
  useEffect(() => {
    if (read.current) return; read.current = true;
    const q = new URLSearchParams(location.search), steam = q.has("steam_connected"), bad = q.has("steam_error");
    let back: string | null = null;
    try { back = sessionStorage.getItem(STEAM_BACK); sessionStorage.removeItem(STEAM_BACK); } catch { /* storage blocked: stay here */ }
    if ((steam || bad) && back === "/welcome") { location.replace(`/welcome?steam=${steam ? "connected" : "error"}`); return; }
    if (steam) setNote({ ok: true, text: "Steam is connected. Your library is importing now." });
    else if (bad) setNote({ ok: false, text: "Steam could not confirm that sign-in. Please try again." });
    else if (q.get("discord") === "linked") setNote({ ok: true, text: "Discord is connected." });
    else if (q.get("google") === "linked") setNote({ ok: true, text: "Google is connected. You can sign in with it from now on." });
    else if (q.get("error")) setNote({ ok: false, text: signinSays(q.get("error")!, q.get("with"), true) });
    else return;
    history.replaceState(history.state, "", "/settings?section=connections");
    void renew();
  }, [renew]);
  useEffect(() => { const f = () => setAt(sectionOf(Object.fromEntries(new URLSearchParams(location.search)))); addEventListener("popstate", f); return () => removeEventListener("popstate", f); }, []);

  /* on a phone the sections are one row that scrolls: keep the open one in view */
  useEffect(() => { const n = nav.current, l = n?.querySelector<HTMLElement>("[aria-current]"); if (n && l) n.scrollLeft = l.offsetLeft - (n.clientWidth - l.offsetWidth) / 2; }, [at]);

  const go = (k: Section) => { if (k === at) return; setAt(k); setNote(null); history.pushState(history.state, "", `/settings?section=${k}`); scrollTo({ top: 0 }); };
  return (
    <div className="wrap st__in">
      <header className="st__top"><h1>Settings</h1>{account?.email && <p>Signed in as {account.email}</p>}</header>
      <div className="st__two">
        <nav ref={nav} className="st__nav" aria-label="Settings">
          <ul>{SECTIONS.map(([k, l, d]) => <li key={k}><a href={`/settings?section=${k}`} aria-current={k === at ? "page" : undefined} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(k); }}><b>{l}</b><small>{d}</small></a></li>)}</ul>
        </nav>
        <div className="st__main">
          {note && <p className={`st__msg${note.ok ? " is-ok" : " is-bad"}`} role={note.ok ? "status" : "alert"}>{note.text}</p>}
          {!account ? <p className="st__none" role="status">Loading your account.</p>
            : at === "profile" ? <Profile a={account} /> : at === "connections" ? <Connections a={account} /> : at === "notifications" ? <Notifications a={account} />
            : at === "look" ? <Card title="Theme" text="Kept in this browser, so your phone and your computer can differ."><ThemePick /></Card> : at === "privacy" ? <Privacy a={account} /> : at === "security" ? <Security a={account} /> : <Data a={account} />}
        </div>
      </div>
    </div>
  );
}

export const Card = ({ title, text, children, bad }: { title: string; text?: ReactNode; children: ReactNode; bad?: boolean }) => (
  <section className={`st__card${bad ? " is-bad" : ""}`}><header><h2>{title}</h2>{text && <p>{text}</p>}</header>{children}</section>
);

/* PUT cannot carry a file, so the form goes as a POST that says it is a PUT. Answers with the account as it now stands. */
async function save(fields: Record<string, string | File>): Promise<Account> {
  const f = new FormData(); f.append("_method", "PUT");
  for (const [k, v] of Object.entries(fields)) f.append(k, v);
  return (await send("/user/profile", { method: "POST", body: f })).user as Account;
}

const MB = 1024 * 1024;
type Text = "display_name" | "bio" | "tagline";

/* Only what the site shows. Everybody has a name and a picture; the bio and the one line under a name are printed for the people
   who write here (the author's page, the foot of an article, About), so only they are asked for them. */
function Profile({ a }: { a: Account }) {
  const { renew } = useSession(), writes = !!(a.is_staff || a.author_slug);
  const saved = { display_name: a.display_name ?? "", bio: a.bio ?? "", tagline: a.tagline ?? "" };
  const [f, setF] = useState<Record<Text, string>>(saved), [pic, setPic] = useState<{ file: File; url: string } | null>(null), [err, setErr] = useState<Partial<Record<Text | "avatar" | "form", string>>>({}), [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null), touched = useRef(false), was = saved.display_name + "\0" + saved.bio + "\0" + saved.tagline;
  /* the account in the browser may be older than the one the server then sends; what has been typed is never overwritten */
  useEffect(() => { if (!touched.current) { const [display_name, bio, tagline] = was.split("\0"); setF({ display_name, bio, tagline }); } }, [was]);
  useEffect(() => () => { if (pic) URL.revokeObjectURL(pic.url); }, [pic]);

  const keys: Text[] = writes ? ["display_name", "bio", "tagline"] : ["display_name"], dirty = !!pic || keys.some((k) => f[k].trim() !== saved[k]);
  const face = pic?.url ?? asset(a.avatar_url), shown = f.display_name.trim() || a.username;
  const choose = (x?: File) => {
    if (file.current) file.current.value = "";
    if (!x) return;
    if (!/^image\/(jpeg|png|webp|gif)$/.test(x.type)) { setErr((e) => ({ ...e, avatar: "Use a JPG, PNG, WEBP or GIF picture." })); return; }
    if (x.size > 2 * MB) { setErr((e) => ({ ...e, avatar: "That picture is over 2 MB. Pick a smaller one." })); return; }
    setErr((e) => ({ ...e, avatar: "" })); setPic({ file: x, url: URL.createObjectURL(x) });
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (busy || !dirty) return;
    setBusy(true); setErr({});
    try {
      const u = await save({ ...Object.fromEntries(keys.filter((k) => f[k].trim() !== saved[k]).map((k) => [k, f[k].trim()])), ...(pic ? { avatar: pic.file } : {}) });
      setPic(null); touched.current = false; setF({ display_name: u.display_name ?? "", bio: u.bio ?? "", tagline: u.tagline ?? "" });
      await renew(); void refresh("/users/");
      say("Saved.");
    } catch (x) {
      const on: typeof err = {};
      if (x instanceof ApiError) for (const [k, v] of Object.entries(x.errors)) on[k === "avatar" || k in saved ? (k as Text) : "form"] = v[0];
      setErr(Object.keys(on).length ? on : { form: why(x) });
    }
    setBusy(false);
  };
  const text = (k: Text, label: string, max: number, o: { hint: string; area?: boolean; holder?: string }) => {
    const p = { id: `st-${k}`, value: f[k], maxLength: max, placeholder: o.holder, "aria-invalid": !!err[k], "aria-describedby": `st-${k}-h`, onChange: (e: { target: { value: string } }) => { touched.current = true; setF((x) => ({ ...x, [k]: e.target.value })); if (err[k]) setErr((x) => ({ ...x, [k]: "" })); } };
    return <div className="st__f"><label htmlFor={p.id}>{label}</label>{o.area ? <textarea rows={5} {...p} /> : <input type="text" {...p} />}<p id={`st-${k}-h`} className={err[k] ? "st__fe" : "st__hint"} role={err[k] ? "alert" : undefined}>{err[k] || o.hint}</p></div>;
  };
  return (
    <form className="st__form" onSubmit={submit} noValidate>
      <Card title="Profile" text="How you appear on your profile, beside your comments and in chat.">
        <div className="st__pic">
          <span className="st__face">{face ? <img src={face} alt="" width={96} height={96} referrerPolicy="no-referrer" /> : shown.slice(0, 1).toUpperCase()}</span>
          <div>
            <b>{shown}</b><small>@{a.username}</small>
            <button type="button" className="btn" onClick={() => file.current?.click()}>{face ? "Change picture" : "Add a picture"}</button>
            <input ref={file} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={(e) => choose(e.target.files?.[0])} />
            <p className={err.avatar ? "st__fe" : "st__hint"} role={err.avatar ? "alert" : undefined}>{err.avatar || "JPG, PNG, WEBP or GIF, up to 2 MB. Square works best."}</p>
          </div>
        </div>
        {text("display_name", "Display name", 50, { hint: `Up to 50 characters. Leave it empty to go by your username. Your address stays /profile/${a.username}.`, holder: a.username })}
        <dl className="st__fix"><div><dt>Username</dt><dd>{a.username}</dd></div><div><dt>Email</dt><dd>{a.email}</dd></div></dl>
        <p className="st__hint">These two cannot be changed here. If your email is wrong, <a href="/contact">write to us</a>.</p>
      </Card>
      {writes && <Card title="Author page" text={a.author_slug ? <>Printed on <a href={`/author/${encodeURIComponent(a.author_slug)}`}>your author page</a>, under your articles and on About.</> : "Printed under your articles and on About."}>
        {text("tagline", "Tagline", 120, { hint: "One line, shown beside your name on About." })}
        {text("bio", "Bio", 500, { hint: `${f.bio.length} of 500 characters.`, area: true })}
      </Card>}
      {err.form && <p className="st__msg is-bad" role="alert">{err.form}</p>}
      <div className="st__save"><button type="submit" className="pill" disabled={busy || !dirty}>{busy ? "Saving" : "Save changes"}<span className="disc" aria-hidden="true" /></button>{dirty && !busy && <p>You have unsaved changes.</p>}</div>
    </form>
  );
}

/* A setting that is saved as it is pressed: shown at once, put back if the server says no */
function useSwitch(a: Account, key: string) {
  const { renew } = useSession(), [now, setNow] = useState<boolean | null>(null), [busy, setBusy] = useState(false);
  const flip = async (done: [string, string]) => {
    const to = !(now ?? a[key] ?? true); setNow(to); setBusy(true);
    try { await save({ [key]: to ? "1" : "0" }); await renew(); say(to ? done[0] : done[1]); } catch (e) { say(why(e), "bad"); }
    setNow(null); setBusy(false);
  };
  return { on: now ?? a[key] ?? true, busy, flip };
}
function Switch({ s, title, text, done }: { s: ReturnType<typeof useSwitch>; title: string; text: string; done: [string, string] }) {
  return <button type="button" role="switch" aria-checked={s.on} className="st__sw" disabled={s.busy} onClick={() => void s.flip(done)}><span><b>{title}</b><small>{text}</small></span><i aria-hidden="true" /></button>;
}
function Notifications({ a }: { a: Account }) {
  const mail = useSwitch(a, "email_notifications"), shelf = useSwitch(a, "auto_add_played_games");
  return (
    <>
      <Card title="Email">
        <Switch s={mail} title="Email me" text="Giveaway reminders and anything else that has to reach you while you are away. Turning it off hides nothing on the site." done={["We will email you again.", "Emails are off. Everything still shows on the site."]} />
        <p className="st__hint">What happens on the site always rings the bell in the header. Release reminders are set game by game, with the bell on any game that is not out yet.</p>
      </Card>
      <Card title="Your library">
        <Switch s={shelf} title="Shelve what I play" text="When Steam or Discord shows you playing something for more than a couple of minutes, it goes on your shelf as Playing. This is also how those hours are counted." done={["We will shelve what we see you play.", "Off. Your library changes only when you change it."]} />
      </Card>
    </>
  );
}

const DOORS = [["public", "Public", "Anyone can open your profile, and you appear in member search."], ["friends", "Friends only", "Only friends you accepted see your games, what you play and your reviews on your profile. Everyone else sees your name, level and rank, three totals (games, hours, trophies) and a way to send a request."]] as const;
function Privacy({ a }: { a: Account }) {
  const { renew } = useSession(), [now, setNow] = useState<string | null>(null), at = now ?? a.profile_visibility ?? "public";
  const pick = async (k: string) => {
    if (k === at || now) return; setNow(k);
    try { await save({ profile_visibility: k }); await renew(); void refresh("/users/"); say(k === "friends" ? "Your profile is friends only now." : "Your profile is public now."); } catch (e) { say(why(e), "bad"); }
    setNow(null);
  };
  return (
    <Card title="Who can open your profile" text="Comments and reviews you posted on public pages stay public either way.">
      <div className="st__pick" role="radiogroup" aria-label="Who can open your profile">
        {DOORS.map(([k, l, t]) => <label key={k} className={at === k ? "is-on" : undefined}><input type="radio" name="door" checked={at === k} disabled={!!now} onChange={() => void pick(k)} /><span><b>{l}</b><small>{t}</small></span></label>)}
      </div>
      <p className="st__hint">Saved as you pick it. Pages other people already have open can take a few minutes to follow.</p>
    </Card>
  );
}

/* An account made with Google or Discord has a password nobody knows. Both the change and the deletion ask for the
   current one, so the way through for those members is the reset link. */
function SetOne({ a }: { a: Account }) {
  const [busy, setBusy] = useState(false), [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  const mail = async () => {
    setBusy(true);
    try { await send("/auth/forgot-password", { method: "POST", body: { email: a.email } }); setSaid({ ok: true, text: `Sent to ${a.email}. The link works for 60 minutes, and using it signs you out on your other devices.` }); } catch (e) { setSaid({ ok: false, text: why(e) }); }
    setBusy(false);
  };
  return (
    <div className="st__alt">
      <p>Joined with Google or Discord, or forgot the password? We can email you a link to set one.</p>
      {said?.ok ? <p className="st__msg is-ok" role="status">{said.text}</p> : <><button type="button" className="btn" disabled={busy} onClick={() => void mail()}>{busy ? "Sending" : "Email me a link"}</button>{said && <p className="st__fe" role="alert">{said.text}</p>}</>}
    </div>
  );
}
function Password({ id, label, value, auto, error, hint, put }: { id: string; label: string; value: string; auto: string; error?: string; hint?: string; put: (v: string) => void }) {
  const [show, setShow] = useState(false);
  return (
    <div className="st__f">
      <label htmlFor={id}>{label}</label>
      <span className="st__pw"><input id={id} type={show ? "text" : "password"} value={value} autoComplete={auto} aria-invalid={!!error} aria-describedby={error || hint ? `${id}-h` : undefined} onChange={(e) => put(e.target.value)} /><button type="button" aria-pressed={show} aria-label={`${show ? "Hide" : "Show"} ${label.toLowerCase()}`} onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button></span>
      {(error || hint) && <p id={`${id}-h`} className={error ? "st__fe" : "st__hint"} role={error ? "alert" : undefined}>{error || hint}</p>}
    </div>
  );
}

type Pw = "current_password" | "new_password" | "confirm" | "form";
function Security({ a }: { a: Account }) {
  const none = { current_password: "", new_password: "", confirm: "" };
  const [f, setF] = useState(none), [err, setErr] = useState<Partial<Record<Pw, string>>>({}), [busy, setBusy] = useState(false), [done, setDone] = useState("");
  const put = (k: keyof typeof none) => (v: string) => { setF((x) => ({ ...x, [k]: v })); setErr((x) => ({ ...x, [k]: "", form: "" })); setDone(""); };
  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (busy) return;
    const x: typeof err = {}, n = f.new_password;
    if (!f.current_password) x.current_password = "Enter your current password.";
    if (n.length < 8 || !/\p{L}/u.test(n) || !/\d/.test(n)) x.new_password = "Use 8 or more characters, with a letter and a number.";
    if (f.confirm !== n) x.confirm = "The passwords don't match."; else if (!n) x.confirm = "Enter the new password again.";
    setErr(x); if (Object.keys(x).length) return;
    setBusy(true);
    try { const r = await send("/user/password", { method: "PUT", body: { current_password: f.current_password, new_password: n, new_password_confirmation: f.confirm } }); setDone(r?.message ?? "Password changed."); setF(none); }
    catch (z) { const s = z instanceof ApiError ? { current_password: z.of("current_password"), new_password: z.of("new_password") } : {}; setErr(Object.values(s).some(Boolean) ? s : { form: why(z) }); }
    setBusy(false);
  };
  return (
    <Card title="Change your password" text="Every other device is signed out when you change it. This one stays signed in.">
      <form className="st__form" onSubmit={submit} noValidate>
        <input type="text" name="username" autoComplete="username" value={a.email ?? a.username} readOnly hidden />
        <Password id="st-cur" label="Current password" value={f.current_password} auto="current-password" error={err.current_password} put={put("current_password")} />
        <Password id="st-new" label="New password" value={f.new_password} auto="new-password" error={err.new_password} hint="8 or more characters, with a letter and a number." put={put("new_password")} />
        <Password id="st-con" label="New password again" value={f.confirm} auto="new-password" error={err.confirm} put={put("confirm")} />
        {err.form && <p className="st__msg is-bad" role="alert">{err.form}</p>}
        {done && <p className="st__msg is-ok" role="status">{done}</p>}
        <div className="st__save"><button type="submit" className="pill" disabled={busy}>{busy ? "Saving" : "Change password"}<span className="disc" aria-hidden="true" /></button></div>
      </form>
      <SetOne a={a} />
    </Card>
  );
}

function Data({ a }: { a: Account }) {
  const { signOut } = useSession(), [busy, setBusy] = useState(""), [out, setOut] = useState(""), [name, setName] = useState(""), [pw, setPw] = useState(""), [err, setErr] = useState<{ pw?: string; form?: string }>({});
  const take = async () => {
    setBusy("export"); setOut("");
    try {
      const d = await send("/user/export-data"), url = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: "application/json" })), l = document.createElement("a");
      l.href = url; l.download = `techplay-${a.username}-${new Date().toISOString().slice(0, 10)}.json`; l.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
      say("Your data is downloading.");
    } catch (e) { setOut(why(e)); }
    setBusy("");
  };
  const end = async (e: FormEvent) => {
    e.preventDefault(); if (busy || name !== a.username || !pw) return;
    setBusy("delete"); setErr({});
    try { await send("/user/account", { method: "DELETE", body: { current_password: pw } }); }
    catch (x) { setErr(x instanceof ApiError && x.of("current_password") ? { pw: "That password is not correct." } : { form: why(x) }); setBusy(""); return; }
    await signOut(); location.replace("/");
  };
  return (
    <>
      <Card title="Download your data" text="Everything we hold about your account, as one JSON file. Nothing is deleted by exporting.">
        <div className="st__save"><button type="button" className="pill" disabled={!!busy} onClick={() => void take()}>{busy === "export" ? "Preparing" : "Export my data"}<span className="disc" aria-hidden="true" /></button></div>
        {out && <p className="st__fe" role="alert">{out}</p>}
      </Card>
      <Card bad title="Delete your account" text="This cannot be undone. Your name, email, pictures and connected platforms are removed and you are signed out everywhere. Comments and reviews you posted stay up, without your name.">
        <form className="st__form" onSubmit={end} noValidate>
          <div className="st__f"><label htmlFor="st-del">Type {a.username} to confirm</label><input id="st-del" type="text" value={name} autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={(e) => setName(e.target.value)} /></div>
          <Password id="st-delp" label="Your password" value={pw} auto="current-password" error={err.pw} put={(v) => { setPw(v); setErr({}); }} />
          {err.form && <p className="st__msg is-bad" role="alert">{err.form}</p>}
          <div className="st__save"><button type="submit" className="cmd st__del" disabled={!!busy || name !== a.username || !pw}>{busy === "delete" ? "Deleting" : "Delete my account"}</button></div>
        </form>
        <SetOne a={a} />
      </Card>
    </>
  );
}
