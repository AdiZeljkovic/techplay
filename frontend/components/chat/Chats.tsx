"use client";
import "./chat.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui";
import { useSession } from "@/components/Session";
import { ApiError, refresh, send, useApi, why } from "@/lib/client";
import { useLive } from "@/lib/echo";
import { COUNTS, nameOf, plain, when, type Conv, type Counts, type Hub } from "./data";
import { Disc, Pic, Stack, last } from "./bits";
import { Friends } from "./Friends";
import { Group } from "./Group";
import { Thread } from "./Thread";

/* The member's chats on every page: the envelope in the header opens this card (2026-12-24, when the Social Hub page was
   removed and the chat stayed; redrawn 2026-12-25 with everything the hub held).
   The card    floats in from the right like a game's quick look, on the site's own dark, not on a colour: the colour here
               is people's pictures, the green of who is online, the red disc of what is unread and the white of what is chosen.
   Chats       the friends who are online (a press opens the chat), search, All / Direct / Groups, every chat, New group.
   Friends     finding a member, requests, friends, people you may know, blocked.
   One chat    in Thread.tsx. A new group is made in the card too (Group.tsx), not in a second dialog.
   `at` is "list", "friends", "new", a chat's id, "add:<id>" (friends to add to a group) or "@<username>": the chat with that
   member, found in the list or started.
   The page hears of a new message over the socket (lib/echo.ts). Without one it asks again every few seconds while the card is open. */

type Ask = { text: string; yes: string; run: () => Promise<unknown> };
/* One request per member however often the card is drawn: two at once could start two chats with the same person */
const opening = new Map<string, Promise<number>>();
const start = (name: string) => {
  let p = opening.get(name);
  if (!p) opening.set(name, (p = send("/conversations", { method: "POST", body: { type: "direct", username: name } }).then((r) => Number(r.data.id)).finally(() => opening.delete(name))));
  return p;
};

export function Chats({ at, go, onClose }: { at: string; go: (at: string) => void; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), no = useRef<HTMLButtonElement>(null), sayT = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { account } = useSession(), mine = account?.id;
  const [kind, setKind] = useState<"all" | "direct" | "group">("all"), [q, setQ] = useState("");
  const [ask, setAsk] = useState<Ask | null>(null), [busy, setBusy] = useState(false), [said, setSaid] = useState(""), [missed, setMissed] = useState("");

  const live = useLive(mine ? `user.${mine}.chat` : null, "chat.message", () => {
    /* reading a chat marks it read, so a tab nobody looks at waits until they do */
    if (document.hidden) return;
    void refresh("/conversations"); void refresh(COUNTS);
  });
  const inbox = useApi<{ data: Conv[] }>("/conversations", { every: live ? 60000 : 15000, fresh: 0 });
  const social = useApi<{ data: Hub }>("/social", { every: 60000 }), counts = useApi<Counts>(COUNTS);
  const convs = inbox.data?.data, hub = social.data?.data;
  useEffect(() => { const f = () => { if (!document.hidden) void refresh("/conversations"); }; document.addEventListener("visibilitychange", f); return () => document.removeEventListener("visibilitychange", f); }, []);

  const cur = convs?.find((c) => String(c.id) === at) ?? null, adding = at.startsWith("add:") ? convs?.find((c) => `add:${c.id}` === at) ?? null : null;
  const view = cur ? "chat" : adding ? "add" : at === "friends" || at === "new" || at === "list" ? at : "wait";
  const friendOf = (c: Conv) => (c.partner ? hub?.friends.find((f) => f.id === c.partner!.id) : undefined);
  const titleOf = (c: Conv) => plain(c.type === "group" ? c.name : friendOf(c)?.display_name || c.name);
  const gone = (c: Conv) => !!c.partner && !!hub?.blocked.some((b) => b.id === c.partner!.id);
  const unread = (convs ?? []).reduce((n, c) => n + (gone(c) ? 0 : c.unread), 0), asks = hub ? hub.requests.length : counts.data?.pending_requests ?? 0;
  const online = (hub?.friends ?? []).filter((f) => f.online).sort((a, b) => Number(!!b.game) - Number(!!a.game));
  const shown = (convs ?? []).filter((c) => (kind === "all" || c.type === kind) && `${titleOf(c)} ${c.name}`.toLowerCase().includes(q.trim().toLowerCase()));

  const say = useCallback((t: string, bad = false) => { setSaid(t); clearTimeout(sayT.current); sayT.current = setTimeout(() => setSaid(""), bad ? 6000 : 2600); }, []);
  useEffect(() => () => clearTimeout(sayT.current), []);
  useEffect(() => { const el = box.current!; if (!el.open) el.showModal(); }, []);
  /* a new view takes the focus; one chat places its own (Thread) */
  useEffect(() => { if (view !== "chat") box.current?.querySelector<HTMLElement>("[data-first]")?.focus({ preventScroll: true }); }, [view]);
  useEffect(() => { if (ask) no.current?.focus(); }, [ask]);

  /* The open chat is being read. The server marks it so when its messages are asked for; the numbers here follow at once */
  const { put: putInbox } = inbox, { put: putCounts } = counts, id = cur?.id, fresh = cur?.unread ?? 0;
  useEffect(() => {
    if (!id || !fresh) return;
    putInbox((d) => ({ ...d!, data: d!.data.map((c) => (c.id === id ? { ...c, unread: 0 } : c)) }));
    putCounts((d) => (d ? { ...d, unread_messages: Math.max(0, d.unread_messages - fresh) } : d!));
    void refresh(`/conversations/${id}/`);
  }, [id, fresh, putInbox, putCounts]);

  /* "@name": the chat you already have with them, or a new one */
  const known = !!inbox.data || !!inbox.error;
  useEffect(() => {
    if (!at.startsWith("@") || !known) return;
    const name = at.slice(1), was = convs?.find((c) => c.partner?.username.toLowerCase() === name.toLowerCase());
    if (was) { go(String(was.id)); return; }
    let off = false;
    start(name).then((n) => { if (!off) go(String(n)); }, (e) => { if (off) return; say(e instanceof ApiError && e.errors.username ? `There is no member called ${name}.` : why(e), true); go("list"); });
    return () => { off = true; };
  }, [at, known, convs, go, say]);
  /* A chat that was just made is not in the list yet: ask once more, and only then give up on it */
  const { reload } = inbox, lost = view === "wait" && !at.startsWith("@") && !!convs;
  useEffect(() => { if (!lost) return; if (missed === at) go("list"); else void reload().then(() => setMissed(at)); }, [lost, missed, at, go, reload]);

  const shut = () => box.current?.close();
  /* A change among friends: ask, say what happened, and read the hub and the numbers again either way */
  const act = useCallback(async (path: string, method: "POST" | "DELETE", ok: string, body?: unknown) => {
    try { await send(path, { method, body }); await Promise.all([refresh("/social"), refresh(COUNTS)]); say(ok); return true; }
    catch (e) { say(e instanceof ApiError && e.status === 404 ? "That is no longer there." : why(e), true); void refresh("/social"); void refresh(COUNTS); return false; }
  }, [say]);
  const make = async (name: string, ids: number[]) => { const r = await send("/conversations", { method: "POST", body: { type: "group", name, member_ids: ids } }); await reload(); go(String(r.data.id)); say("Group created."); };
  const add = async (c: Conv, ids: number[]) => { const r = await send(`/conversations/${c.id}/participants`, { method: "POST", body: { member_ids: ids } }); void refresh("/conversations"); go(String(c.id)); say(r.message ?? "Added."); };
  const leave = (c: Conv) => setAsk({ text: `Leave ${titleOf(c)}? You stop getting its messages.`, yes: "Leave group", run: async () => {
    try { await send(`/conversations/${c.id}/leave`, { method: "DELETE" }); go("list"); await reload(); void refresh(COUNTS); say("You left the group."); } catch (e) { say(why(e), true); }
  } });
  const block = (c: Conv) => setAsk({ text: `Block ${titleOf(c)}? They will not be able to message you.`, yes: `Block ${titleOf(c)}`, run: () => act(`/friends/block/${c.partner!.id}`, "POST", `${titleOf(c)} blocked.`) });
  const answer = async (yes: boolean) => {
    if (busy) return;
    if (yes && ask) { setBusy(true); await ask.run(); setBusy(false); }
    setAsk(null); requestAnimationFrame(() => (box.current?.querySelector<HTMLElement>("[data-first]") ?? box.current)?.focus({ preventScroll: true }));
  };

  /* an open menu or reaction picker: Escape and a press beside it close it before anything else */
  const pop = () => box.current?.querySelector<HTMLElement>('[data-pop][aria-expanded="true"]') ?? null;

  return (
    <dialog className="cq" ref={box} tabIndex={-1} aria-label={cur ? `Chat with ${titleOf(cur)}` : view === "friends" ? "Your friends" : view === "new" ? "New group" : adding ? `Add friends to ${titleOf(adding)}` : "Your chats"} onClose={onClose}
      onClick={(e) => { if (e.target !== box.current) return; /* a press made with the keyboard carries 0,0: only one on the dim itself counts */ const r = box.current!.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) shut(); }}
      onPointerDownCapture={(e) => { const p = pop(); if (p && !p.closest("[data-popbox]")?.contains(e.target as Node)) p.click(); }}
      onKeyDown={(e) => { if (e.key !== "Escape") return; const p = pop(); if (ask) { e.preventDefault(); void answer(false); } else if (p) { e.preventDefault(); p.click(); p.focus(); } }}>
      {cur ? (
        <Thread key={cur.id} c={cur} title={titleOf(cur)} mine={mine} live={live} friend={friendOf(cur)} blocked={gone(cur)} say={say}
          back={() => go("list")} close={shut} add={() => go(`add:${cur.id}`)} leave={() => leave(cur)} block={() => block(cur)} unblock={() => act(`/friends/block/${cur.partner!.id}`, "DELETE", `${titleOf(cur)} unblocked.`)} />
      ) : view === "new" || adding ? (
        <Group key={at} to={adding} friends={hub?.friends} make={adding ? (_, ids) => add(adding, ids) : make} back={() => go(adding ? String(adding.id) : "list")} close={shut} />
      ) : view === "wait" ? (
        <>
          <header className="cq__top is-chat">
            <button className="cq__k" type="button" data-first="" aria-label="All chats" onClick={() => go("list")}><Icon n="left" /></button>
            <div className="cq__who"><h2>{at.startsWith("@") ? at.slice(1) : "Chat"}</h2></div>
            <button className="cq__k" type="button" aria-label="Close" onClick={shut}><Icon n="x" /></button>
          </header>
          <p className="cq__none" role="status">Opening the chat...</p>
        </>
      ) : (
        <>
          <header className="cq__top">
            <div className="cq__tabs" role="group" aria-label="Show">
              <button type="button" data-first={view === "list" ? "" : undefined} aria-pressed={view === "list"} onClick={() => go("list")}>Chats{unread > 0 && <em>{unread}<span className="sr"> unread</span></em>}</button>
              <button type="button" data-first={view === "friends" ? "" : undefined} aria-pressed={view === "friends"} onClick={() => go("friends")}>Friends{asks > 0 && <em>{asks}<span className="sr"> {asks === 1 ? "request" : "requests"}</span></em>}</button>
            </div>
            <button className="cq__k" type="button" aria-label="Close" onClick={shut}><Icon n="x" /></button>
          </header>
          {view === "friends" ? <Friends hub={hub} error={social.error} retry={social.reload} mine={mine} open={(name) => go(`@${name}`)} act={act} /> : (
            <>
              {online.length > 0 && (
                <ul className="cq__on" aria-label="Friends online now">{online.map((f) => (
                  <li key={f.id}><button type="button" title={f.game ? `Playing ${f.game}` : "Online"} onClick={() => go(`@${f.username}`)}><Pic src={f.avatar_url} name={nameOf(f)} s={52} dot /><span>{nameOf(f)}</span></button></li>
                ))}</ul>
              )}
              <div className="cq__find">
                <label className="cq__q"><Icon n="search" /><span className="sr">Search chats</span><input type="search" value={q} autoComplete="off" placeholder="Search chats" onChange={(e) => setQ(e.target.value)} /></label>
                <div className="cq__kinds" role="group" aria-label="Kind of chat">{(["all", "direct", "group"] as const).map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>{k === "all" ? "All" : k === "direct" ? "Direct" : "Groups"}</button>)}</div>
              </div>
              {!convs ? (
                <div className="cq__list cq__none" role="status">{inbox.error ? <>{why(inbox.error)} <a className="lnk" href="#chats" onClick={(e) => { e.preventDefault(); void inbox.reload(); }}>Try again</a></> : "Loading your chats..."}</div>
              ) : (
                <ul className="cq__list">
                  {shown.length === 0 && <li className="cq__none">{q.trim() ? "Nothing matches that search." : kind === "group" ? "No groups yet. Make one with the button below." : "No chats yet. Pick a friend to start one."}</li>}
                  {shown.map((c) => { const l = c.last_message, off = gone(c), f = off ? undefined : friendOf(c); return (
                    <li key={c.id}><button type="button" className={c.unread && !off ? "is-new" : undefined} onClick={() => go(String(c.id))}>
                      {c.type === "group" ? <Stack who={c.members} /> : <Pic src={c.partner?.avatar_url} name={titleOf(c)} s={48} dot={f ? f.online : null} />}
                      <span className="cq__li"><b>{titleOf(c)}</b><small>{off ? "Blocked" : last(c)}</small></span>
                      <span className="cq__lt">{l && when(l.created_at)}{c.unread > 0 && !off && <em>{c.unread}<span className="sr"> unread</span></em>}</span>
                    </button></li>
                  ); })}
                </ul>
              )}
              <div className="cq__foot"><button type="button" className="pill" onClick={() => go("new")}>New group<Disc /></button></div>
            </>
          )}
        </>
      )}
      <p className="cq__say" role="status">{said}</p>
      {ask && (
        <div className="cq__veil" onClick={() => void answer(false)}>
          <div className="cq__ask" role="alertdialog" aria-modal="true" aria-labelledby="cq-ask" onClick={(e) => e.stopPropagation()}>
            <p id="cq-ask">{ask.text}</p>
            <div><button type="button" className="cq__yes" disabled={busy} onClick={() => void answer(true)}>{ask.yes}</button><button type="button" className="btn" ref={no} disabled={busy} onClick={() => void answer(false)}>Cancel</button></div>
          </div>
        </div>
      )}
    </dialog>
  );
}