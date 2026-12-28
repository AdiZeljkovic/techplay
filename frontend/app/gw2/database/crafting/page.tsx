import { redirect } from "next/navigation";

/* The database front is the crafting index: every reviewed item, searched instantly */
export default function Page() { redirect("/gw2/database"); }
