"use client";
import { useEffect, useRef, useState } from "react";
import type Echo from "laravel-echo";
import { API, store } from "./client";

/* The live line to Reverb, over which the server says that a chat message has arrived.
   It is opened only while something listens (the chat card), and its libraries are loaded only then, so a page nobody chats on
   carries neither. Where there is no Reverb (no key in the environment, or a server that broadcasts nowhere) getEcho answers
   null and useLive stays false: whoever listens asks the API on a timer instead. */
type Line = Echo<"reverb">;
let line: Promise<Line | null> | null = null, bearer: string | null = null, users = 0;

export function getEcho(): Promise<Line | null> {
  const token = store.get("token"), key = process.env.NEXT_PUBLIC_REVERB_APP_KEY, host = process.env.NEXT_PUBLIC_REVERB_HOST;
  if (!token || !key || !host) return Promise.resolve(null);
  /* The token is captured when the line is made, so another member needs another line */
  if (line && bearer !== token) disconnectEcho();
  bearer = token;
  return (line ??= (async () => {
    try {
      const [{ default: E }, { default: Pusher }] = await Promise.all([import("laravel-echo"), import("pusher-js")]);
      (window as unknown as { Pusher: typeof Pusher }).Pusher = Pusher;
      const tls = (process.env.NEXT_PUBLIC_REVERB_SCHEME || "https") === "https";
      /* Over TLS the port is 443 and nothing else: nginx carries /app to Reverb there, and Cloudflare serves 8080 as plain HTTP, so
         a wss:// handshake on it never completes. The variable has a say only on a developer's own machine. */
      const port = tls ? 443 : Number(process.env.NEXT_PUBLIC_REVERB_PORT) || 8080;
      return new E({
        broadcaster: "reverb", key, wsHost: host, wsPort: port, wssPort: port, forceTLS: tls, enabledTransports: ["ws", "wss"],
        /* Broadcast::routes() registers it at the root, not under the API version */
        authEndpoint: `${API.replace(/\/api\/v\d+$/, "")}/broadcasting/auth`, auth: { headers: { Authorization: `Bearer ${token}` } },
      });
    } catch { line = null; return null; }
  })());
}

export function disconnectEcho() {
  void line?.then((e) => { try { e?.disconnect(); } catch { /* already gone */ } });
  line = null; bearer = null;
}

/* Listen on a private channel. True while the channel is really open: the socket is up and the server let this member in */
export function useLive<T = any>(channel: string | null, event: string, run: (d: T) => void) {
  const [on, setOn] = useState(false), f = useRef(run);
  useEffect(() => { f.current = run; });
  useEffect(() => {
    if (!channel) return;
    let gone = false, off = () => {};
    users++;
    void getEcho().then((e) => {
      if (!e || gone) return;
      const hear = (d: T) => f.current(d), net = e.connector.pusher.connection, state = () => { if (net.state !== "connected") setOn(false); };
      e.private(channel).listen(`.${event}`, hear).subscribed(() => { if (!gone) setOn(true); });
      net.bind("state_change", state);
      off = () => { net.unbind("state_change", state); e.leave(channel); };
    });
    return () => { gone = true; off(); setOn(false); if (--users === 0) disconnectEcho(); };
  }, [channel, event]);
  return on;
}