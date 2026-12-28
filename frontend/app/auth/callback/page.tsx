import { Suspense } from "react";
import "../../premiere/premiere.css";
import { Session } from "@/components/Session";
import { Land } from "./Land";

export const metadata = { title: "Signing you in", robots: { index: false, follow: false } };
/* Where Google, Discord and Battle.net send a member back to, with a token or with a reason */
export default function Callback() { return <Session><main className="P lost"><Suspense><Land /></Suspense></main></Session>; }