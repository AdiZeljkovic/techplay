"use client";
import "./bell.css";
import { useEffect, useRef, useState } from "react";
import { say, send, useApi, why } from "@/lib/client";
import { ago } from "@/lib/format";
import { asset } from "@/lib/profile";
import { rankImg, rankTitle } from "@/lib/ranks";
import { trophyArt } from "@/lib/trophies";
import { COUNTS, plain, type Counts } from "./chat/data";
import { Ic, type IcName } from "./Ic";
import { useSession } from "./Session";
import { Icon } from "./ui";

/* The bell, as the live NotificationPanel: the dropdown under the bell, a list with an unread dot, Mark all read, and each
   row going where it points. It stays what it is on the portal (asked 2026-12-25: the same thing, only drawn better); a side
   card with sections was tried that day and refused.
   The drawing is the header's folder: the bell you pressed is the folder's tab, what is unread is a lifted tile with a red
   dot, a person is round and a thing sits on a dark tile.
   GET /notifications answers { type, title, message, link, icon_path, sender_avatar_url, rank }. Below is what each type the
   server sends (backend/app/Notifications) becomes here: some links are to pages this site no longer has. */
type Note = { id: string; type: string; title: string | null; message: string | null; link: string | null; icon_path: string | null; sender_username: string | null; sender_avatar_url: string | null; rank: string | null; is_read: boolean; created_at: string };
const LIST = "/notifications";
const ICON: Record<string, IcName> = { giveaway_won: "giveaways", giveaway_ending: "giveaways", quest_completed: "leaderboard", badge_awarded: "leaderboard", weekly_digest: "news", game_news: "news", wishlist_reviewed: "reviews", game_release: "releases", wishlist_releasing: "releases", wishlist_releasing_soon: "releases", forum_reply: "community", forum_mention: "community", thread_watch: "community", friend_request: "social", comment_reply: "community", article_comment: "community", recognition: "social" };

function where(x: Note, me: string): string | null {
  const own = `/profile/${encodeURIComponent(me)}`;
  switch (x.type) {
    case "friend_request": return "#friends";
    case "achievement": return `${own}?tab=achievements`;
    case "quest_completed": return `${own}?tab=progression`;
    /* the badge's Rewards tab is gone */
    case "badge_awarded": case "weekly_digest": case "recognition": return own;
    case "wishlist_releasing": case "wishlist_releasing_soon": return x.link?.replace(/^\/calendar\//, "/games/") ?? null;
    /* a rank opens its screen, on the page you are on. There is no forum to go to */
    case "rank_up": case "forum_reply": case "forum_mention": case "thread_watch": return null;
    default: return x.link && /^\/(?!\/)/.test(x.link) ? x.link : null;
  }
}
const rankIn = (x: Note) => x.rank ?? /^You reached (.+)!$/.exec(x.title ?? "")?.[1] ?? null;
/* The words the server wrote, without what no longer exists here: bounty and the Rewards tab */
function words(x: Note): [string, string] {
  const t = plain(x.title) || "Notification", m = plain(x.message);
  if (x.type === "rank_up") return [`You reached ${rankTitle(rankIn(x)) || "a new rank"}!`, m];
  if (x.type === "quest_completed") return [t, m.replace(/ \(\+\d+ bounty\)$/, "")];
  if (x.type === "badge_awarded") return [t, m.replace(/ Equip it from your Rewards tab\.$/, "")];
  if (x.type === "weekly_digest" && /bounty/i.test(m)) return [t, "A quiet week: nothing new for your games."];
  return [t, m];
}
function Face({ x }: { x: Note }) {
  if (x.type === "rank_up") return <span className="bell__i is-owl"><img src={rankImg(rankIn(x))} alt="" loading="lazy" /></span>;
  if (x.sender_avatar_url) return <span className="bell__i is-face"><img src={asset(x.sender_avatar_url)!} alt="" loading="lazy" referrerPolicy="no-referrer" /></span>;
  if (x.sender_username) return <span className="bell__i is-face"><em>{x.sender_username[0].toUpperCase()}</em></span>;
  if (x.icon_path) return x.type === "achievement" ? <span className="bell__i is-badge"><img src={trophyArt(x.icon_path) ?? asset(x.icon_path)!} alt="" loading="lazy" /></span> : <span className="bell__i is-cover"><img src={asset(x.icon_path)!} alt="" loading="lazy" referrerPolicy="no-referrer" /></span>;
  return <span className="bell__i">{ICON[x.type] ? <Ic n={ICON[x.type]} /> : <Icon n="bell" />}</span>;
}

export function Bell({ onRank }: { onRank: (rank: string) => void }) {
  const { user, ready, me, account } = useSession(), member = ready && user === "member";
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  /* the header asks for the numbers every minute; both bells and the envelope read the same answer */
  const counts = useApi<Counts>(member ? COUNTS : null), list = useApi<{ data: Note[] }>(member && open ? LIST : null, { fresh: 0 });
  const notes = list.data?.data, unread = counts.data?.unread_notifications ?? 0, who = me?.username ?? account?.username ?? "";
  const { reload } = counts;

  useEffect(() => {
    if (!open) return;
    void reload();
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); (root.current?.querySelector("button") as HTMLElement | null)?.focus(); } };
    document.addEventListener("mousedown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open, reload]);

  /* Read at once, and asked again if the server says no */
  const mark = async (x: Note | null) => {
    list.put((d) => (d ? { ...d, data: d.data.map((n) => (!x || n.id === x.id ? { ...n, is_read: true } : n)) } : d!));
    counts.put((d) => (d ? { ...d, unread_notifications: x ? Math.max(0, d.unread_notifications - 1) : 0 } : d!));
    try { await send(x ? `/notifications/${x.id}/read` : "/notifications/read-all", { method: x ? "PATCH" : "POST" }); }
    catch (e) { say(why(e), "bad"); void list.reload(); void counts.reload(); }
  };
  const press = async (e: React.MouseEvent, x: Note, to: string | null) => {
    const rank = x.type === "rank_up" ? rankIn(x) : null;
    if (to || rank) setOpen(false);
    if (rank) onRank(rank);
    if (x.is_read) return;
    /* Leaving the page would cut the request off, so the page is left once it is through, or after a second */
    if (to?.startsWith("/") && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); await Promise.race([mark(x), new Promise((r) => setTimeout(r, 1000))]); location.href = to; }
    else void mark(x);
  };

  return (
    <div className="bell for-member" ref={root}>
      <button className="iconbtn" type="button" aria-expanded={open} aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} onClick={() => setOpen(!open)}>
        <Icon n="bell" />{unread > 0 && <span className="dot" aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}
      </button>
      {open && (
        <div className="bell__p" role="region" aria-label="Notifications">
          <div className="bell__h"><b>Notifications</b>{unread > 0 && <button type="button" disabled={busy} onClick={async () => { setBusy(true); await mark(null); setBusy(false); }}>Mark all read</button>}</div>
          {!notes && <p className="bell__0" role="status">{list.error ? why(list.error) : "Loading..."}</p>}
          {notes?.length === 0 && <p className="bell__0">No notifications yet</p>}
          {!!notes?.length && <ul>
            {notes.map((x) => {
              const to = where(x, who), [title, text] = words(x);
              const body = <>
                <Face x={x} />
                <span className="bell__t"><b>{title}</b>{text && <small>{text}</small>}<time dateTime={x.created_at}>{ago(x.created_at)}</time></span>
                {!x.is_read && <i><span className="sr">Unread</span></i>}
              </>;
              return <li key={x.id} className={x.is_read ? undefined : "is-new"}>{to ? <a href={to} onClick={(e) => void press(e, x, to)}>{body}</a> : <button type="button" onClick={(e) => void press(e, x, null)}>{body}</button>}</li>;
            })}
          </ul>}
        </div>
      )}
    </div>
  );
}