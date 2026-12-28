/* What the chat endpoints answer (ChatController, ChatService), and the few words the chat makes of it */
export type Who = { id: number; username: string; avatar_url: string | null; display_name?: string | null };
export type Friend = Who & { online: boolean; game: string | null; game_slug: string | null };
export type Conv = {
  id: number; type: "direct" | "group"; name: string; partner: Who | null; members: Who[]; members_count: number; unread: number;
  last_message: { body: string; sender: string | null; is_mine: boolean; created_at: string } | null;
};
export type Msg = { id: number; body: string; attachment_url: string | null; created_at: string; is_mine: boolean; sender: Who | null; reactions: { emoji: string; count: number; mine: boolean }[] };
export type Page = { messages: Msg[]; has_more: boolean; members: (Who & { role: string | null; online: boolean })[]; emoji: string[] };
/* A request's id is its sender's id: that is what accept and decline are asked with */
export type Hub = { friends: Friend[]; requests: { id: number; created_at: string; user: Who }[]; blocked: Who[]; suggestions: (Who & { mutual_friends: number })[]; sent: number[] };
/* GET /user/notifications/counts: the numbers in the header. rank_up is a fresh rank nobody has seen the screen of yet */
export type Counts = { unread_messages: number; pending_requests: number; unread_notifications: number; rank_up: { id: string; rank: string | null } | null };
export const COUNTS = "/user/notifications/counts";

export const nameOf = (w?: Who | null) => w?.display_name || w?.username || "Someone";

/* The server stores what people type with its HTML escaped. It is drawn as text here, so the marks are put back: "don't", not "don&apos;t" */
const MARK: Record<string, string> = { "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'", "&#039;": "'", "&#39;": "'", "&amp;": "&" };
export const plain = (t?: string | null) => (t ?? "").replace(/&(?:lt|gt|quot|apos|amp|#0?39);/g, (m) => MARK[m]);

/* Times are the reader's own clock: the chat is only ever drawn in their browser */
export const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
export function dayOf(iso: string) {
  const d = new Date(iso), now = new Date(), y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" as const }) });
}
export const when = (iso: string) => { const d = dayOf(iso); return d === "Today" ? clock(iso) : d; };