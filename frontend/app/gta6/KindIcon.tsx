import type { Kind } from "@/lib/gtaKinds";

/* A kind's mark: the same disc and glyph its pins carry, so the list doubles as the legend */
export const KindIcon = ({ k, done }: { k: Kind; done?: boolean }) => (
  <i className={`lmk${done ? " is-done" : ""}`} style={{ ["--c" as string]: k.c }} aria-hidden="true">
    <svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: done ? '<path d="M5 12.5l4.5 4.5L19 7.5"/>' : k.icon }} />
  </i>
);
