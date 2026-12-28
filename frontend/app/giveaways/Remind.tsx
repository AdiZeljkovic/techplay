"use client";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui";

/* Prototype only, and a proposal: the portal has no reminder for the next giveaway. Kept in this browser. */
const KEY = "techplay.giftbell";
export function Remind() {
  const [on, setOn] = useState(false);
  useEffect(() => { setOn(localStorage.getItem(KEY) === "1"); }, []);
  const flip = () => setOn((x) => { try { localStorage.setItem(KEY, x ? "0" : "1"); } catch { /* private mode */ } return !x; });
  return <button className={`gvw__b${on ? " is-on" : ""}`} type="button" aria-pressed={on} onClick={flip}><span><Icon n={on ? "check" : "bell"} /></span>{on ? "We will tell you" : "Tell me when one opens"}</button>;
}
