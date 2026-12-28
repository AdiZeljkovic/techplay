import { ago, clean } from "./format";
import { rankTitle } from "./ranks";

/* A comment as components/Thread.tsx draws it, read from either API: CommentResource (GET /comments/{type}/{id}, and the comments an
   article carries) or a list's own (GET /game-lists/{id}/comments). Used on the server for the first render and in the browser after. */
export type Note = { id: number | string; who: string; username?: string; avatar?: string | null; rank?: string; staff?: boolean; when: string; text: string; score?: number; vote?: "up" | "down" | null; held?: boolean; replies?: Note[] };

/* A comment keeps the line breaks it was written with */
const lines = (t: unknown) => String(t ?? "").split(/\r?\n/).map(clean).join("\n").trim();
export const noteOf = (c: any): Note => ({
  id: c.id, who: clean(c.user?.display_name || c.user?.name || c.user?.username || "Member"), username: c.user?.username ?? undefined, avatar: c.user?.avatar_url ?? null,
  rank: rankTitle(c.user?.rank?.name), staff: c.user?.is_staff === true, when: ago(c.created_at), text: lines(c.content ?? c.body),
  score: Number(c.score ?? 0), vote: c.user_vote ?? null, held: c.is_pending === true, replies: ((c.replies ?? []) as any[]).map(noteOf),
});
