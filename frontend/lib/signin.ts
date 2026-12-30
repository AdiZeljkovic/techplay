/* What a sign-in with Google or Discord came back with, or a confirmation link that could not be honoured. The address carries a
   code and the words are here: a page that prints whatever its address says is a page anybody can write on, and the sign-in page
   asks for a password. */
const NAMES: Record<string, string> = { discord: "Discord", google: "Google" };

export function signinSays(code: string, by?: string | null, settings = false) {
  const who = NAMES[by ?? ""] ?? "The other service", again = settings ? "Press Connect again." : "Please try again.";
  switch (code) {
    case "oauth_expired": return `That took too long. ${again}`;
    case "oauth_cancelled": return settings ? "Nothing was connected. You can do it any time." : "You cancelled that sign-in. Try again, or use your email and password.";
    case "oauth_email_missing": return `${who} did not share an email address with us. Add one there, or sign in with your password.`;
    case "oauth_email_unverified": return `${who} has not confirmed your email address yet. Confirm it there first, then try again.`;
    case "oauth_email_taken": return `There is already an account with that address. Sign in with your password, then connect ${who} in Settings.`;
    case "oauth_account_taken": return `That ${who} account is already connected to another TechPlay account.`;
    case "verify_link": return "That confirmation link is no longer valid. Sign in and you can send yourself a new one.";
    default: return `${settings ? "Connecting it" : "That sign-in"} did not work. ${again}`;
  }
}
