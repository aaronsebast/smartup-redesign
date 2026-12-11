/* Textbook library for each class, built from the chapter-wise syllabus
   (assets/data/syllabus.js) with links to the official textbook PDFs. */
import { esc, fmtDate, today } from "./util.js";

const B1 = "https://samagra.kite.kerala.gov.in/files/samagra-resource/uploads/tbookscmq";
const B2 = "https://samagra.kite.kerala.gov.in/files/samagra-resource/uploads2/tbookscmq";
const pdf = p => (p.startsWith("/eng/") ? B2 : B1) + encodeURI(p);

/* Official SCERT (Kerala) textbook PDFs published on Samagra, by class · book · part */
const KERALA = {
  "8|Mathematics": ["/eng/8/3/Maths English_1750268362239_233679470.pdf", "/eng/8/3/MathsEnglish_1760779912800_558061198.pdf"],
  "8|Basic Science": ["/eng/8/14/Basic Science English_1754055409927_167372006.pdf", "/eng/8/14/BasicScienceEnglish_1760779762221_808062151.pdf"],
  "8|Social Science": ["/eng/8/15/Social Science English_1750269107738_290267374.pdf", "/eng/8/15/SocialScienceEnglish_1762233580752_878746854.pdf"],
  "9|Physics": ["/Class 9/Physics_Eng_part_1/Physics_Eng_part_1.pdf", "/PARTII/06_PHYSICS-IX(E)_PART_II.pdf"],
  "9|Chemistry": ["/Class 9/Chemistry_9_E_Vol_1/Chemistry_9_E_Vol_1.pdf", "/PARTII/10_Chemistry_ IX(E)_VOL-2.pdf"],
  "9|Biology": ["/Class 9/Biology_9_E_Part_1/Biology_9_E_Part_1.pdf", "/PARTII/14_BIOLOGY (E)_9_Vol-2.pdf"],
  "9|Mathematics": ["/Class 9/Maths_09_Eng_Part_01/Maths_09_Eng_Part_01.pdf", "/PARTII/26_MATHS(E)_Vol-2.pdf"],
  "10|Physics": ["/eng/10/1/Physics_1744290831168_146146023.pdf", "/eng/10/1/Physics -2_1760768373272_425937721.pdf"],
  "10|Chemistry": ["/eng/10/2/Chemistry_1744349699750_895630016.pdf", "/eng/10/2/Chemistry -2_1760767939403_130644948.pdf"],
  "10|Biology": ["/eng/10/4/Biology_1744290909995_925880328.pdf", "/eng/10/4/Biology -2_1760767396803_208104835.pdf"],
  "10|Mathematics": ["/eng/10/3/Maths_1744351845529_383241126.pdf", "/eng/10/3/Maths_1760768299359_59734464.pdf"],
  "10|Social Science I": ["/eng/10/27/Social Science 1_1744353943105_196096560.pdf", "/eng/10/27/Social Science - Part-2_1760768692804_485187545.pdf"],
  "10|Social Science II": ["/eng/10/28/Social Science 2_1744354306403_500721457.pdf", "/eng/10/28/Social Science - Part-2_1760768769595_810435398.pdf"],
  "11|Physics": ["/eng/11/1/Physics_1765009532929_656948014.pdf", "/eng/11/1/Physics_1765009789921_583812029.pdf"],
  "11|Computer Science": ["/eng/11/33/Computer Science_1782381216210_558180826.pdf"]
};
const SAMAGRA = "https://samagra.kite.kerala.gov.in/#/textbook/page";
const NCERT = "https://ncert.nic.in/textbook.php";

let books = null;
function all() { return (books ||= (window.SU_SYLLABUS?.books || [])); }

/** Library for a class: [{ subject, books:[{ title, pub, status, parts:[{label, url, official, chapters:[{n, name, id}]}] }] }] */
export function library(batch) {
  if (!batch) return [];
  return Object.entries(batch.subjects).map(([subject, titles]) => {
    const list = titles.map(title => {
      const b = all().find(x => x.b === batch.board && x.c === batch.cls && x.t === title && (!batch.stream || !x.s || x.s === batch.stream));
      if (!b) return null;
      const links = batch.board === "kerala" ? KERALA[`${batch.cls}|${title}`] || [] : [];
      let n = 0;
      return {
        title, pub: b.pub, status: b.st,
        parts: b.parts.map(([label, chapters], i) => ({
          label,
          url: links[i] ? pdf(links[i]) : batch.board === "kerala" ? SAMAGRA : NCERT,
          official: !!links[i],
          chapters: chapters.map(name => ({ n: ++n, name, id: `${batch.id}|${subject}|${name}` }))
        }))
      };
    }).filter(Boolean);
    return { subject, books: list };
  });
}
export function chaptersOf(batch, subject) {
  const lib = library(batch).find(x => x.subject === subject);
  return lib ? lib.books.flatMap(b => b.parts.flatMap(p => p.chapters.map(c => ({ ...c, book: b.title, part: p.label })))) : [];
}
export function countChapters(batch) { return library(batch).reduce((a, s) => a + s.books.reduce((x, b) => x + b.parts.reduce((y, p) => y + p.chapters.length, 0), 0), 0); }

/** A printable, downloadable chapter study sheet (HTML) for students and parents. */
export function chapterSheet(batch, subject, ch, uploads = [], teacher = "") {
  const all = chaptersOf(batch, subject);
  const i = all.findIndex(c => c.name === ch.name);
  const prev = all[i - 1], next = all[i + 1];
  const rows = uploads.map(u => `<li>${esc(u.title)} <small>(${fmtDate(new Date(u.at).toISOString())})</small></li>`).join("") || "<li>No class notes uploaded yet — check the portal after class.</li>";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(ch.name)} — ${esc(subject)} study sheet</title>
<style>body{font:15px/1.6 system-ui,Segoe UI,sans-serif;color:#17121f;max-width:760px;margin:32px auto;padding:0 20px}h1{font-size:26px;margin:4px 0 2px}h2{font-size:16px;margin:26px 0 8px;color:#5f2ea8;text-transform:uppercase;letter-spacing:.06em}.k{color:#5f2ea8;font-weight:700;letter-spacing:.1em;font-size:12px}.m{color:#5c5370}table{border-collapse:collapse;width:100%}td,th{border:1px solid #e3dcef;padding:8px 10px;text-align:left}th{background:#f4effb}li{margin:4px 0}.box{border:1px dashed #c8b8e6;border-radius:10px;padding:12px 16px;min-height:90px}footer{margin-top:40px;font-size:12px;color:#7a7090}</style></head><body>
<div class="k">SMART UP · ${esc(batch.name.toUpperCase())}</div>
<h1>Chapter ${ch.n}: ${esc(ch.name)}</h1>
<div class="m">${esc(subject)} · ${esc(ch.book)} · ${esc(ch.part)}${teacher ? " · Teacher: " + esc(teacher) : ""}</div>
<h2>Where this chapter fits</h2>
<table><tr><th>Before</th><th>This chapter</th><th>Next</th></tr><tr><td>${prev ? esc(prev.name) : "—"}</td><td><b>${esc(ch.name)}</b></td><td>${next ? esc(next.name) : "—"}</td></tr></table>
<h2>Study plan</h2>
<ol><li>Read the chapter once in the textbook and mark every new term.</li><li>Re-do every worked example without looking at the solution.</li><li>Finish all in-text questions and end-of-chapter exercises.</li><li>Note your doubts below and ask your teacher in the portal (Help from teachers).</li><li>Revise with the class notes listed here, then take a 20-minute self-test.</li></ol>
<h2>Class notes &amp; uploads in the portal</h2><ul>${rows}</ul>
<h2>Self-check</h2>
<table><tr><th>I can…</th><th style="width:120px">Not yet / OK / Confident</th></tr><tr><td>Explain the key ideas of this chapter in my own words</td><td></td></tr><tr><td>Solve the textbook exercises without help</td><td></td></tr><tr><td>Answer previous exam questions on this chapter</td><td></td></tr></table>
<h2>My doubts</h2><div class="box"></div>
<footer>Generated by the Smart Up portal on ${fmtDate(today())}. Chapter list follows the ${batch.board === "kerala" ? "SCERT Kerala" : "NCERT (CBSE)"} textbook for ${window.SU_SYLLABUS?.year || ""}.</footer>
</body></html>`;
}
