import icons from "@/lib/icons.json";

export type IcName = keyof typeof icons;

/* Drawn on a 32 grid, shown at 32 so every edge stays sharp. Source: scripts/icons.py */
export const Ic = ({ n, s = 32 }: { n: IcName; s?: number }) => (
  <svg className="ic" width={s} height={s} viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: icons[n] }} />
);
