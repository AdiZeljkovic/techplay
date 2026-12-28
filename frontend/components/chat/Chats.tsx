"use client";
import "./chat.css";
import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { Icon } from "@/components/ui";
import { FOLK, PICS, type Conv, type Folk } from "./cast";
import { Disc, Pic, Stack, last } from "./bits";
import { Friends } from "./Friends";
import { Group } from "./Group";
import { Thread } from "./Thread";

/* The member's chats on every page: the envelope in the header opens this card (2026-12-24, when the Social Hub page was
   removed and the chat stayed; redrawn 2026-12-25 with everything the hub held).
   The card    floats in from the right like a game's quick look, on the site's own dark, not on a colour: the colour here
               is people's pictures, the green of who is online, the red disc of what is unread and the white of what is chosen.
   Chats       the friends who are online (a press opens the chat), search, All / Direct / Groups, every chat, New group.
   Friends     requests, friends, people you may know, blocked.
   One chat    in Thread.tsx. A new group is made in the card too (Group.tsx), not in a second dialog.
   The header keeps the chats, so its envelope can count what is unread. Chats and friends are private, so the cast is
   invented and the card says so; nothing typed is sent. `at` is "list", "friends", "new" or a chat's id. */

/* what the member did with friends stays while the page is open */
let kept: Folk = FOLK;
let GROUP = 1000;
type Ask = { text: string; yes: string; run: () => void };

export function Chats({ at, go, onClose, convs, setConvs }: { at: string; go: (at: string) => void; onClose: () => void; convs: Conv[]; setConvs: Dispatch<SetStateAction<Conv[]>> }) {
  const box = useRef<HTMLDialogElement>(null), no = useRef<HTMLButtonElement>(null), sayT = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [folk, setFolkState] = useState<Folk>(kept), [kind, setKind] = useState<"all" | "direct" | "group">("all"), [q, setQ] = useState("");
  const [ask, setAsk] = useState<Ask | null>(null), [said, setSaid] = useState("");
  const setFolk = useCallback((f: (p: Folk) => Folk) => setFolkState(f), []);
  useEffect(() => { kept = folk; }, [folk]);

  const cur = convs.find((c) => c.id === at) ?? null;
  const view = cur ? "chat" : at === "friends" ? "friends" : at === "new" ? "new" : "list";
  const pics = PICS;
  const friendOf = (name: string) => folk.friends.find((f) => f.name === name);
  const gone = (name: string) => folk.blocked.some((b) => b.name === name);
  const unread = convs.reduce((n, c) => n + (c.kind === "direct" && gone(c.name) ? 0 : c.unread), 0);
  const online = folk.friends.filter((f) => f.online).sort((a, b) => Number(!!b.game) - Number(!!a.game));
  const shown = convs.filter((c) => (kind === "all" || c.kind === kind) && c.name.toLowerCase().includes(q.trim().toLowerCase()));

  const say = (t: string) => { setSaid(t); clearTimeout(sayT.current); sayT.current = setTimeout(() => setSaid(""), 2600); };
  useEffect(() => () => clearTimeout(sayT.current), []);
  useEffect(() => { const el = box.current!; if (!el.open) el.showModal(); }, []);
  useEffect(() => { if (cur?.unread) setConvs((a) => a.map((c) => (c.id === cur.id ? { ...c, unread: 0 } : c))); }, [at]); // eslint-disable-line react-hooks/exhaustive-deps
  /* a new view takes the focus; one chat places its own (Thread) */
  useEffect(() => { if (view !== "chat") box.current?.querySelector<HTMLElement>("[data-first]")?.focus({ preventScroll: true }); }, [view]);
  useEffect(() => { if (ask) no.current?.focus(); }, [ask]);

  const shut = () => box.current?.close();
  const direct = (name: string) => { const id = `f:${name}`; setConvs((a) => (a.some((c) => c.id === id) ? a : [{ id, name, kind: "direct", unread: 0, who: [name], msgs: [] }, ...a])); go(id); };
  const make = (name: string, who: string[]) => { const id = `g:${GROUP++}`; setConvs((a) => [{ id, name, kind: "group", unread: 0, who, msgs: [] }, ...a]); go(id); say("Group created."); };
  const leave = (c: Conv) => setAsk({ text: `Leave ${c.name}? You stop getting its messages.`, yes: "Leave group", run: () => { setConvs((a) => a.filter((x) => x.id !== c.id)); go("list"); say("You left the group."); } });
  const block = (name: string) => setAsk({ text: `Block ${name}? They will not be able to message you.`, yes: `Block ${name}`, run: () => { setFolk((p) => ({ ...p, friends: p.friends.filter((f) => f.name !== name), blocked: p.blocked.some((b) => b.name === name) ? p.blocked : [...p.blocked, { name, pic: pics[name] ?? null }] })); say(`${name} blocked.`); } });
  const unblock = (name: string) => { setFolk((p) => ({ ...p, blocked: p.blocked.filter((b) => b.name !== name) })); say(`${name} unblocked.`); };
  const answer = (yes: boolean) => { const a = ask; setAsk(null); if (yes) a?.run(); requestAnimationFrame(() => (box.current?.querySelector<HTMLElement>("[data-first]") ?? box.current)?.focus({ preventScroll: true })); };

  /* an open menu or reaction picker: Escape and a press beside it close it before anything else */
  const pop = () => box.current?.querySelector<HTMLElement>('[data-pop][aria-expanded="true"]') ?? null;

  return (
    <dialog className="cq" ref={box} tabIndex={-1} aria-label={cur ? `Chat with ${cur.name}` : view === "friends" ? "Your friends" : view === "new" ? "New group" : "Your chats"} onClose={onClose}
      onClick={(e) => { if (e.target !== box.current) return; /* a press made with the keyboard carries 0,0: only one on the dim itself counts */ const r = box.current!.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) shut(); }}
      onPointerDownCapture={(e) => { const p = pop(); if (p && !p.closest("[data-popbox]")?.contains(e.target as Node)) p.click(); }}
      onKeyDown={(e) => { if (e.key !== "Escape") return; const p = pop(); if (ask) { e.preventDefault(); answer(false); } else if (p) { e.preventDefault(); p.click(); p.focus(); } }}>
      {cur ? (
        <Thread c={cur} friend={cur.kind === "direct" ? friendOf(cur.name) : undefined} blocked={cur.kind === "direct" && gone(cur.name)} pics={pics}
          edit={(f) => setConvs((a) => a.map((c) => (c.id === cur.id ? f(c) : c)))} back={() => go("list")} close={shut} leave={() => leave(cur)} block={() => block(cur.name)} unblock={() => unblock(cur.name)} />
      ) : view === "new" ? (
        <Group friends={folk.friends} make={make} back={() => go("list")} close={shut} />
      ) : (
        <>
          <header className="cq__top">
            <div className="cq__tabs" role="group" aria-label="Show">
              <button type="button" data-first={view === "list" ? "" : undefined} aria-pressed={view === "list"} onClick={() => go("list")}>Chats{unread > 0 && <em>{unread}<span className="sr"> unread</span></em>}</button>
              <button type="button" data-first={view === "friends" ? "" : undefined} aria-pressed={view === "friends"} onClick={() => go("friends")}>Friends{folk.asks.length > 0 && <em>{folk.asks.length}<span className="sr"> {folk.asks.length === 1 ? "request" : "requests"}</span></em>}</button>
            </div>
            <span className="cq__smp" title="Chats and friends are private, so these people are made up and nothing you type is sent.">Sample</span>
            <button className="cq__k" type="button" aria-label="Close" onClick={shut}><Icon n="x" /></button>
          </header>
          {view === "friends" ? <Friends folk={folk} setFolk={setFolk} open={direct} say={say} /> : (
            <>
              {online.length > 0 && (
                <ul className="cq__on" aria-label="Friends online now">{online.map((f) => (
                  <li key={f.name}><button type="button" title={f.game ? `Playing ${f.game}` : "Online"} onClick={() => direct(f.name)}><Pic src={f.pic} name={f.name} s={52} dot /><span>{f.name}</span></button></li>
                ))}</ul>
              )}
              <div className="cq__find">
                <label className="cq__q"><Icon n="search" /><span className="sr">Search chats</span><input type="search" value={q} autoComplete="off" placeholder="Search chats" onChange={(e) => setQ(e.target.value)} /></label>
                <div className="cq__kinds" role="group" aria-label="Kind of chat">{(["all", "direct", "group"] as const).map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>{k === "all" ? "All" : k === "direct" ? "Direct" : "Groups"}</button>)}</div>
              </div>
              <ul className="cq__list">
                {shown.length === 0 && <li className="cq__none">{q.trim() ? "Nothing matches that search." : kind === "group" ? "No groups yet. Make one with the button below." : "No chats yet. Pick a friend to start one."}</li>}
                {shown.map((c) => { const l = c.msgs[c.msgs.length - 1], off = c.kind === "direct" && gone(c.name), f = c.kind === "direct" && !off ? friendOf(c.name) : undefined; return (
                  <li key={c.id}><button type="button" className={c.unread && !off ? "is-new" : undefined} onClick={() => go(c.id)}>
                    {c.kind === "group" ? <Stack who={c.who} pics={pics} /> : <Pic src={pics[c.name]} name={c.name} s={48} dot={f ? f.online : null} />}
                    <span className="cq__li"><b>{c.name}</b><small>{off ? "Blocked" : last(c)}</small></span>
                    <span className="cq__lt">{l && (l.day === "Today" ? l.at : l.day)}{c.unread > 0 && !off && <em>{c.unread}<span className="sr"> unread</span></em>}</span>
                  </button></li>
                ); })}
              </ul>
              <div className="cq__foot"><button type="button" className="pill" onClick={() => go("new")}>New group<Disc /></button><small>Chats are private, so these people are made up and nothing you type is sent.</small></div>
            </>
          )}
        </>
      )}
      <p className="cq__say" role="status">{said}</p>
      {ask && (
        <div className="cq__veil" onClick={() => answer(false)}>
          <div className="cq__ask" role="alertdialog" aria-modal="true" aria-labelledby="cq-ask" onClick={(e) => e.stopPropagation()}>
            <p id="cq-ask">{ask.text}</p>
            <div><button type="button" className="cq__yes" onClick={() => answer(true)}>{ask.yes}</button><button type="button" className="btn" ref={no} onClick={() => answer(false)}>Cancel</button></div>
          </div>
        </div>
      )}
    </dialog>
  );
}
