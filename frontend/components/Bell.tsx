"use client";
import "./bell.css";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./ui";
import { rankImg, rankTitle } from "@/lib/ranks";
import { RankUp, type RankMe } from "./RankUp";

/* The bell, as the live NotificationPanel: the dropdown under the bell, a list with an unread dot, Mark all read, and each
   row going where it points. It stays what it is on the portal (asked 2026-12-25: the same thing, only drawn better); a side
   card with sections was tried that day and refused (_obrisano/2026-12-25/notifikacije-kartica).
   The drawing is the header's folder: the bell you pressed is the folder's tab, what is unread is a lifted tile with a red
   dot, a person is round and a thing sits on a dark tile, and the note about the sample is the folder's darker bar.
   Notifications are private, so the list is a labelled sample built from the member's own profile where it can be: their
   real rank (the portal's rank_up text, word for word) and their real latest achievement with the day it was unlocked.
   The rank-up row opens the rank-up screen, the friend request opens Friends in the chat card (there is no Friends page).
   ?rankup=1 opens the rank-up screen on any page, for the preview. */
type Me = RankMe & { ach?: { name: string; icon: string; at?: string } | null };
type Note = { id: string; type: "rank_up" | "friend_request" | "achievement"; title: string; message: string; when: string; pic: string; href?: string };
const KEY = "tp-bell-read";
const SHAPE = { rank_up: "owl", friend_request: "face", achievement: "badge" } as const;
/* the day of an achievement, as the portal prints it: Sep 5 */
const day = (on?: string) => {
  const t = Date.parse(String(on ?? "")); if (!Number.isFinite(t)) return "";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", ...(new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) }).format(t);
};

export function Bell({ me, auto = false }: { me?: Me | null; auto?: boolean }) {
  const [open, setOpen] = useState(false), [read, setRead] = useState<string[]>([]), [up, setUp] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const notes: Note[] = [
    ...(me ? [{ id: "rank", type: "rank_up" as const, title: `You reached ${rankTitle(me.rank)}!`, message: "Congrats! Keep engaging to climb even higher.", when: "2 hours ago", pic: rankImg(me.rank) }] : []),
    { id: "friend", type: "friend_request", title: "New Friend Request", message: "Vex sent you a friend request", when: "2 hours ago", pic: "/social/vex.webp", href: "#friends" },
    ...(me?.ach ? [{ id: "ach", type: "achievement" as const, title: "Achievement Unlocked!", message: me.ach.name, when: day(me.ach.at), pic: me.ach.icon, href: `/profile/${me.username}?tab=achievements` }] : []),
  ];
  const isNew = (x: Note) => !read.includes(x.id) && x.id !== "ach";
  const unread = notes.filter(isNew).length;

  useEffect(() => {
    try { setRead(JSON.parse(localStorage.getItem(KEY) ?? "[]")); } catch { /* storage blocked */ }
    if (auto && me && new URLSearchParams(location.search).has("rankup")) setUp(true);
  }, [auto, me]);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); (root.current?.querySelector("button") as HTMLElement | null)?.focus(); } };
    document.addEventListener("mousedown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const mark = (ids: string[]) => setRead((r) => { const x = [...new Set([...r, ...ids])]; try { localStorage.setItem(KEY, JSON.stringify(x)); } catch { /* fine */ } return x; });

  return (
    <div className="bell for-member" ref={root}>
      <button className="iconbtn" type="button" aria-expanded={open} aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} onClick={() => setOpen(!open)}>
        <Icon n="bell" />{unread > 0 && <span className="dot" aria-hidden="true">{unread}</span>}
      </button>
      {open && (
        <div className="bell__p" role="region" aria-label="Notifications">
          <div className="bell__h"><b>Notifications</b>{unread > 0 && <button type="button" onClick={() => mark(notes.map((x) => x.id))}>Mark all read</button>}</div>
          {notes.length === 0 && <p className="bell__0">No notifications yet</p>}
          <ul>
            {notes.map((x) => {
              const fresh = isNew(x);
              const body = <>
                <span className={`bell__i is-${SHAPE[x.type]}`}><img src={x.pic} alt="" loading="lazy" /></span>
                <span className="bell__t"><b>{x.title}</b><small>{x.message}</small>{x.when && <time>{x.when}</time>}</span>
                {fresh && <i><span className="sr">Unread</span></i>}
              </>;
              return <li key={x.id} className={fresh ? "is-new" : undefined}>{x.type === "rank_up"
                ? <button type="button" onClick={() => { mark([x.id]); setOpen(false); setUp(true); }}>{body}</button>
                : <a href={x.href} onClick={() => { mark([x.id]); setOpen(false); }}>{body}</a>}</li>;
            })}
          </ul>
          <p className="bell__s">Sample: notifications are private. The rank and the achievement are yours.</p>
        </div>
      )}
      {up && me && <RankUp me={me} onClose={() => { setUp(false); if (location.search.includes("rankup")) { const u = new URL(location.href); u.searchParams.delete("rankup"); history.replaceState(null, "", u); } }} />}
    </div>
  );
}
