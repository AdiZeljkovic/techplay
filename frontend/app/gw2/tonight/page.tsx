import { redirect } from "next/navigation";

/* Tonight is the GW2 Advisor's own front screen, so its old address opens it */
export default function Page() { redirect("/gw2"); }
