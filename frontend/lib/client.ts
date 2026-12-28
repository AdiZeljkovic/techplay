"use client";
import { useCallback, useEffect, useState } from "react";

/* Everything a member does goes through here: their token, the CSRF cookie Laravel asks for on a write, one message when a
   session ends, and what a write earned. The keys (token, user) are the live site's, so a member stays signed in. */
export const API = (process.env.NEXT_PUBLIC_API_URL || "https://api-beta.techplay.gg/api/v1").replace(/\/+$/, "");
const ROOT = API.replace(/\/api\/v\d+$/, "");

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly errors: Record<string, string[]> = {}, readonly body: any = null) { super(message); this.name = "ApiError"; }
  /* the first message for a form field */
  of(field: string) { return this.errors[field]?.[0]; }
}

export const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private window */ } },
  del: (k: string) => { try { localStorage.removeItem(k); } catch { /* private window */ } },
};

/* A line in the corner. Session draws it. */
export const say = (text: string, kind: "ok" | "bad" = "ok") => dispatchEvent(new CustomEvent("tp:say", { detail: { text, kind } }));

let csrf: Promise<void> | null = null;
const cookie = () => (csrf ??= fetch(`${ROOT}/sanctum/csrf-cookie`, { credentials: "include" }).then(() => undefined, () => { csrf = null; }));
const xsrf = () => { const m = /(?:^|; )XSRF-TOKEN=([^;]+)/.exec(document.cookie); return m ? decodeURIComponent(m[1]) : null; };

type Opt = { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown; signal?: AbortSignal; quiet?: boolean };

/* The raw answer, as the endpoint shapes it. Throws ApiError. A FormData body goes as it is (uploads). */
export async function send<T = any>(path: string, { method = "GET", body, signal, quiet }: Opt = {}, again = false): Promise<T> {
  const token = store.get("token"), form = body instanceof FormData, write = method !== "GET";
  if (write) await cookie();
  const x = write ? xsrf() : null;
  let res: Response;
  try {
    res = await fetch(API + path, {
      method, signal, credentials: "include", cache: "no-store",
      headers: { Accept: "application/json", ...(body !== undefined && !form ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(x ? { "X-XSRF-TOKEN": x } : {}) },
      body: body === undefined ? undefined : form ? (body as FormData) : JSON.stringify(body),
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError("No connection to TechPlay. Check your internet and try again.", 0);
  }
  if (res.status === 419 && !again) { csrf = null; return send(path, { method, body, signal, quiet }, true); }
  const json = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    /* A 401 with a token in hand means the token is gone. A guest who gets one is simply a guest. */
    if (res.status === 401 && token && !path.startsWith("/auth/login")) {
      store.del("token"); store.del("user"); store.del("tp_me");
      dispatchEvent(new Event("techplay:session-expired"));
      if (!quiet) say("Your session ended. Sign in again.", "bad");
    }
    throw new ApiError(json?.message ?? (res.status === 429 ? "Too many tries. Wait a moment." : "That didn't work. Try again."), res.status, json?.errors ?? {}, json);
  }
  if (json?.rewards && typeof json.rewards === "object") dispatchEvent(new CustomEvent("tp:rewards", { detail: json.rewards }));
  return json as T;
}

/* The words to show for a failed write: the field's own message first */
export const why = (e: unknown) => (e instanceof ApiError ? Object.values(e.errors)[0]?.[0] ?? e.message : "That didn't work. Try again.");

/* A read that needs the member. path null: do not ask yet. Same path in two places asks once. */
type Slot = { data: any; error: ApiError | null; at: number; run: Promise<void> | null; subs: Set<() => void> };
const slots = new Map<string, Slot>();
const slot = (k: string) => { let s = slots.get(k); if (!s) slots.set(k, (s = { data: undefined, error: null, at: 0, run: null, subs: new Set() })); return s; };
function pull(path: string) {
  const s = slot(path);
  return (s.run ??= send(path, { quiet: true }).then((d) => { s.data = d; s.error = null; }, (e) => { s.error = e instanceof ApiError ? e : new ApiError("That didn't load.", 0); }).then(() => { s.at = Date.now(); s.run = null; s.subs.forEach((f) => f()); }));
}
export function useApi<T = any>(path: string | null, { every = 0, fresh = 5000 }: { every?: number; fresh?: number } = {}) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!path) return;
    const s = slot(path), f = () => tick((n) => n + 1);
    s.subs.add(f);
    if (Date.now() - s.at > fresh) void pull(path); else f();
    /* a hidden tab does not keep asking */
    const t = every ? setInterval(() => { if (!document.hidden) void pull(path); }, every) : undefined;
    return () => { s.subs.delete(f); clearInterval(t); };
  }, [path, every, fresh]);
  const s = path ? slots.get(path) : undefined;
  const reload = useCallback(() => (path ? pull(path) : Promise.resolve()), [path]);
  /* put what a write already told us, without asking again */
  const put = useCallback((next: T | ((d: T | undefined) => T)) => { if (!path) return; const x = slot(path); x.data = typeof next === "function" ? (next as (d: T | undefined) => T)(x.data) : next; x.at = Date.now(); x.subs.forEach((f) => f()); }, [path]);
  return { data: s?.data as T | undefined, error: s?.error ?? null, loading: !!path && s?.data === undefined && !s?.error, reload, put };
}
/* Forget private reads when the member changes */
export const forget = () => { slots.forEach((s) => { s.data = undefined; s.error = null; s.at = 0; s.subs.forEach((f) => f()); }); };
/* Ask again for every read whose path starts so, after a write that changes them */
export const refresh = (prefix: string) => Promise.all([...slots.keys()].filter((k) => k.startsWith(prefix) && slots.get(k)!.subs.size).map(pull));
