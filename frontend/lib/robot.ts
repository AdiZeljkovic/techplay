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

export function nobodyThere(): boolean {
    if (typeof navigator === "undefined") return false;
    if (navigator.webdriver) return true;

    const says = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform;

    return claimsDesktopChrome(navigator.userAgent) && !says;
}
