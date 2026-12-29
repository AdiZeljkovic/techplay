/* A month has an address people can type and search for: "2027-01" is /calendar/january-2027 */
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
export const monthPath = (key: string) => `/calendar/${MONTHS[Number(key.slice(5)) - 1]}-${key.slice(0, 4)}`;
export function monthKey(slug: string) {
  const m = /^([a-z]+)-(\d{4})$/.exec(slug), n = m ? MONTHS.indexOf(m[1]) + 1 : 0;
  return m && n && Number(m[2]) >= 1970 && Number(m[2]) <= new Date().getFullYear() + 10 ? `${m[2]}-${String(n).padStart(2, "0")}` : "";
}
