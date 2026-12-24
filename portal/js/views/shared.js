/* Views shared between roles. Every query goes through the scoped helpers in db.js. */
import * as D from "../db.js";
import { $, $$, esc, fmtDate, fmtTime, fmtMonth, today, addDays, monthStart, addMonths, ago, money, grade, pct, download, fmtStamp, monthKey } from "../util.js";
import { icon, card, empty, pill, status, stat, tabs, table, wireTables, attCalendar, attLegend, ring, line, hbars, modal, formModal, field, sel, toast, avatarImg, openFile, printDoc, confirm1, ATT_LABEL } from "../ui.js";
import { library, chapterSheet, countChapters } from "../materials.js";

/* ---------------- helpers ---------------- */
export function head(title, sub = "", actions = "") {
  return `<div class="ph"><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ""}</div>${actions ? `<div class="ph__a">${actions}</div>` : ""}</div>`;
}
/** Which child is selected (parents with several children) — always validated against my own children. */
export function child(params) {
  const kids = D.myStudents();
  return kids.find(s => s.id === params.child) || kids.find(s => s.id === sessionStorage.getItem("su-child")) || kids[0];
}
export function childSwitch(cur, route) {
  const kids = D.myStudents();
  if (kids.length < 2) return "";
  return `<div class="kid-switch" role="group" aria-label="Choose child">${kids.map(k => `<button class="${k.id === cur.id ? "on" : ""}" data-kid="${k.id}">${esc(k.name.split(" ")[0])}</button>`).join("")}</div>`;
}
export function wireKids(el, ctx, route) {
  $$("[data-kid]", el).forEach(b => b.onclick = () => { sessionStorage.setItem("su-child", b.dataset.kid); ctx.go(route, { child: b.dataset.kid }); });
}
export function stars(n) { const r = Math.round(n); return `<span class="stars" aria-label="${n.toFixed(1)} out of 5">${[1, 2, 3, 4, 5].map(i => `<span class="${i <= r ? "" : "off"}">${icon("star")}</span>`).join("")}</span>`; }
const teacher = id => D.staff(id);

export function sessRow(s, { showBatch = false, showTeacher = true, edit = false, join = false } = {}) {
  const st = D.sessionStatus(s);
  const cls = ["sess", st === "live" ? "sess--live" : "", s.cancelled ? "sess--cancelled" : "", s.changed && !s.cancelled && st !== "done" ? "sess--changed" : "", st === "done" ? "sess--done" : ""].join(" ");
  const t = teacher(s.staffId);
  const where = s.mode === "online" ? `${icon("video")} Online` : `${icon("pin")} ${esc(s.room || "Centre")}`;
  const chg = s.cancelled ? `<span class="chg">${icon("alert")}${esc(s.holiday || "Cancelled")}</span>` : s.changed && st !== "done" ? `<span class="chg">${icon("clock")}${s.extra ? "Extra class" : "Time/mode changed"}${s.changedAt ? " · " + ago(s.changedAt) : ""}</span>` : "";
  return `<div class="${cls}">
    <div class="sess__t">${fmtTime(s.start)}<small>to ${fmtTime(s.end)}</small></div>
    <div class="sess__m"><b>${esc(s.subject)}</b>${showBatch ? ` · <span class="muted">${esc(D.batch(s.batchId)?.short)}</span>` : ""}
      <small class="btns" style="gap:10px">${showTeacher && t ? `<span>${esc(t.name)}</span>` : ""}<span style="display:inline-flex;gap:4px;align-items:center">${where}</span>${chg}</small>
      ${s.note ? `<small>${esc(s.note)}</small>` : ""}</div>
    <div class="list__end">${st === "live" ? status("live") : ""}${join && s.mode === "online" && !s.cancelled && st !== "done" && s.link ? `<a class="btn btn--primary btn--sm" href="${esc(s.link)}" target="_blank" rel="noopener noreferrer">${icon("video")} Join</a>` : ""}${edit ? `<button class="btn btn--ghost btn--sm" data-edit="${esc(s.key)}">${icon("edit")} Change</button>` : ""}</div>
  </div>`;
}
export function daysList(list, opts = {}) {
  if (!list.length) return empty("No classes in this period.", "calendar");
  const by = {};
  list.forEach(s => (by[s.date] ||= []).push(s));
  return Object.entries(by).map(([d, ss]) => `<div class="dayhead ${d === today() ? "today" : ""}">${d === today() ? "Today" : d === addDays(today(), 1) ? "Tomorrow" : fmtDate(d, { day: true, long: true, noYear: true })}<small>${fmtDate(d, { day: false })}</small></div>${ss.map(s => sessRow(s, opts)).join("")}`).join("");
}

/* ---------------- schedule (next 30 days) ---------------- */
export function scheduleView(el, batchIds, { title = "Class schedule", sub, join = false, actions = "", ctx, kid } = {}) {
  let mode = sessionStorage.getItem("su-sched") || "list";
  const from = today(), to = addDays(today(), 30);
  const render = () => {
    const list = D.sessions({ batchIds }, from, to);
    const changed = list.filter(s => s.changed && D.sessionStatus(s) !== "done");
    const exams = D.examsFor(batchIds).filter(e => e.date >= from && e.date <= to);
    el.innerHTML = `${head(title, sub || `Next 30 days · ${fmtDate(from, { noYear: true })} – ${fmtDate(to)}`, `${actions}<div class="seg" role="group" aria-label="View"><button data-m="list" class="${mode === "list" ? "on" : ""}">List</button><button data-m="month" class="${mode === "month" ? "on" : ""}">Calendar</button></div>`)}
      ${changed.length ? `<div class="card card--hl"><div class="card__b"><b>${icon("clock")} ${changed.length} change${changed.length > 1 ? "s" : ""} to your timetable</b><ul class="list" style="margin-top:8px">${changed.slice(0, 5).map(s => `<li><div class="list__main"><b>${esc(s.subject)} · ${fmtDate(s.date, { day: true, noYear: true })}</b><small>${s.cancelled ? "Cancelled" : `${fmtTime(s.start)} – ${fmtTime(s.end)} · ${s.mode === "online" ? "Online" : esc(s.room)}`}${s.note ? " · " + esc(s.note) : ""}</small></div></li>`).join("")}</ul></div></div>` : ""}
      <div class="grid g-main">
        <div class="card"><div class="card__b">${mode === "list" ? daysList(list, { join, showBatch: batchIds.length > 1 }) : monthGrid(list, exams)}</div></div>
        <div class="grid" style="align-content:start">
          ${card(`${icon("clipboard")} Exams in the next 30 days`, exams.length ? `<ul class="list">${exams.map(e => `<li><div class="when"><b>${+e.date.slice(8)}</b><small>${fmtDate(e.date, { noYear: true }).split(" ")[1]}</small></div><div class="list__main"><b>${esc(e.subject)}</b><small>${esc(e.title)} · ${fmtTime(e.start)} · ${e.max} marks</small></div></li>`).join("")}</ul>` : empty("No exams scheduled.", "clipboard"))}
          ${card(`${icon("flag")} Holidays`, (() => { const H = Object.entries(D.db.settings.holidays).filter(([d]) => d >= from && d <= addDays(from, 90)); return H.length ? `<ul class="list">${H.map(([d, n]) => `<li><div class="list__main"><b>${esc(n)}</b><small>${fmtDate(d, { day: true })}</small></div></li>`).join("")}</ul>` : empty("No holidays in the next 3 months."); })())}
        </div>
      </div>`;
    $$("[data-m]", el).forEach(b => b.onclick = () => { mode = b.dataset.m; sessionStorage.setItem("su-sched", mode); render(); });
  };
  render();
}
function monthGrid(list, exams) {
  const months = [...new Set(list.map(s => s.date.slice(0, 7)))].slice(0, 2);
  return months.map(m => {
    const first = m + "-01";
    const lead = (new Date(first + "T00:00").getDay() + 6) % 7;
    const days = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate();
    let cells = "";
    for (let i = 0; i < lead; i++) cells += `<div></div>`;
    for (let d = 1; d <= days; d++) {
      const ds = `${m}-${String(d).padStart(2, "0")}`;
      const ss = list.filter(s => s.date === ds);
      const ex = exams.filter(e => e.date === ds);
      cells += `<div class="mg__d ${ds === today() ? "today" : ""} ${ds < today() ? "past" : ""}"><b>${d}</b>${ex.map(e => `<span class="mg__e">${esc(e.subject)} exam</span>`).join("")}${ss.map(s => `<span class="mg__s ${s.cancelled ? "x" : s.changed ? "c" : ""} ${s.mode}">${fmtTime(s.start).replace(":00", "")} ${esc(s.subject)}</span>`).join("")}</div>`;
    }
    return `<h4 style="margin:4px 0 10px">${fmtMonth(first)}</h4><div class="mg"><div class="mg__w">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(x => `<span>${x}</span>`).join("")}</div><div class="mg__g">${cells}</div></div>`;
  }).join("<div style='height:18px'></div>");
}

/* ---------------- attendance ---------------- */
export function attendanceView(el, s, { ctx, route, switcher = "" } = {}) {
  const Y = D.db.settings.year;
  const params = new URLSearchParams(location.hash.split("?")[1] || "");
  let month = params.get("m") || monthStart(today());
  const yearRecs = D.attendanceOf(s.id, Y.start, today());
  const ys = D.attStats(yearRecs);
  const render = () => {
    const recs = D.attendanceOf(s.id, month, addDays(addMonths(month, 1), -1));
    const ms = D.attStats(recs);
    const months = [];
    for (let m = Y.start; m <= today(); m = addMonths(m, 1)) months.push(m);
    const per = months.map(m => { const st = D.attStats(D.attendanceOf(s.id, m, addDays(addMonths(m, 1), -1))); return { label: fmtMonth(m).slice(0, 3), value: st.rate, tone: st.rate >= 90 ? "ok" : st.rate >= 75 ? "warn" : "bad", counted: st.counted }; }).filter(x => x.counted);
    const recent = yearRecs.filter(r => r.status && r.status !== "future").slice(-12).reverse();
    el.innerHTML = `${head(`Attendance — ${esc(s.name.split(" ")[0])}`, `${esc(D.batch(s.batchId).name)} · joined ${fmtDate(s.joined)}`, switcher)}
    <div class="stats">
      ${stat("This year", ys.rate + "%", `${ys.P + ys.L} of ${ys.counted} class days`, ys.rate >= 90 ? "ok" : ys.rate >= 75 ? "warn" : "bad", "checks")}
      ${stat("Present", ys.P, "class days", "ok", "check")}
      ${stat("Late", ys.L, "class days", "warn", "clock")}
      ${stat("Absent", ys.A, "class days", ys.A > 5 ? "bad" : "", "x")}
      ${ys.NJ ? stat("Before joining", ys.NJ, "shown in grey", "", "user") : ""}
    </div>
    <div class="grid g2">
      <div class="card"><div class="card__h"><h3>${fmtMonth(month)}</h3><div class="btns"><button class="icon-btn" data-mm="-1" aria-label="Previous month">${icon("back")}</button><button class="icon-btn" data-mm="1" aria-label="Next month">${icon("chevron")}</button></div></div>
        <div class="card__b">${attCalendar(recs, month, { holidays: D.db.settings.holidays })}${attLegend()}<p class="muted small" style="margin-top:10px">${ms.counted ? `${ms.rate}% this month · ${ms.P} present · ${ms.L} late · ${ms.A} absent` : "No class days recorded this month yet."}</p></div></div>
      <div class="grid" style="align-content:start">
        ${card("Month by month", hbars(per))}
        ${card("Recent class days", recent.length ? `<ul class="list">${recent.map(r => `<li><span class="ad ad--${{ P: "p", L: "l", A: "a", NJ: "nj" }[r.status] || "none"}">${r.status === "NJ" ? "–" : r.status}</span><div class="list__main"><b>${fmtDate(r.date, { day: true, long: true })}</b><small>${ATT_LABEL[r.status]}${(() => { const m = D.db.attMeta[`${s.batchId}|${r.date}`]; return m ? ` · marked by ${esc(D.staff(m.by)?.name || "Admin")}` : ""; })()}</small></div></li>`).join("")}</ul>` : empty("No attendance yet."))}
      </div>
    </div>`;
    $$("[data-mm]", el).forEach(b => b.onclick = () => { const n = addMonths(month, +b.dataset.mm); if (n < Y.start || n > monthStart(today())) return; month = n; render(); });
    ctx && route && wireKids(el, ctx, route);
  };
  render();
}

/* ---------------- results ---------------- */
export function myRank(exam, sid) {
  const r = D.ranking(exam);
  const me = r.find(x => x.student.id === sid);
  return me ? { rank: me.rank, of: r.length, marks: me.marks, pct: me.pct, avg: Math.round(r.reduce((a, x) => a + x.pct, 0) / r.length), top: r[0].pct } : null;
}
const ord = n => n + (["th", "st", "nd", "rd"][(n % 100 - 20) % 10] || ["th", "st", "nd", "rd"][n % 100] || "th");
export function resultsView(el, s, { switcher = "", ctx, route } = {}) {
  const exams = D.examsFor([s.batchId]);
  const pub = exams.filter(e => e.status === "published" && e.marks[s.id] !== undefined);
  const upcoming = exams.filter(e => e.date >= today() && e.status === "upcoming");
  let tab = sessionStorage.getItem("su-restab") || "exam";
  const subjects = Object.keys(D.batch(s.batchId).subjects);
  const titles = [...new Set(pub.map(e => e.title))];
  const render = () => {
    const bySub = subjects.map(sub => { const list = pub.filter(e => e.subject === sub); const p = list.length ? list.reduce((a, e) => a + (e.marks[s.id] / e.max) * 100, 0) / list.length : 0; return { label: sub, value: p, tone: p >= 75 ? "ok" : p >= 50 ? "brand" : "bad", n: list.length }; }).filter(x => x.n);
    const overall = bySub.length ? bySub.reduce((a, x) => a + x.value, 0) / bySub.length : 0;
    const trend = titles.map(t => { const list = pub.filter(e => e.title === t); return { label: t.replace("Unit Test ", "UT").replace(" Term Exam", ""), y: list.reduce((a, e) => a + (e.marks[s.id] / e.max) * 100, 0) / list.length }; });
    const avgTrend = titles.map(t => { const list = pub.filter(e => e.title === t); return { label: t, y: list.reduce((a, e) => a + myRank(e, s.id).avg, 0) / list.length }; });
    let body = "";
    if (tab === "exam") {
      body = titles.slice().reverse().map(t => {
        const list = pub.filter(e => e.title === t);
        const tot = list.reduce((a, e) => a + e.marks[s.id], 0), max = list.reduce((a, e) => a + e.max, 0);
        return `<div class="card"><div class="card__h"><div><h3>${esc(t)}</h3><p class="card__sub">${fmtDate(list[0].date, { noYear: true })} – ${fmtDate(list.at(-1).date)} · ${list.length} subjects</p></div><div class="btns">${pill(`${tot}/${max} · ${pct(tot, max)}% · ${grade(pct(tot, max))}`, "brand")}<button class="btn btn--ghost btn--sm" data-rc="${esc(t)}">${icon("print")} Report card</button></div></div>
        <div class="card__b">${table([
          { l: "Subject", r: e => `<b>${esc(e.subject)}</b>` },
          { l: "Marks", cls: "r", r: e => `${e.marks[s.id]} / ${e.max}` },
          { l: "%", cls: "r", r: e => pct(e.marks[s.id], e.max) + "%" },
          { l: "Grade", r: e => pill(grade(pct(e.marks[s.id], e.max)), pct(e.marks[s.id], e.max) >= 75 ? "ok" : pct(e.marks[s.id], e.max) >= 40 ? "" : "bad") },
          { l: "Class rank", cls: "r", r: e => { const k = myRank(e, s.id); return `<span class="rank ${k.rank <= 3 ? "rank--" + k.rank : ""}">${k.rank}</span> <small class="muted">of ${k.of}</small>`; } },
          { l: "Class avg", cls: "r", r: e => myRank(e, s.id).avg + "%" },
          { l: "Answer script", r: e => paperCell(e, s) }
        ], list, { dense: true })}</div></div>`;
      }).join("") || card("", empty("No published results yet.", "chart"));
    } else {
      body = `<div class="grid g2">${card("Average by subject", hbars(bySub))}${card("Progress across exams", line([{ name: s.name.split(" ")[0], points: trend, tone: "brand" }, { name: "Class average", points: avgTrend, tone: "muted" }]))}</div>
        ${card("Subject-wise marks in every exam", table([{ l: "Exam", r: r => `<b>${esc(r.t)}</b>` }, ...subjects.map(sub => ({ l: sub, cls: "r", r: r => { const e = pub.find(x => x.title === r.t && x.subject === sub); return e ? `${pct(e.marks[s.id], e.max)}%` : "—"; } }))], titles.map(t => ({ t })), { dense: true, csv: `results-${s.name}` }))}`;
    }
    el.innerHTML = `${head(`Results — ${esc(s.name.split(" ")[0])}`, `${esc(D.batch(s.batchId).name)} · only ${esc(s.name.split(" ")[0])}'s marks are shown; class rank and average are anonymous`, switcher)}
      <div class="stats">${stat("Overall average", Math.round(overall) + "%", `Grade ${grade(overall)}`, overall >= 75 ? "ok" : overall >= 50 ? "info" : "bad", "chart")}
      ${(() => { const last = titles.at(-1); if (!last) return ""; const list = pub.filter(e => e.title === last); const ranks = list.map(e => myRank(e, s.id).rank); return stat("Latest exam", esc(last), `Best rank ${ord(Math.min(...ranks))} · ${list.length} subjects`, "", "star"); })()}
      ${stat("Best subject", bySub.length ? esc(bySub.slice().sort((a, b) => b.value - a.value)[0].label) : "—", bySub.length ? Math.round(bySub.slice().sort((a, b) => b.value - a.value)[0].value) + "% average" : "", "ok", "trend")}
      ${stat("Upcoming exams", upcoming.length, upcoming[0] ? `Next: ${esc(upcoming[0].subject)} on ${fmtDate(upcoming[0].date, { noYear: true })}` : "None scheduled", "info", "calendar")}</div>
      ${upcoming.length ? card(`${icon("calendar")} Upcoming exams`, `<ul class="list">${upcoming.slice(0, 8).map(e => `<li><div class="when"><b>${+e.date.slice(8)}</b><small>${fmtDate(e.date, { noYear: true }).split(" ")[1]}</small></div><div class="list__main"><b>${esc(e.subject)} · ${esc(e.title)}</b><small>${fmtDate(e.date, { day: true, long: true })} · ${fmtTime(e.start)} · ${e.max} marks</small></div><div class="list__end">${pill(e.date === today() ? "Today" : `in ${Math.round((new Date(e.date) - new Date(today())) / 864e5)} days`, "info")}</div></li>`).join("")}</ul>`) : ""}
      ${tabs([["exam", "By exam"], ["subject", "By subject & trend"]], tab)}
      ${body}`;
    $$("[data-tab]", el).forEach(b => b.onclick = () => { tab = b.dataset.tab; sessionStorage.setItem("su-restab", tab); render(); });
    $$("[data-rc]", el).forEach(b => b.onclick = () => reportCard(s, b.dataset.rc, pub.filter(e => e.title === b.dataset.rc)));
    wirePapers(el, s, render);
    wireTables(el);
    ctx && route && wireKids(el, ctx, route);
  };
  render();
}
function reportCard(s, title, list) {
  const tot = list.reduce((a, e) => a + e.marks[s.id], 0), max = list.reduce((a, e) => a + e.max, 0);
  const att = D.attStats(D.attendanceOf(s.id, D.db.settings.year.start, today()));
  printDoc(`Report card · ${title}`, `<div class="grid"><div><b>${esc(s.name)}</b><div class="muted">${esc(D.batch(s.batchId).name)} · Adm. no. ${esc(s.admNo)}</div></div><div class="muted">Academic year ${esc(D.db.settings.year.label)}<br>Attendance ${att.rate}% (${att.P + att.L}/${att.counted} days)</div></div>
  <table><tr><th>Subject</th><th class="r">Marks</th><th class="r">Max</th><th class="r">%</th><th>Grade</th><th class="r">Rank</th></tr>${list.map(e => { const k = myRank(e, s.id); return `<tr><td>${esc(e.subject)}</td><td class="r">${e.marks[s.id]}</td><td class="r">${e.max}</td><td class="r">${k.pct}%</td><td>${grade(k.pct)}</td><td class="r">${k.rank} / ${k.of}</td></tr>`; }).join("")}
  <tr class="tot"><td>Total</td><td class="r">${tot}</td><td class="r">${max}</td><td class="r">${pct(tot, max)}%</td><td>${grade(pct(tot, max))}</td><td></td></tr></table>`);
}

/* ---------------- answer scripts (on request) ---------------- */
export function paperCell(e, s) {
  const a = D.paperAccess(e.id, s.id);
  if (a === "ok") return `<button class="btn btn--soft btn--sm" data-paper="${e.id}">${icon("eye")} View</button>`;
  if (a === "pending") return pill("Requested", "info");
  if (a === "declined") return `${pill("Declined", "bad")} <button class="link small" data-preq="${e.id}">Ask again</button>`;
  if (a === "request") return `<button class="btn btn--ghost btn--sm" data-preq="${e.id}">Request</button>`;
  return "—";
}
export function wirePapers(el, s, rerender) {
  $$("[data-preq]", el).forEach(b => b.onclick = async () => {
    const e = D.db.exams.find(x => x.id === b.dataset.preq);
    if (!(await confirm1("Request answer script", `Ask ${esc(D.staff(e.by)?.name || "the teacher")} to share ${esc(s.name.split(" ")[0])}'s <b>${esc(e.subject)} — ${esc(e.title)}</b> answer script? You'll be notified when it's ready.`, "Send request"))) return;
    try { D.requestPaper(e.id, s.id); toast("Request sent to the teacher."); rerender(); } catch (ex) { toast(ex.message, "err"); }
  });
  $$("[data-paper]", el).forEach(b => b.onclick = () => showPaper(D.db.exams.find(x => x.id === b.dataset.paper), s));
}
export function showPaper(e, s) {
  const fid = D.db.papers[`${e.id}|${s.id}`];
  if (fid && fid !== "demo") return openFile(fid, `${s.name}-${e.subject}.pdf`);
  const m = e.marks[s.id] ?? "—";
  modal({
    title: `${e.subject} · ${e.title}`, kicker: "Answer script", wide: true,
    body: `<div class="script"><div class="script__hd"><b>${esc(s.name)}</b><span>${esc(D.batch(s.batchId).name)} · ${fmtDate(e.date)}</span><span class="script__m">${m} / ${e.max}</span></div>
      ${[1, 2, 3].map(p => `<div class="script__pg"><div class="script__n">Page ${p}</div>${Array.from({ length: 9 }, (_, i) => `<div class="script__l" style="width:${60 + ((i * 37 + p * 13) % 38)}%"></div>`).join("")}${p === 1 ? `<div class="script__tick">✓ ${Math.round(m * 0.4) || 0}</div>` : p === 2 ? `<div class="script__tick">✓ ${Math.round(m * 0.35) || 0}</div>` : `<div class="script__tick">✓ ${m - Math.round(m * 0.4) - Math.round(m * 0.35) || 0}</div>`}</div>`).join("")}</div>
      <p class="muted small" style="margin-top:10px">Demo preview. Scanned scripts uploaded by teachers open as the original PDF or photo.</p>`
  });
}

/* ---------------- study materials ---------------- */
export function materialsView(el, batch, { title = "Study materials", canUpload = false, ctx, switcher = "", onUpload } = {}) {
  const lib = library(batch);
  const subs = Object.keys(batch.subjects);
  let sub = sessionStorage.getItem("su-msub-" + batch.id);
  if (!subs.includes(sub)) sub = subs[0];
  let q = "";
  const render = () => {
    const uploads = D.db.materials.filter(m => m.batchId === batch.id);
    const L = lib.find(x => x.subject === sub);
    const mine = uploads.filter(m => m.subject === sub);
    const ql = q.toLowerCase();
    const chapterRows = L.books.map(b => `<details class="book" open><summary><span><b>${esc(b.title)}</b> <small class="muted">· ${esc(b.pub)}</small></span>${icon("chevron", "chev")}</summary>
      ${b.parts.map(p => `<div class="part"><div class="part__h"><span>${esc(p.label)} · ${p.chapters.length} chapters</span><a class="btn btn--ghost btn--sm" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${icon("book")} ${p.official ? "Official textbook PDF" : "Official textbook site"}</a></div>
        ${p.chapters.filter(c => !ql || c.name.toLowerCase().includes(ql)).map(c => { const ups = mine.filter(m => m.chapter === c.name); return `<div class="chap"><span class="chap__n">${c.n}</span><div class="chap__t">${esc(c.name)}${ups.length ? `<small>${ups.length} class note${ups.length > 1 ? "s" : ""} from your teacher</small>` : ""}</div><button class="btn btn--ghost btn--sm" data-sheet="${esc(c.name)}" data-book="${esc(b.title)}" data-part="${esc(p.label)}" data-n="${c.n}">${icon("download")} Study sheet</button></div>`; }).join("")}</div>`).join("")}</details>`).join("");
    el.innerHTML = `${head(title, `${esc(batch.name)} · ${countChapters(batch)} chapters from the latest ${batch.board === "kerala" ? "SCERT" : "NCERT"} textbooks, plus notes your teachers upload`, `${switcher}${canUpload ? `<button class="btn btn--primary" data-up>${icon("upload")} Upload material</button>` : ""}`)}
      ${tabs(subs.map(s => [s, s, uploads.filter(m => m.subject === s).length || ""]), sub, "sub")}
      <div class="grid g-main">
        <div class="card"><div class="card__h"><h3>${icon("book")} Chapter-wise · ${esc(sub)}</h3><label class="tsearch">${icon("search")}<input type="search" placeholder="Find a chapter" value="${esc(q)}" id="chq"></label></div><div class="card__b"><div class="lib">${L.books.length ? chapterRows : empty(`${esc(sub)} uses teacher notes and worksheets — see the class notes on the right.`, "book")}</div></div></div>
        <div class="grid" style="align-content:start">${card(`${icon("layers")} Class notes & uploads`, mine.length ? mine.map(m => upRow(m, canUpload)).join("") : empty("No uploads for this subject yet."), { sub: "Photos of the board, PDFs and worksheets from class" })}</div>
      </div>`;
    $$("[data-sub]", el).forEach(b => b.onclick = () => { sub = b.dataset.sub; sessionStorage.setItem("su-msub-" + batch.id, sub); render(); });
    const qi = $("#chq", el);
    qi.oninput = () => { q = qi.value; const pos = qi.selectionStart; render(); const n = $("#chq", el); n.focus(); n.setSelectionRange(pos, pos); };
    $$("[data-sheet]", el).forEach(b => b.onclick = () => {
      const ch = { name: b.dataset.sheet, book: b.dataset.book, part: b.dataset.part, n: +b.dataset.n };
      const t = D.db.timetable.find(x => x.batchId === batch.id && x.subject === sub);
      download(`${batch.short} - ${sub} - Ch ${ch.n} ${ch.name}.html`.replace(/[\\/:*?"<>|]/g, "-"), chapterSheet(batch, sub, ch, mine.filter(m => m.chapter === ch.name), D.staff(t?.staffId)?.name), "text/html");
      toast("Study sheet downloaded.");
    });
    $$("[data-open]", el).forEach(b => b.onclick = () => openMaterial(D.db.materials.find(m => m.id === b.dataset.open), batch));
    $$("[data-del]", el).forEach(b => b.onclick = async () => { if (await confirm1("Remove this upload?", "Students and parents will no longer see it.", "Remove", true)) { try { D.deleteMaterial(b.dataset.del); toast("Removed."); } catch (e) { toast(e.message, "err"); } } });
    $("[data-up]", el) && ($("[data-up]", el).onclick = () => onUpload?.(batch, sub));
    ctx && wireKids(el, ctx, "materials");
  };
  render();
}
function upRow(m, canDel) {
  const k = m.file?.type === "application/pdf" ? "pdf" : m.file?.type?.startsWith("image/") ? "img" : "";
  const by = D.staff(m.by);
  return `<div class="upl"><span class="upl__i ${k}">${icon(k === "img" ? "camera" : "file")}</span><div class="list__main"><b>${esc(m.title)}</b><small>${m.chapter ? esc(m.chapter) + " · " : ""}${esc(by?.name || "Admin")} · ${ago(m.at)}</small></div><div class="list__end"><button class="btn btn--soft btn--sm" data-open="${m.id}" aria-label="Open ${esc(m.title)}">${icon("download")}</button>${canDel && (D.me.role === "admin" || m.by === D.me.ref) ? `<button class="icon-btn" data-del="${m.id}" aria-label="Remove">${icon("trash")}</button>` : ""}</div></div>`;
}
export function openMaterial(m, batch) {
  if (m.file?.id) return openFile(m.file.id, m.file.name);
  // seeded demo notes: generate a printable note
  const html = `<!doctype html><meta charset="utf-8"><title>${esc(m.title)}</title><body style="font:15px/1.6 system-ui;max-width:720px;margin:32px auto;padding:0 20px"><p style="color:#5f2ea8;font-weight:700;letter-spacing:.1em;font-size:12px">SMART UP · ${esc(batch.name.toUpperCase())}</p><h1>${esc(m.title)}</h1><p>${esc(m.subject)} · ${esc(m.chapter || "")} · ${esc(D.staff(m.by)?.name || "")}</p><hr><p>This is a demo class note. In the live portal, the teacher's uploaded PDF or photo of the board opens here.</p></body>`;
  download(`${m.subject} - ${m.title}.html`.replace(/[\\/:*?"<>|]/g, "-"), html, "text/html");
}

/* ---------------- messages ---------------- */
export function messagesView(el, { contacts, title = "Messages", sub = "", allowPriority = false, params = {}, threadActions, wireThread, threadBanner, listChip }) {
  let active = params.t || null;
  const render = () => {
    const list = D.threadsForMe();
    if (!active && list[0] && innerWidth > 960) active = list[0].id;
    const t = list.find(x => x.id === active);
    const other = th => [th.a, th.b].find(p => !(p.role === D.me.role && p.ref === D.me.ref)) || th.b;
    el.innerHTML = `${head(title, sub, `<button class="btn btn--primary" data-new>${icon("plus")} New message</button>`)}
    <div class="card" style="overflow:hidden"><div class="thread">
      <div class="thread__list">${list.length ? list.map(th => { const last = th.msgs.at(-1); return `<button class="thread__item ${th.id === active ? "on" : ""} ${th.priority === "urgent" && th.status !== "resolved" ? "is-urgent" : ""}" data-th="${th.id}"><b><span>${esc(D.nameOf(other(th)))}</span><small>${ago(last.at)}</small></b><span style="font-size:.88rem">${th.priority === "urgent" ? pill("Urgent", "urgent") + " " : ""}${listChip ? listChip(th) : ""}${esc(th.subject)}</span><small>${esc(last.text)}</small></button>`; }).join("") : empty("No conversations yet.", "chat")}</div>
      <div class="thread__pane">${t ? `<div class="thread__head"><div><b>${esc(t.subject)}</b><div class="muted small">${esc(D.nameOf(other(t)))} · ${other(t).role === "staff" ? esc(D.staff(other(t).ref)?.subjects.join(", ") || D.staff(other(t).ref)?.designation || "") : esc(other(t).role)}</div></div><div class="btns">${t.priority === "urgent" ? pill("Urgent", "urgent") : ""}${status(t.status)}${threadActions ? threadActions(t) : ""}${t.status !== "resolved" && (D.me.role === "admin" || D.me.role === "staff") ? `<button class="btn btn--ghost btn--sm" data-resolve>${icon("check")} Mark resolved</button>` : ""}</div></div>
        ${threadBanner ? threadBanner(t) : ""}<div class="msgs" id="msgs">${t.msgs.map(m => `<div class="msg ${m.from.role === D.me.role && m.from.ref === D.me.ref ? "mine" : ""}">${esc(m.text)}<small>${m.from.role === D.me.role && m.from.ref === D.me.ref ? "You" : esc(D.nameOf(m.from))} · ${fmtStamp(m.at)}</small></div>`).join("")}</div>
        <form class="compose" id="cmp"><textarea name="text" placeholder="Write a reply…" aria-label="Reply" data-keep required></textarea><button class="btn btn--primary" aria-label="Send">${icon("send")}</button></form>` : `<div style="margin:auto">${empty("Choose a conversation or start a new one.", "chat")}</div>`}</div>
    </div></div>`;
    $$("[data-th]", el).forEach(b => b.onclick = () => { active = b.dataset.th; render(); });
    const box = $("#msgs", el); if (box) box.scrollTop = box.scrollHeight;
    const f = $("#cmp", el);
    f && (f.onsubmit = e => { e.preventDefault(); const v = f.text.value.trim(); if (!v) return; try { D.replyThread(active, v); render(); } catch (ex) { toast(ex.message, "err"); } });
    f && f.text.addEventListener("keydown", e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) f.requestSubmit(); });
    $("[data-resolve]", el) && ($("[data-resolve]", el).onclick = () => { D.replyThread(active, "", true); toast("Marked as resolved."); render(); });
    $("[data-new]", el).onclick = () => newMessage(contacts, allowPriority, id => { active = id; render(); });
    if (t && wireThread) wireThread(el, t, render);
  };
  if (params.new) { params.new = 0; setTimeout(() => $("[data-new]", el)?.click(), 60); }
  render();
}
export function newMessage(contacts, allowPriority, done, preset = {}) {
  formModal({
    title: "New message", submitLabel: "Send",
    fields: `${field("To", sel("to", contacts.map(c => [`${c.role}|${c.ref}`, c.label]), preset.to || ""))}
      ${field("Subject", `<input name="subject" required maxlength="120" value="${esc(preset.subject || "")}">`)}
      ${allowPriority ? field("Priority", `<div class="seg" role="radiogroup"><label class="chk" style="padding:5px 10px"><input type="radio" name="priority" value="normal" checked> Normal</label><label class="chk" style="padding:5px 10px;color:var(--bad)"><input type="radio" name="priority" value="urgent"> Urgent</label></div>`, "Urgent requests are highlighted on the admin's home screen.") : ""}
      ${field("Message", `<textarea name="text" required maxlength="2000">${esc(preset.text || "")}</textarea>`)}`,
    submit(d) {
      const [role, ref] = d.to.split("|");
      if (!d.subject.trim()) throw new Error("Add a subject.");
      const t = D.newThread({ role, ref }, d.subject.trim(), d.text, d.priority || "normal");
      toast("Message sent."); done?.(t.id);
    }
  });
}

/* ---------------- notices ---------------- */
const heard = n => { const a = Object.keys(n.ack || {}).length, s = Object.keys(n.seen || {}).length; return D.me.role === "admin" && n.level === "urgent" && n.by.role === "admin" ? `<small>Opened full screen for ${s} ${s === 1 ? "person" : "people"}, ${a} confirmed</small>` : ""; };
export function noticeList(list, { canDelete = false } = {}) {
  if (!list.length) return empty("No notices right now.", "bell");
  return `<ul class="list">${list.map(n => `<li style="align-items:flex-start"><span class="stat__i" style="${n.level === "urgent" ? "background:var(--bad);color:#fff" : ""}">${icon(n.level === "urgent" ? "flag" : "bell")}</span><div class="list__main"><b>${n.level === "urgent" ? pill("Urgent", "urgent") + " " : ""}${esc(n.title)}</b><small>${esc(n.body || "")}</small><small>${esc(D.nameOf(n.by))} · ${ago(n.at)}${n.batchIds ? " · " + (n.batchIds.includes("all") ? "All classes" : n.batchIds.map(b => esc(D.batch(b)?.short)).join(", ")) : ""}</small>${heard(n)}</div>${canDelete && D.me.role === "admin" ? `<button class="icon-btn" data-en="${n.id}" aria-label="Edit notice">${icon("edit")}</button>` : ""}${canDelete && (D.me.role === "admin" || n.by.ref === D.me.ref) ? `<button class="icon-btn" data-dn="${n.id}" aria-label="Remove notice">${icon("trash")}</button>` : ""}</li>`).join("")}</ul>`;
}

/* ---------------- profile & settings ---------------- */
export function profileView(el, extra = "") {
  const p = D.personOf(D.me);
  const u = D.userOf(D.me.role, D.me.ref);
  const large = document.documentElement.classList.contains("large");
  const logins = D.db.logins.filter(l => l.role === D.me.role && l.ref === D.me.ref).slice(0, 6);
  el.innerHTML = `${head("My profile", "Your details, security and display settings", `<button class="btn btn--ghost" data-signout>${icon("logout")} Sign out</button>`)}
  <div class="grid g2">
    ${card("", `<div class="prof">${avatarImg(p, 76)}<div><h3>${esc(p.name)}</h3><p class="muted">${esc(p.designation || { parent: "Parent", student: "Student" }[D.me.role] || "")}</p><p class="muted small">Username <code>${esc(u.u)}</code></p></div></div>
      <dl class="kv" style="margin-top:16px">${p.phone ? `<dt>Phone</dt><dd>${esc(p.phone)}</dd>` : ""}${p.email ? `<dt>Email</dt><dd>${esc(p.email)}</dd>` : ""}${p.subjects ? `<dt>Subjects</dt><dd>${esc(p.subjects.join(", "))}</dd>` : ""}${p.qual ? `<dt>Qualification</dt><dd>${esc(p.qual)}</dd>` : ""}${p.joined ? `<dt>Joined</dt><dd>${fmtDate(p.joined)}</dd>` : ""}${p.batchId ? `<dt>Class</dt><dd>${esc(D.batch(p.batchId).name)}</dd><dt>Adm. no.</dt><dd>${esc(p.admNo)}</dd>` : ""}
      ${D.me.role === "parent" ? `<dt>Children</dt><dd>${D.myStudents().map(s => esc(s.name) + " · " + esc(D.batch(s.batchId).short)).join("<br>")}</dd>` : ""}
      <dt>Access until</dt><dd>${D.me.role === "parent" || D.me.role === "student" ? fmtDate(D.db.settings.year.accessUntil) + " (end of academic year)" : "Staff account"}</dd></dl>
      <p class="muted small" style="margin-top:12px">To correct your details, message the office.</p>${extra}`)}
    <div class="grid" style="align-content:start">
      ${card(`${icon("lock")} Change password`, `<form class="form" id="pwf"><label class="fld"><span class="fld__l">Current password</span><input type="password" name="old" autocomplete="current-password" required></label><label class="fld"><span class="fld__l">New password</span><input type="password" name="nw" autocomplete="new-password" minlength="8" required></label><p class="form__err" hidden></p><button class="btn btn--primary">Update password</button></form>`)}
      ${card(`${icon("settings")} Display`, `<label class="chk"><input type="checkbox" id="lgTxt" ${large ? "checked" : ""}><span>Larger text — easier to read on phones</span></label>`)}
      ${card(`${icon("shield")} Recent sign-ins`, logins.length ? `<ul class="list">${logins.map(l => `<li><div class="list__main"><b>${esc(l.device)}</b><small>${fmtStamp(l.at)}</small></div>${l.ok ? pill("OK", "ok") : pill("Failed", "bad")}</li>`).join("")}</ul>` : empty("No sign-ins recorded."), { sub: "If you don't recognise a sign-in, change your password and tell the office." })}
    </div>
  </div>`;
  $("#lgTxt", el).onchange = e => { document.documentElement.classList.toggle("large", e.target.checked); localStorage.setItem("su-portal-large", e.target.checked ? "1" : "0"); };
  const f = $("#pwf", el);
  f.onsubmit = async e => { e.preventDefault(); const err = $(".form__err", f); err.hidden = true; try { await D.changePassword(f.old.value, f.nw.value); f.reset(); toast("Password updated."); } catch (ex) { err.textContent = ex.message; err.hidden = false; } };
}

/* ---------------- teacher contacts for a set of classes ---------------- */
export function teachersOf(batchIds) {
  const ids = [...new Set(D.db.timetable.filter(t => batchIds.includes(t.batchId)).map(t => t.staffId))];
  return ids.map(id => { const t = D.staff(id); const subs = [...new Set(D.db.timetable.filter(x => x.staffId === id && batchIds.includes(x.batchId)).map(x => x.subject))]; return { ...t, teaches: subs }; });
}
