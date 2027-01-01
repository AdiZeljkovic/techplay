/**
 * A browser with nobody in front of it.
 *
 * On 31 Dec 2026 some 39,000 "readers" in twelve hours each opened one page of the catalogue from an address of its own, and
 * the pages asked AdSense for ads: 4,006 of the 4,559 pages its crawler read that day were theirs. Ads shown to nobody are
 * invalid traffic, and the account answers for them.
 *
 * What gives them away is a desktop Chrome that does not say what system it runs on. Every Chromium since version 90 says it
 * (navigator.userAgentData, and `uap` in a Google Analytics hit); a driven one whose user agent was overwritten leaves it empty.
 * In the fortnight before, 3,367 visits had none and 3,362 of them were one and the same browser. Firefox and Safari have no
 * such field and make no claim to be Chrome, so they are never asked.
 */
export const claimsDesktopChrome = (ua: string) => /Chrome\/\d/.test(ua) && !/Android|Mobile/.test(ua);

/**
 * The second kind, which fills in every field correctly and still is nobody.
 *
 * 110 to 160 an hour around the clock, New Year's night included, from some twenty countries and all in American English: one
 * Windows, one 1920x1080 screen, and a Chrome of version 145 to 154 when the one people have is 159. In the fifteen days to
 * 1 Jan 2027 there were 9,110 of them. None came from a search engine or any other site, none came back, and one opened a page
 * that has to do with an account.
 *
 * All of it has to hold at once, and a person who does match loses an advertisement and a line in a report, never the page.
 * The version is a fixed number on purpose: Chrome updates itself, so fewer people match it every week. If the fleet is
 * updated, this stops catching it, and the hourly count in System > Analytics is where that shows.
 */
export const FLEET_LAST_CHROME = 154;

export function oneOfTheFleet(seen: { ua: string; platform: string; screen: string; language: string }): boolean {
    const version = Number(/Chrome\/(\d+)/.exec(seen.ua)?.[1] ?? Infinity);

    return version <= FLEET_LAST_CHROME
        && claimsDesktopChrome(seen.ua) && !/Edg\/|OPR\//.test(seen.ua)
        && seen.platform === "Windows"
        && seen.screen === "1920x1080"
        && seen.language.toLowerCase() === "en-us";
}

export function nobodyThere(): boolean {
    if (typeof navigator === "undefined") return false;
    if (navigator.webdriver) return true;

    const ua = navigator.userAgent;
    const says = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform;

    return (claimsDesktopChrome(ua) && !says)
        || oneOfTheFleet({ ua, platform: says ?? "", screen: `${window.screen.width}x${window.screen.height}`, language: navigator.language ?? "" });
}
