// Reads the live legal pages' source (read only) and writes their text, word for word, to app/legal/docs.json.
// Each document becomes its cover (title, description, last updated, key points) and its numbered sections.
import { readFileSync, writeFileSync } from "node:fs";

const SRC = "E:/Projekti/TechPlay/frontend/app";
const prop = (s, k) => (s.match(new RegExp(`${k}="([^"]*)"`)) ?? [])[1] ?? null;
const clean = (h) => h
  .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
  .replace(/\{"\s*"\}/g, " ")
  .replace(/\{'\s*'\}/g, " ")
  .replace(/className=/g, "class=")
  .replace(/\s+/g, " ")
  .replace(/>\s+</g, "><")
  .replace(/\s+<\/(p|li|h2|h3|strong|a|em)>/g, "</$1>")
  .trim();

function doc(id, file) {
  const s = readFileSync(`${SRC}/${id}/${file}`, "utf8");
  const open = s.indexOf("<LegalLayout"), start = s.indexOf(">", s.indexOf("lastUpdated", open)) + 1, end = s.lastIndexOf("</LegalLayout>");
  const head = s.slice(open, start);
  if (/[{}]/.test(s.slice(start, end).replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/\{"\s*"\}/g, ""))) throw new Error(`${id}: an expression in the body, extract it by hand`);
  const body = clean(s.slice(start, end));
  const points = [...s.matchAll(/\{\s*icon:\s*\w+,\s*text:\s*"([^"]+)"\s*\}/g)].map((m) => m[1]);
  const parts = body.split(/(?=<h2>)/).filter((p) => p.startsWith("<h2>"));
  const sections = parts.map((p) => {
    const title = p.match(/<h2>([\s\S]*?)<\/h2>/)[1].replace(/<[^>]+>/g, "");
    const m = title.match(/^(\d+)\.\s*(.*)$/);
    return { n: m ? m[1] : null, title: (m ? m[2] : title).replace(/&amp;/g, "&").replace(/&apos;/g, "’"), html: p.replace(/<h2>[\s\S]*?<\/h2>/, "") };
  });
  return { id, title: prop(head, "title"), description: prop(head, "description"), updated: prop(head, "lastUpdated"), points, sections };
}

const out = [doc("privacy", "PrivacyClient.tsx"), doc("terms", "TermsClient.tsx"), doc("cookies", "CookiesClient.tsx")];
writeFileSync("app/legal/docs.json", JSON.stringify(out, null, 1));
for (const d of out) console.log(d.id, d.title, d.updated, d.points.length, "points", d.sections.length, "sections");
