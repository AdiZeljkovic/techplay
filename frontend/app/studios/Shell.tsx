import "../premiere/premiere.css";
import "../premiere/head.css";
import "../_story/article.css";
import "../_section/hub.css";
import "../latest/feed.css";
import "../games/games.css";
import "../games/game.css";
import "../calendar/calendar.css";
import "../calendar/road.css";
import "./studios.css";
import type { ReactNode } from "react";
import { Foot } from "../premiere/Foot";
import { menusX } from "../premiere/MenusX";
import { Session } from "@/components/Session";
import { Header } from "@/components/Header";
import { SearchDialog } from "@/components/SearchDialog";
import { TabBar } from "@/components/Chrome";
import { getPremiere, PNAV } from "@/lib/premiere";
import { PeekHost } from "../games/Game";
import { Solid } from "./Bits";

/* wide: the header and footer as wide as the front page's sections, for pages whose own content is that wide */
export async function Shell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  const d = await getPremiere();
  return (
    <Session>
      <div className="P gdb">
        <a className="skip" href="#main">Skip to content</a>
        <Header wide={wide} nav={PNAV} panels={menusX(d)} />
        <Solid />
        <PeekHost>{children}</PeekHost>
        <Foot wide={wide} />
        <TabBar on="none" />
        <SearchDialog />
      </div>
    </Session>
  );
}
