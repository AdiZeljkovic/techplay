"use client";
import { useSession } from "@/components/Session";
import { useApi } from "@/lib/client";
import { profilePath, type Shelf } from "@/lib/profile";
import type { Art } from "./art";
import { LiveCtx, useOwner } from "./Frame";
import { Game } from "./Game";
import { Locked } from "./Locked";
import { DisplayAd } from "@/components/ads/AdSense";

/* What the server read for everyone. Empty for a friends-only profile: a stranger is not told. */
export type Seed = { first?: Shelf; recent?: Shelf; top?: Shelf; goals?: any[]; journal?: any; ratings?: any; ach?: any; steam?: any };
export type Props = { pub: any; start: string; status: string; art: Art; seed: Seed };

/* One profile, whoever opens it. A member asks again with their own token: the answer says what stands between the two, opens a
   friends-only profile to its owner and their friends, and gives the owner today's numbers instead of a cached page. Every part
   below then reads for itself when it must (LiveCtx), and uses the server's copy when that is the same thing. */
export function Profile(x: Props) {
  const { pub } = x, { user, ready } = useSession(), own = useOwner(pub.user.username);
  const mine = useApi<any>(ready && user === "member" ? profilePath(pub.user.username) : null), p = mine.data?.user ? mine.data : pub;
  if (p.can_view === false) return <Locked p={p} wait={!ready || mine.loading} />;
  return <LiveCtx.Provider value={own || pub.can_view === false}><Game {...x} p={p} />{!own && <aside className="wrap ad adb adb--end" aria-label="Advertisement"><DisplayAd /></aside>}</LiveCtx.Provider>;
}
