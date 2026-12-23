/* One page for one student: attendance, marks, fees, family and history, with every action beside it. */
import * as D from "../db.js";
import { $, $$, esc, fmtDate, fmtMonth, ago, today, addDays, monthStart, money, pct, grade } from "../util.js";
import { icon, card, empty, pill, status, stat, hbars, line, attCalendar, attLegend, avatarImg } from "../ui.js";
import { myRank, teachersOf } from "./shared.js";

export function student360(el, s, ctx, { admin = false, account = "", wire } = {}) {
  if (!s) { el.innerHTML = card("", empty("This student isn't in your classes, or the record was removed.", "user")); return; }
  const b = D.batch(s.batchId), p = D.parent(s.parentId), Y = D.db.settings.year.start;
  const att = D.attStats(D.attendanceOf(s.id, Y, today())), mon = D.attendanceOf(s.id, monthStart(today()), today());
  const ex = D.examsFor([s.batchId]).filter(e => e.status === "published" && e.marks[s.id] !== undefined);
  const avg = l => l.length ? Math.round(l.reduce((a, e) => a + (e.marks[s.id] / e.max) * 100, 0) / l.length) : null;
  const subs = Object.keys(b.subjects).map(sub => { const v = avg(ex.filter(e => e.subject === sub)); return { label: sub, value: v ?? 0, n: v !== null, tone: v >= 75 ? "ok" : v >= 50 ? "brand" : "bad" }; }).filter(x => x.n);
  const months = [...new Set(ex.map(e => e.date.slice(0, 7)))].sort(); // one point a month, over all subjects
  const trend = months.map(m => ({ label: fmtMonth(m + "-01").split(" ")[0].slice(0, 3), y: avg(ex.filter(e => e.date.startsWith(m))) }));
  const cls = months.map((m, i) => { const l = ex.filter(e => e.date.startsWith(m)); return { label: trend[i].label, y: Math.round(l.reduce((a, e) => a + myRank(e, s.id).avg, 0) / l.length) }; });
  const inv = admin ? D.invoicesFor([s.id]) : [], due = inv.filter(i => i.status === "unpaid"), over = due.filter(i => i.due < today());
  const peers = D.db.students.filter(x => x.batchId === s.batchId && x.status === "active").sort((a, c) => a.name.localeCompare(c.name)), at = peers.findIndex(x => x.id === s.id);
  const near = n => peers.length > 1 && at >= 0 ? peers[(at + n + peers.length) % peers.length] : null;
  const ev = [
    ...D.attendanceOf(s.id, addDays(today(), -45), today()).filter(r => r.status === "A" || r.status === "L").map(r => ({ at: new Date(r.date + "T18:00").getTime(), t: r.status === "A" ? "Absent" : "Came late", d: fmtDate(r.date, { day: true, noYear: true }), tone: r.status === "A" ? "bad" : "warn" })),
    ...ex.filter(e => e.publishedAt).map(e => ({ at: e.publishedAt, t: `${e.subject}: ${e.marks[s.id]} of ${e.max}`, d: e.title, tone: pct(e.marks[s.id], e.max) >= 50 ? "ok" : "bad" })),
    ...inv.filter(i => i.payment).map(i => ({ at: new Date(i.payment.date + "T12:00").getTime(), t: `Paid ${money(i.total)}`, d: `${i.no}, ${i.payment.mode}`, tone: "ok" })),
    ...D.reviewsFor(s.id).map(r => ({ at: r.at || 0, t: "Teacher review added", d: D.db.exams.find(e => e.id === r.examId)?.subject || "", tone: "brand" })),
    { at: new Date(s.joined + "T09:00").getTime(), t: "Joined Smart Up", d: b.name, tone: "brand" }
  ].filter(x => x.at).sort((x, y) => y.at - x.at).slice(0, 12);
  const wa = (p?.phone || "").replace(/\D/g, "");
  el.innerHTML = `<div class="ph sp"><div class="sp__w"><a class="link small" href="#/${admin ? "people" : "students"}">${admin ? "People" : "My students"}</a><div class="sp__n">${avatarImg({ name: s.name }, 56)}<div><h2>${esc(s.name)}</h2><p>${admin ? `<a class="link" href="#/classes?b=${b.id}">${esc(b.name)}</a>` : esc(b.name)}, admission no. ${esc(s.admNo)} ${s.status !== "active" ? status(s.status) : ""}</p></div></div></div>
    <div class="ph__a"><button class="icon-btn" data-near="-1" aria-label="Previous student: ${esc(near(-1)?.name || "")}" title="${esc(near(-1)?.name || "")}">${icon("back")}</button><button class="icon-btn" data-near="1" aria-label="Next student: ${esc(near(1)?.name || "")}" title="${esc(near(1)?.name || "")}">${icon("chevron")}</button><a class="btn btn--primary" href="#/send?to=person&amp;ids=${encodeURIComponent(`student|${s.id},parent|${s.parentId}`)}">${icon("send")} Message family</a></div></div>
  <div class="stats">${stat("Attendance this year", att.counted ? att.rate + "%" : "—", `${att.A} absent, ${att.L} late`, att.rate >= 85 ? "ok" : att.rate >= 75 ? "warn" : "bad", "checks")}${stat("Average marks", ex.length ? avg(ex) + "%" : "—", ex.length ? `Grade ${grade(avg(ex))}, ${ex.length} exams` : "No exams yet", "", "chart")}${ex.length ? stat("Latest class rank", myRank(ex.at(-1), s.id).rank, `of ${myRank(ex.at(-1), s.id).of} in ${esc(ex.at(-1).subject)}`, "", "star") : ""}${admin ? stat("Fees due", due.length ? money(due.reduce((a, i) => a + i.total, 0)) : "Nil", over.length ? `${over.length} past the due date` : due.length ? "Not due yet" : "All paid", over.length ? "bad" : "ok", "wallet") : ""}</div>
  <div class="grid g-main"><div class="grid" style="align-content:start">
    ${card("Marks compared with the class", trend.length > 1 ? line([{ name: s.name.split(" ")[0], points: trend }, { name: "Class average", points: cls, tone: "muted" }]) : empty("Appears after two months of exams.", "trend"), { action: `<a class="link small" href="#/exams?b=${b.id}">All exams</a>` })}
    <div class="grid g2">${card("Average by subject", hbars(subs))}${card("Attendance this month", attCalendar(mon, monthStart(today()), { holidays: D.db.settings.holidays }) + attLegend(), { action: `<a class="link small" href="#/attendance?${admin ? "mode=month&amp;s=" + s.id + "&amp;" : ""}b=${b.id}">Register</a>` })}</div>
    ${admin ? card("Invoices", inv.length ? `<ul class="list">${inv.slice(0, 5).map(i => `<li><div class="list__main"><b>${esc(i.title)}</b><small>${esc(i.no)}, due ${fmtDate(i.due)}</small></div><b>${money(i.total)}</b>${status(i.status === "unpaid" && i.due < today() ? "overdue" : i.status)}</li>`).join("")}</ul>` : empty("No invoices yet."), { action: `<a class="link small" href="#/finance?tab=all&amp;q=${encodeURIComponent(s.name)}">Open in Fees</a>` }) : ""}
  </div><div class="grid" style="align-content:start">
    ${card("Family and details", `<dl class="kv"><dt>Parent</dt><dd>${esc(p?.name || "—")}</dd><dt>Phone</dt><dd>${esc(p?.phone || "—")}</dd><dt>School</dt><dd>${esc(s.school || "—")}</dd><dt>Date of birth</dt><dd>${s.dob ? fmtDate(s.dob) : "—"}</dd><dt>Joined</dt><dd>${fmtDate(s.joined)}</dd></dl>${wa ? `<div class="btns" style="margin-top:14px"><a class="btn btn--ghost btn--sm" href="tel:+${wa}">${icon("phone")} Call</a><a class="btn btn--ghost btn--sm" href="https://wa.me/${wa}" target="_blank" rel="noopener noreferrer">${icon("chat")} WhatsApp</a></div>` : ""}`)}
    ${card("Teachers", `<ul class="list">${teachersOf([b.id]).map(t => `<li>${avatarImg(t, 32)}<div class="list__main"><b>${esc(t.name)}</b><small>${esc(t.teaches.join(", "))}</small></div></li>`).join("")}</ul>`)}
    ${card("History", `<ul class="act">${ev.map(x => `<li><i class="t-${x.tone}"></i><div><b>${esc(x.t)}</b><small>${esc(x.d)}${x.d ? ", " : ""}${ago(x.at)}</small></div></li>`).join("")}</ul>`)}
    ${account ? card("Account", account) : ""}
  </div></div>`;
  $$("[data-near]", el).forEach(x => x.onclick = () => { const n = near(+x.dataset.near); if (n) ctx.go("student", { id: n.id }); });
  wire?.(el);
}
