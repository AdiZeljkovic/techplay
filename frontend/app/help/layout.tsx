import type { ReactNode } from "react";
import { Host } from "./Host";

export default function HelpLayout({ children }: { children: ReactNode }) { return <>{children}<Host /></>; }
