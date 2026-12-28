"use client";
import "./owl3d.css";
import { useEffect, useRef, useState } from "react";
import { rankColor, rankOf } from "@/lib/ranks";
import { mountOwl } from "@/components/owlStage";

/* The rank's owl in real 3D, to turn in your hands. Nothing is fetched until it opens (components/owlStage).
   Drag turns it, the wheel or a pinch zooms, Esc closes. */
export function Owl3D({ name, onClose }: { name: string; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), stage = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const r = rankOf(name), color = rankColor(name);

  useEffect(() => { const d = box.current; if (d && !d.open) d.showModal(); }, []);
  useEffect(() => {
    const host = stage.current; if (!host) return;
    return mountOwl(host, name, { onReady: () => setState("ready"), onFail: () => setState("failed") });
  }, [name]);

  return (
    <dialog ref={box} className="o3" aria-labelledby="o3-h" onClose={onClose} onClick={(e) => { if (e.target === box.current) box.current?.close(); }} style={{ ["--era" as string]: color }}>
      <div className="o3__in">
        <header className="o3__hd"><p>{r.era} era, rank {r.step + 1} of 20</p><h2 id="o3-h">{r.title}</h2></header>
        <div className="o3__stage" ref={stage} aria-label={`${r.title}, the owl in 3D. Drag to turn it.`} role="img">
          {state === "loading" && <p className="o3__msg" role="status">Bringing the owl in…</p>}
          {state === "failed" && <p className="o3__msg" role="alert">The 3D owl did not load. The rank picture still stands.</p>}
        </div>
        <footer className="o3__ft"><span>Drag to turn it, scroll or pinch to zoom</span><button type="button" className="o3__x" onClick={() => box.current?.close()}>Close<kbd className="kb">Esc</kbd></button></footer>
      </div>
    </dialog>
  );
}
