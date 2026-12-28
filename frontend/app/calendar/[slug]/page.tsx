import { permanentRedirect } from "next/navigation";
/* A release is its game: the countdown and the reminder live on the game's page now */
export default async function Release({ params }: { params: Promise<{ slug: string }> }) { permanentRedirect(`/games/${encodeURIComponent((await params).slug)}`); }