import type { ReactNode } from "react";

const PATHS: Record<string, ReactNode> = {
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  chev: <path d="m6 9 6 6 6-6" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  left: <path d="M19 12H5M11 6l-6 6 6 6" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3 7 7M17 17l1.7 1.7M18.7 5.3 17 7M7 17l-1.7 1.7" /></>,
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />,
  bell: <><path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9" /><path d="M10 20a2.2 2.2 0 0 0 4 0" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  dice: <><rect x="4" y="4" width="16" height="16" rx="3" /><circle cx="9" cy="9" r="1" fill="currentColor" /><circle cx="15" cy="15" r="1" fill="currentColor" /><circle cx="15" cy="9" r="1" fill="currentColor" /><circle cx="9" cy="15" r="1" fill="currentColor" /></>,
  home: <><path d="m3 11 9-7 9 7" /><path d="M5 10v10h14V10" /></>,
  pad: <><path d="M7 8h10a4 4 0 0 1 4 4v3a3 3 0 0 1-5.4 1.8L14.5 15h-5l-1.1 1.8A3 3 0 0 1 3 15v-3a4 4 0 0 1 4-4Z" /><path d="M8 11v3M6.5 12.5h3" /><circle cx="16" cy="12" r=".6" fill="currentColor" /></>,
  cal: <><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c1.5-3.5 4.3-5 7.5-5s6 1.5 7.5 5" /></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="m5 12.500 4.500 4.500L19 7.500" />,
  play: <path d="M8 5.500v13l10.500-6.500Z" fill="currentColor" />,
  share: <><circle cx="17.5" cy="5.5" r="2.5" /><circle cx="6.5" cy="12" r="2.5" /><circle cx="17.5" cy="18.5" r="2.5" /><path d="m8.700 10.700 6.600-3.900M8.700 13.300l6.600 3.900" /></>,
  news: <><rect x="3.500" y="5" width="17" height="14" rx="2" /><path d="M7.500 9h5M7.500 12h9M7.500 15h9" /></>,
  chevl: <path d="m15 6-6 6 6 6" />,
  chevr: <path d="m9 6 6 6-6 6" />,
  steam: <><circle cx="12" cy="12" r="9" /><circle cx="15" cy="10" r="2.5" /><circle cx="9" cy="15" r="1.8" /><path d="m13 11-3 3" /></>,
  ps: <><path d="M9 4v15l3.5 1.2V8.5c1.8.5 2.5 1.2 2.5 2.8 0 1.2-.8 1.7-2 1.3" /><path d="M12.5 16c3-1 6.5-1.3 7.5-.3s-.8 2-3 2.8l-4.500 1.500" /></>,
  xbox: <><circle cx="12" cy="12" r="9" /><path d="M6 6c3 1 5 3.5 6 5.500 1-2 3-4.500 6-5.500M5 18c1-3 4-6 7-8 3 2 6 5 7 8" /></>,
  gog: <><rect x="3.5" y="6" width="17" height="12" rx="3" /><path d="M9.5 10H7.800a1 1 0 0 0-1 1v2a1 1 0 0 0 1 1h1.700v-2M12 10h2a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-2Z" /></>,
  epic: <><path d="M6 3.500h12v13L12 20.500l-6-4Z" /><path d="M14.500 7.500h-5v7h5M9.500 11h4" /></>,
  cart: <><path d="M3.5 4.5h2l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h7.900a1.500 1.500 0 0 0 1.500-1.200L20 8H6.400" /><circle cx="9.500" cy="19.500" r="1.200" /><circle cx="17" cy="19.500" r="1.200" /></>,
  minus: <path d="M5 12h14" />,
  trash: <><path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l.900 12.500h9.200L17.500 7" /><path d="M10.500 11v5M13.500 11v5" /></>,
  truck: <><path d="M3 6.500h11v9.500H3zM14 10h3.500l3 3v3H14" /><circle cx="7" cy="17.500" r="1.700" /><circle cx="17" cy="17.500" r="1.700" /></>,
  shield: <><path d="M12 3.500 19 6v5.500c0 4.300-2.900 7.600-7 9-4.100-1.400-7-4.700-7-9V6Z" /><path d="m9 12 2.200 2.200L15.500 10" /></>,
  cash: <><rect x="3" y="6.500" width="18" height="11" rx="2" /><circle cx="12" cy="12" r="2.500" /><path d="M6.500 9.500v5M17.500 9.500v5" /></>,
  pin: <><path d="M12 21s-6.500-6-6.500-11a6.500 6.500 0 0 1 13 0c0 5-6.500 11-6.500 11Z" /><circle cx="12" cy="10" r="2.300" /></>,
  info: <><circle cx="12" cy="12" r="8.500" /><path d="M12 11v5.500M12 7.600v.200" /></>,
  discord: <><path d="M7 7c3-1.500 7-1.500 10 0 1.500 2.500 2.500 6 2.500 9-1.500 1.200-3 2-4.500 2l-1-1.800c-1.300.3-2.700.3-4 0L9 18c-1.500 0-3-.8-4.500-2 0-3 1-6.500 2.500-9Z" /><circle cx="9.500" cy="12.500" r="1.200" /><circle cx="14.500" cy="12.500" r="1.200" /></>,
};

export const Icon = ({ n }: { n: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[n]}</svg>
);

