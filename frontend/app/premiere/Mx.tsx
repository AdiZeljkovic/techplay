"use client";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

export type MxRow = { label: string; href: string; sub?: string };

/* One menu: an index with one cursor on the left, and beside it what the cursor points at.
   The cursor rests on the first line and follows the pointer and the keyboard. panes holds one pane per row, or a single pane
   when the rest of the menu does not depend on the row. aside is a short list of plain links under the index.
   The stage keeps the height of the tallest pane it has shown, so the folder never shrinks under the pointer. */
export function Mx({ kind, rows, panes, aside }: { kind: string; rows: MxRow[]; panes: ReactNode[]; aside?: ReactNode }) {
  const [at, setAt] = useState(0);
  const stage = useRef<HTMLDivElement>(null), tall = useRef(0);
  const go = (i: number) => { tall.current = Math.max(tall.current, stage.current?.offsetHeight ?? 0); setAt(i); };
  useLayoutEffect(() => { if (stage.current && tall.current) stage.current.style.minHeight = `${tall.current}px`; }, [at]);
  return (
    <div className={`mx mx--${kind}`}>
      <div className="mx__a">
        <ul className="mx__list">
          {rows.map((r, i) => (
            <li key={r.href}>
              <a href={r.href} className={i === at ? "mx__row is-on" : "mx__row"} onMouseEnter={() => go(i)} onFocus={() => go(i)}>
                <span className="mx__t"><b>{r.label}</b>{r.sub && <small>{r.sub}</small>}</span>
                <span className="disc" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
        {aside}
      </div>
      <div className="mx__stage" ref={stage}>{panes[Math.min(at, panes.length - 1)]}</div>
    </div>
  );
}
