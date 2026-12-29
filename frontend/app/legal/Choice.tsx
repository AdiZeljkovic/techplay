"use client";
import { useState } from "react";

/* Opens Google's own consent message again (AdSense, Privacy & messaging; the API is Funding Choices'). The message exists only
   where the law asks for one and only on the live domain, so when nothing opens the page says why instead of doing nothing. */
type Fc = { callbackQueue: unknown[]; showRevocationMessage?: () => void };
export function Choice() {
  const [quiet, setQuiet] = useState(false);
  const open = () => {
    const w = window as unknown as { googlefc?: Fc };
    const fc = (w.googlefc = w.googlefc ?? { callbackQueue: [] });
    fc.callbackQueue = fc.callbackQueue ?? [];
    fc.callbackQueue.push({ CONSENT_API_READY: () => w.googlefc?.showRevocationMessage?.() });
    setTimeout(() => setQuiet(true), 2500);
  };
  return (
    <div className="cpg__choice">
      <button type="button" className="btn" onClick={open}>Change my cookie choice</button>
      <p role="status">{quiet && "Nothing opened? Then no choice message applies where you are, or an ad blocker is stopping it. You can still delete cookies in your browser."}</p>
    </div>
  );
}
