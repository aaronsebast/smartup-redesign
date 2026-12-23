/* Smart Up AI — progress insights for one student.
   Reads published marks (and the chapters each unit test covered) and turns them into plain-language
   findings: overall level, trend, consistency, subject and chapter strengths, class position and a
   short study plan. Pure functions over the student's own records; nothing leaves the browser. */
import * as D from "./db.js";
import { fmtMonth, monthKey, esc } from "./util.js";

const avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const sd = a => { const m = avg(a); return Math.sqrt(avg(a.map(x => (x - m) ** 2))); };
const r0 = n => Math.round(n);

/** Slope (per exam) of the last n points — used for the trend and a cautious next-exam estimate. */
function slope(ys) {
  const n = ys.length; if (n < 3) return 0;
  const xs = ys.map((_, i) => i), mx = avg(xs), my = avg(ys);
  const num = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0), den = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  return den ? num / den : 0;
}

export function insights(studentId) {
  const s = D.student(studentId);
  if (!s) return null;
  const first = s.name.split(" ")[0];
  const exams = D.db.exams.filter(e => e.batchId === s.batchId && e.status === "published" && e.marks?.[studentId] != null).sort((a, b) => a.date.localeCompare(b.date));
  const rows = exams.map(e => {
    const p = (e.marks[studentId] / e.max) * 100;
    const cls = Object.values(e.marks).map(m => (m / e.max) * 100);
    return { e, p, cls: avg(cls), date: e.date, subject: e.subject, chapters: e.chapters || [] };
  });
  if (!rows.length) return { s, first, empty: true };
  const ps = rows.map(r => r.p);
  const overall = avg(ps);
  const half = Math.floor(rows.length / 2);
  const early = avg(ps.slice(0, Math.max(1, half))), late = avg(ps.slice(half));
  const trend = late - early;
  const spread = sd(ps);

  // month by month (student vs class)
  const months = [...new Set(rows.map(r => monthKey(r.date)))];
  const monthly = months.map(m => { const l = rows.filter(r => monthKey(r.date) === m); return { m, label: fmtMonth(m + "-01").split(" ")[0].slice(0, 3), y: r0(avg(l.map(r => r.p))), c: r0(avg(l.map(r => r.cls))) }; });

  // subjects
  const subjects = [...new Set(rows.map(r => r.subject))].map(sub => {
    const l = rows.filter(r => r.subject === sub), v = l.map(r => r.p);
    const k = Math.min(3, Math.max(1, Math.floor(v.length / 2)));
    return { subject: sub, avg: r0(avg(v)), cls: r0(avg(l.map(r => r.cls))), last: r0(v.at(-1)), trend: r0(avg(v.slice(-k)) - avg(v.slice(0, k))), n: v.length, series: v.map(r0) };
  }).sort((a, b) => b.avg - a.avg);

  // chapters (unit tests carry the chapters they covered)
  const chMap = new Map();
  rows.filter(r => r.chapters.length).forEach(r => r.chapters.forEach(c => {
    const k = r.subject + "|" + c; const x = chMap.get(k) || { subject: r.subject, chapter: c, ps: [], cls: [], date: r.date };
    x.ps.push(r.p); x.cls.push(r.cls); x.date = r.date; chMap.set(k, x);
  }));
  const chapters = [...chMap.values()].map(x => ({ subject: x.subject, chapter: x.chapter, p: r0(avg(x.ps)), cls: r0(avg(x.cls)), date: x.date })).sort((a, b) => b.p - a.p);

  // class position (average across all published exams)
  const mates = D.db.students.filter(x => x.batchId === s.batchId && x.status === "active");
  const table = mates.map(m => { const v = exams.filter(e => e.marks[m.id] != null).map(e => (e.marks[m.id] / e.max) * 100); return { id: m.id, a: avg(v) }; }).filter(x => x.a > 0).sort((a, b) => b.a - a.a);
  const rank = table.findIndex(x => x.id === studentId) + 1;
  const classAvg = avg(table.map(x => x.a));

  const best = subjects[0], weak = subjects.at(-1);
  const below = subjects.filter(x => x.avg < 60);
  const up = subjects.filter(x => x.trend >= 5).sort((a, b) => b.trend - a.trend), down = subjects.filter(x => x.trend <= -5).sort((a, b) => a.trend - b.trend);
  const recent = ps.slice(-6);
  const next = Math.max(0, Math.min(100, r0(avg(recent) + slope(recent) * 1.5)));
  const level = overall >= 85 ? "excellent" : overall >= 70 ? "good" : overall >= 55 ? "fair" : "needs support";
  const consistency = spread < 8 ? "very consistent" : spread < 14 ? "fairly consistent" : "up and down";

  // plain-language findings, most important first
  const say = [];
  say.push({ tone: overall >= 70 ? "ok" : overall >= 55 ? "info" : "warn", text: `${esc(first)}'s overall average is <b>${r0(overall)}%</b> across <b>${rows.length}</b> exams — ${level}. Class average is ${r0(classAvg)}%${rank ? `, and ${esc(first)} is <b>#${rank}</b> of ${table.length}` : ""}.` });
  say.push({ tone: trend >= 3 ? "ok" : trend <= -3 ? "warn" : "info", text: trend >= 3 ? `Performance is on an <b>upward trend</b> (+${r0(trend)}% compared with the first half of the year) — great progress!` : trend <= -3 ? `Scores have <b>dipped</b> by ${r0(-trend)}% compared with the first half of the year — worth a closer look.` : `Scores are <b>steady</b> through the year${r0(trend) ? ` (${trend > 0 ? "+" : ""}${r0(trend)}%)` : ""}.` });
  say.push({ tone: spread < 14 ? "ok" : "info", text: `Results are <b>${consistency}</b> (±${r0(spread)}% spread)${spread >= 14 ? " — regular revision before each test usually smooths this out." : "."}` });
  if (best && weak && best !== weak) say.push({ tone: best.avg - weak.avg > 25 ? "warn" : "info", text: `Strongest subject: <b>${esc(best.subject)}</b> (${best.avg}%). Weakest: <b>${esc(weak.subject)}</b> (${weak.avg}%) — a ${best.avg - weak.avg}% gap${best.avg - weak.avg > 25 ? "; spending a little more time on " + esc(weak.subject) + " will lift the overall result most." : "."}` });
  if (below.length) say.push({ tone: "warn", text: `Needs improvement: ${below.map(x => `<b>${esc(x.subject)}</b> (${x.avg}%)`).join(", ")} ${below.length > 1 ? "are" : "is"} below 60%.` });

  // a short study plan
  const weakCh = chapters.filter(c => c.p < Math.min(65, c.cls + 5)).sort((a, b) => a.p - b.p).slice(0, 3);
  const plan = [];
  weakCh.forEach(c => plan.push({ icon: "book", title: `Revise “${c.chapter}”`, text: `${c.subject} · scored ${c.p}% (class ${c.cls}%). Re-read the notes, then redo the textbook exercise.`, go: "materials", subject: c.subject }));
  if (down[0]) plan.push({ icon: "trend", title: `Turn ${down[0].subject} around`, text: `Down ${-down[0].trend}% recently. Ask the ${down[0].subject} teacher for a doubt session this week.`, go: "messages" });
  if (spread >= 14) plan.push({ icon: "clock", title: "Revise 2 days before every test", text: "A short revision the day before reduces the big swings between tests." });
  if (!plan.length) plan.push({ icon: "star", title: "Keep it up", text: "Try the previous year question papers to aim even higher." });

  return { s, first, rows, overall: r0(overall), trend: r0(trend), spread: r0(spread), monthly, subjects, chapters, rank, of: table.length, classAvg: r0(classAvg), best, weak, below, up, down, next, level, consistency, say, plan: plan.slice(0, 4), count: rows.length };
}
