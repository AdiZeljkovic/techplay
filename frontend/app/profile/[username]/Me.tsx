"use client";
import { useEffect } from "react";
import { Members } from "@/components/Session";
import { useViewer } from "./Frame";

/* /profile/me is whoever is signed in. Links in mails and old bookmarks use it. */
function Go() {
  const who = useViewer();
  useEffect(() => { if (who) location.replace(`/profile/${encodeURIComponent(who)}${location.search}`); }, [who]);
  return null;
}
export const Me = () => <main id="main" className="sv gm pv" style={{ minHeight: "70svh", ["--amb" as string]: "hsl(262 34% 22%)" }}><Members title="Sign in to see your profile" text="Your collection, your rank and your trophies are behind it."><Go /></Members></main>;
