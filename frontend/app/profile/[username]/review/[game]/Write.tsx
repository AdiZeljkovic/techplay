"use client";
import { useOwner } from "../../Frame";

/* Writing to whoever wrote the review; nobody writes to themselves. The header's chat answers to the address. */
export function Write({ to, name }: { to: string; name: string }) {
  if (useOwner(to)) return null;
  return <a className="pill for-member" href={`#chat=${encodeURIComponent(to)}`}>Message {name}<span className="disc" aria-hidden="true" /></a>;
}
