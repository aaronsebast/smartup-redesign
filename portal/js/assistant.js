/* Smart Up AI — answers questions from the signed-in person's own portal records,
   opens pages, contacts teachers/the office, and reports problems to the admin.
   It only reads through the same scoped queries the pages use, so it can never reveal
   another family's data. (In production the same tools can be given to an LLM on the server.) */
import * as D from "./db.js";
import { $, $$, esc, fmtDate, fmtTime, today, addDays, dow, monthStart, money, pct, grade, ago } from "./util.js";
import { icon, toast } from "./ui.js";
import { library } from "./materials.js";
import { newMessage, teachersOf, myRank } from "./views/shared.js";
import { runChecks, healthScore } from "./sentinel.js";

let go = () => {}, role = "", history = [];
const KEY = () => `su-ai-${D.me?.u}`;

const SUBJ = [
  [/\b(maths?|mathematics|ganit|ganita)\b/, "Mathematics"], [/\b(phy|physics)\b/, "Physics"], [/\b(chem|chemistry)\b/, "Chemistry"],
  [/\b(bio|biology|botany|zoology)\b/, "Biology"], [/\b(social|ss|history|geography|civics|economics)\b/, "Social Science"],
  [/\bbasic science\b/, "Basic Science"], [/\b(science|sci)\b/, "Science"], [/\b(cs|computer)\b/, "Computer Science"], [/\b(english|eng)\b/, "English"]
];
const DAYN = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

export function initAssistant(o) {
  go = o.go; role = o.role;
  history = JSON.parse(sessionStorage.getItem(KEY()) || "[]");
  const open = q => { show(); if (q) ask(q); };
  $("#askBtn").onclick = () => open();
  document.addEventListener("su-ask", e => open(e.detail));
  document.addEventListener("keydown", e => {
    if (e.key === "/" && !/input|textarea|select/i.test(document.activeElement.tagName) && !$(".mdl")) { e.preventDefault(); open(); }
    if (e.key === "Escape" && !$("#ai").hidden && !$(".mdl")) hide();
  });
}
function chips() {
  return {
    parent: ["How is my child doing?", "Fees due", "Classes today", "Next exam", "Latest marks", "Message the Maths teacher", "Holidays"],
    student: ["My classes today", "Next exam", "Notes for my next chapter", "My attendance", "Who teaches Physics?", "Report a problem"],
    staff: ["What's pending for me?", "Who is absent today?", "My classes today", "Upcoming exams", "My last payslip", "Report a problem"],
    admin: ["Daily briefing", "Pending approvals", "Who is online?", "Overdue fees", "System health", "Staff check-ins today"]
  }[role];
}
function show() {
  const el = $("#ai");
  el.hidden = false;
  el.innerHTML = `<div class="ai__h"><span class="ai__logo">${icon("sparkles")}</span><div><b>Smart Up AI</b><small>Answers from your own portal records · live</small></div><button class="icon-btn" id="aiClear" aria-label="Clear chat" title="Clear chat">${icon("refresh")}</button><button class="icon-btn" id="aiX" aria-label="Close assistant">${icon("x")}</button></div>
    <div class="ai__body" id="aiBody" aria-live="polite"></div>
    <div class="ai__chips">${chips().map(c => `<button class="chip" data-q="${esc(c)}">${esc(c)}</button>`).join("")}</div>
    <form class="ai__f" id="aiF"><input id="aiQ" autocomplete="off" placeholder="Ask anything about ${role === "parent" ? "your child" : role === "admin" ? "the centre" : "your classes"}…" aria-label="Ask Smart Up AI" maxlength="300"><button class="btn btn--primary" aria-label="Send">${icon("send")}</button></form>`;
  $("#aiX").onclick = hide;
  $("#aiClear").onclick = () => { history = []; save(); paint(); };
  $("#aiF").onsubmit = e => { e.preventDefault(); const q = $("#aiQ").value.trim(); if (q) { $("#aiQ").value = ""; ask(q); } };
  $$(".chip", el).forEach(c => c.onclick = () => ask(c.dataset.q));
  if (!history.length) history.push({ me: false, html: greet() });
  paint();
  setTimeout(() => $("#aiQ").focus(), 50);
}
function hide() { $("#ai").hidden = true; $("#askBtn").focus(); }
function save() { sessionStorage.setItem(KEY(), JSON.stringify(history.slice(-40))); }
function paint() {
  const b = $("#aiBody"); if (!b) return;
  b.innerHTML = history.map((m, i) => `<div class="ai__m ${m.me ? "me" : ""}">${m.me ? esc(m.text) : m.html}${m.acts?.length ? `<div class="ai__acts">${m.acts.map((a, j) => `<button class="btn btn--soft btn--sm" data-act="${i}|${j}">${esc(a.label)}</button>`).join("")}</div>` : ""}${m.src ? `<div class="ai__src">${icon("shield")} ${esc(m.src)}</div>` : ""}</div>`).join("");
  $$("[data-act]", b).forEach(btn => btn.onclick = () => { const [i, j] = btn.dataset.act.split("|"); runAct(history[i].acts[j]); });
  b.scrollTop = b.scrollHeight;
}
function runAct(a) {
  if (a.go) { go(a.go, a.params); if (innerWidth < 960) hide(); }
  if (a.msg) newMessage(a.msg.contacts, role === "staff", () => go("messages"), a.msg.preset);
  if (a.ask) ask(a.ask);
  if (a.report) { D.reportIncident({ level: "warning", source: "Reported by user", message: a.report, who: `${role} · ${D.me.name}`, page: location.hash }); toast("Reported to the administrator. Thank you!"); history.push({ me: false, html: `<p>Done — I've sent this to the administrator with the page you were on. You'll be contacted if they need more details.</p>` }); save(); paint(); }
}
function ask(q) {
  history.push({ me: true, text: q });
  paint();
  const b = $("#aiBody");
  b.insertAdjacentHTML("beforeend", `<div class="ai__m" id="aiT"><span class="ai__typing"><i></i><i></i><i></i></span></div>`);
  b.scrollTop = b.scrollHeight;
  setTimeout(() => {
    let r;
    try { r = answer(q); } catch (e) { console.error(e); r = { html: `<p>Sorry — I hit an error while looking that up. I've reported it to the administrator.</p>` }; D.reportIncident({ level: "warning", source: "Smart Up AI", message: `Assistant failed on "${q.slice(0, 60)}": ${e.message}` }); }
    history.push({ me: false, ...r }); save(); paint();
  }, 350 + Math.random() * 300);
}

/* ---------------- understanding ---------------- */
function norm(q) { return q.toLowerCase().replace(/[’']/g, "").replace(/[^\w\s@.-]/g, " ").replace(/\s+/g, " ").trim(); }
const rx = {};
const has = (q, ...w) => w.some(x => (x instanceof RegExp ? x.test(q) : (rx[x] ||= new RegExp("\\b" + x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).test(q)));
function subjectIn(q, list) {
  for (const [re, name] of SUBJ) if (re.test(q)) { const m = list.find(s => s === name || s.includes(name) || name.includes(s)); if (m) return m; if (name === "Science") { const b = list.find(s => /science/i.test(s) && !/social|computer/i.test(s)); if (b) return b; } }
  return null;
}
function dateIn(q) {
  if (has(q, "today", "tonight", "now")) return [today(), "today"];
  if (has(q, "tomorrow", "tmrw")) return [addDays(today(), 1), "tomorrow"];
  if (has(q, "yesterday")) return [addDays(today(), -1), "yesterday"];
  const di = DAYN.findIndex(d => q.includes(d) || q.includes(d.slice(0, 3) + " "));
  if (di >= 0) { let d = today(); for (let i = 0; i < 7; i++) { if (dow(d) === di) break; d = addDays(d, 1); } return [d, fmtDate(d, { day: true, long: true, noYear: true })]; }
  const m = q.match(/(\d{1,2})\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/);
  if (m) { const mi = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(m[2]); const Y = D.db.settings.year; const y = mi >= 3 ? +Y.start.slice(0, 4) : +Y.end.slice(0, 4); const d = `${y}-${String(mi + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`; return [d, fmtDate(d, { day: true, noYear: true })]; }
  return null;
}
function kidFor(q) {
  const kids = D.myStudents();
  if (role === "student") return kids[0];
  if (role === "parent") return kids.find(k => q.includes(k.name.split(" ")[0].toLowerCase())) || kids.find(k => k.id === sessionStorage.getItem("su-child")) || kids[0];
  return null;
}
const SRC = { att: "From attendance registers", sched: "From the live timetable", exam: "From exams & published results", fees: "From your invoices and verified payments", mat: "From the syllabus library & teacher uploads", notice: "From notices", ops: "From live portal data" };
const ul = a => `<ul>${a.map(x => `<li>${x}</li>`).join("")}</ul>`;

function greet() {
  const p = D.personOf(D.me);
  const first = esc(p.name.replace(/^(Mr|Mrs|Ms)\.\s*/, "").split(" ")[0]);
  const what = { parent: "your child's classes, attendance, marks, fees and teachers", student: "your classes, exams, notes and teachers", staff: "your classes, pending work, students and salary", admin: "approvals, attendance, fees, staff and system health" }[role];
  return `<p>Hi ${first}! I'm Smart Up AI. Ask me about ${what}. I can also open pages for you, message a teacher or the office, and report a problem to the admin.</p><p class="muted small">I only see your own records.</p>`;
}

function answer(raw) {
  const q = norm(raw);
  const kid = kidFor(q);
  const batchIds = D.myBatchIds();

  if (role === "admin") { const a = adminAnswer(q); if (a) return a; }
  // report a problem
  if (has(q, "report", "not working", "error", "bug", "problem", "broken", "issue", "complaint about portal")) {
    return { html: `<p>I'm sorry something isn't working. I can send this straight to the administrator, with the page you're on:</p><p><i>“${esc(raw.slice(0, 200))}”</i></p>`, acts: [{ label: "Send report to admin", report: raw.slice(0, 200) }, ...(role === "parent" ? [{ label: "Raise a formal complaint", go: "feedback", params: { tab: "complaints" } }] : [])] };
  }
  // greetings / help
  if (/^(hi|hello|hey|namaste|good (morning|evening|afternoon))\b/.test(q) || has(q, "what can you do", "help me")) return { html: greet() };
  // contact details
  if (has(q, "office", "phone number", "contact number", "address", "timing of office", "call", "whatsapp", "location") && !has(q, "teacher", "sir", "miss", "maam")) {
    return { html: `<p><b>Smart Up, ${esc(D.db.settings.branch)}</b><br>Phone / WhatsApp: <b>${esc(D.db.settings.phone)}</b><br>Office hours: Monday–Saturday, 9 AM – 7 PM.</p>`, acts: role !== "admin" ? [{ label: "Message the office", msg: { contacts: [{ role: "admin", ref: "a1", label: "Smart Up office (admin)" }], preset: { to: "admin|a1" } } }] : [], src: "From centre settings" };
  }
  // navigation
  const nav = navMatch(q);
  if (nav && has(q, "open", "go to", "show me", "take me", "navigate")) { go(nav.id); return { html: `<p>Opening <b>${esc(nav.label)}</b>.</p>`, acts: [{ label: `Open ${nav.label}`, go: nav.id }] }; }

  if (role === "staff") { const a = staffAnswer(q); if (a) return a; }

  // fees
  if (has(q, "fee", "fees", "payment", "paid", "due", "invoice", "receipt", "balance", "instalment", "installment")) {
    if (role === "student") return { html: `<p>Fee details are shared with your parents only. Please ask them, or they can check the parent portal.</p>` };
    if (role === "parent") {
      const inv = D.invoicesFor(D.myStudents().map(s => s.id)).filter(i => !["draft", "void"].includes(i.status));
      const un = inv.filter(i => i.status === "unpaid").sort((a, b) => a.due.localeCompare(b.due)), over = un.filter(i => i.due < today()), pend = inv.filter(i => i.status === "pending"), paid = inv.filter(i => i.status === "paid");
      const last = paid.slice().sort((a, b) => b.payment.date.localeCompare(a.payment.date))[0];
      return {
        html: `<p>${un.length ? `You have <b>${money(un.reduce((a, i) => a + i.total, 0))}</b> due across ${un.length} invoice${un.length > 1 ? "s" : ""}${over.length ? `, of which <b style="color:var(--bad)">${money(over.reduce((a, i) => a + i.total, 0))} is overdue</b>` : ""}.` : "All your invoices are paid — nothing is due. Thank you!"}</p>
          ${un.length ? ul(un.slice(0, 4).map(i => `${esc(i.no)} · ${money(i.total)} · due ${fmtDate(i.due, { noYear: true })}${i.due < today() ? " (overdue)" : ""}`)) : ""}
          ${pend.length ? `<p>${pend.length} payment${pend.length > 1 ? "s are" : " is"} being verified by the office (${money(pend.reduce((a, i) => a + i.total, 0))}).</p>` : ""}
          <p>Paid this academic year: <b>${money(paid.reduce((a, i) => a + i.total, 0))}</b>${last ? ` · last payment ${money(last.total)} on ${fmtDate(last.payment.date, { noYear: true })} (${esc(last.payment.mode)})` : ""}.</p>`,
        acts: [{ label: "Open fees & receipts", go: "fees" }], src: SRC.fees
      };
    }
  }

  // attendance
  if (has(q, "attendance", "absent", "present", "late", "missed", "bunk", "leave")) {
    if (kid) {
      const y = D.attStats(D.attendanceOf(kid.id, D.db.settings.year.start, today())), m = D.attStats(D.attendanceOf(kid.id, monthStart(today()), today()));
      const abs = D.attendanceOf(kid.id, D.db.settings.year.start, today()).filter(r => r.status === "A").slice(-5).reverse();
      const who = role === "parent" ? esc(kid.name.split(" ")[0]) + "'s" : "Your";
      return { html: `<p>${who} attendance is <b>${m.counted ? m.rate + "%" : "not recorded yet"}</b> this month and <b>${y.rate}%</b> for the year (${y.P} present, ${y.L} late, ${y.A} absent out of ${y.counted} class days${y.NJ ? `; ${y.NJ} days before joining are not counted` : ""}).</p>${abs.length ? `<p>Recent absences: ${abs.map(r => fmtDate(r.date, { day: true, noYear: true })).join(", ")}.</p>` : "<p>No absences recorded. </p>"}${y.rate < 75 ? `<p style="color:var(--bad)">This is below the 75% the centre expects.</p>` : ""}`, acts: [{ label: "Open attendance calendar", go: "attendance" }], src: SRC.att };
    }
  }

  // exams
  if (has(q, "exam", "test", "unit test", "term")) {
    const sub = subjectIn(q, batchIds.flatMap(b => Object.keys(D.batch(b).subjects)));
    if (!has(q, "mark", "result", "score", "rank", "grade", "how did")) {
      const ups = D.examsFor(batchIds).filter(e => e.date >= today() && e.status === "upcoming" && (!sub || e.subject === sub)).slice(0, 6);
      return { html: ups.length ? `<p>${sub ? `Next ${esc(sub)} exam` : "Upcoming exams"}:</p>${ul(ups.map(e => `<b>${esc(e.subject)}</b> — ${esc(e.title)} · ${fmtDate(e.date, { day: true, noYear: true })} at ${fmtTime(e.start)} · ${e.max} marks${batchIds.length > 1 ? ` · ${esc(D.batch(e.batchId).short)}` : ""}`))}` : `<p>No ${sub ? esc(sub) + " " : ""}exams are scheduled right now.</p>`, acts: [{ label: "Open exams", go: role === "staff" || role === "admin" ? "exams" : "results" }], src: SRC.exam };
    }
  }
  // results
  if (has(q, "mark", "result", "score", "rank", "grade", "perform", "how is", "how did", "doing", "progress", "report card")) {
    if (kid) return kidSummary(kid, q);
  }

  // schedule
  if (has(q, "class", "classes", "schedule", "timetable", "time table", "when", "timing", "start", "end", "finish", "online", "link", "meet", "room", "holiday", /\boff\b/)) {
    if (has(q, "holiday", /\boff\b/, "closed", "leave day")) {
      const d = dateIn(q);
      if (d) { const h = D.db.settings.holidays[d[0]]; const ss = D.sessions({ batchIds }, d[0], d[0]); return { html: `<p>${h ? `${esc(d[1])} is a holiday (<b>${esc(h)}</b>) — no classes.` : ss.length ? `There ${ss.length > 1 ? "are" : "is"} ${ss.length} class${ss.length > 1 ? "es" : ""} on ${esc(d[1])}.` : `No classes are scheduled on ${esc(d[1])}.`}</p>`, src: SRC.sched }; }
      const H = Object.entries(D.db.settings.holidays).filter(([d]) => d >= today()).slice(0, 5);
      return { html: H.length ? `<p>Upcoming holidays:</p>${ul(H.map(([d, n]) => `${fmtDate(d, { day: true })} — ${esc(n)}`))}` : "<p>No more holidays this academic year.</p>", src: SRC.sched };
    }
    const d = dateIn(q) || (has(q, "next class", "next") ? null : [today(), "today"]);
    const sub = subjectIn(q, batchIds.flatMap(b => Object.keys(D.batch(b).subjects)));
    const opt = role === "staff" ? { staffId: D.me.ref } : { batchIds: role === "admin" ? undefined : batchIds };
    let list;
    if (!d || (sub && !dateIn(q))) { list = D.sessions(opt, today(), addDays(today(), 14)).filter(s => !s.cancelled && D.sessionStatus(s) !== "done" && (!sub || s.subject === sub)).slice(0, 1); }
    else list = D.sessions(opt, d[0], d[0]).filter(s => !sub || s.subject === sub);
    if (role === "admin" && list.length > 8) return { html: `<p>${list.length} classes ${esc(d ? d[1] : "")} across all batches. ${list.filter(s => s.changed).length} have changes.</p>`, acts: [{ label: "Open classes", go: "classes" }], src: SRC.sched };
    if (!list.length) return { html: `<p>${d && D.db.settings.holidays[d[0]] ? `${esc(d[1])} is a holiday (${esc(D.db.settings.holidays[d[0]])}).` : `No ${sub ? esc(sub) + " " : ""}classes ${d ? esc(d[1]) : "coming up"}.`}</p>`, acts: [{ label: "Open schedule", go: "schedule" }], src: SRC.sched };
    return {
      html: `<p>${list.length === 1 && (!d || sub) ? "Your next class:" : `Classes ${esc(d ? d[1] : "")}:`}</p>${ul(list.map(s => `<b>${esc(s.subject)}</b> ${s.date !== today() ? fmtDate(s.date, { day: true, noYear: true }) + " · " : ""}${fmtTime(s.start)} – ${fmtTime(s.end)}${s.cancelled ? " <b style='color:var(--bad)'>(cancelled)</b>" : ""} · ${s.mode === "online" ? "online" : esc(s.room)}${role !== "staff" ? ` · ${esc(D.staff(s.staffId)?.name)}` : ` · ${esc(D.batch(s.batchId).short)}`}${s.changed && !s.cancelled ? ` <b style="color:var(--warn)">(changed${s.note ? ": " + esc(s.note) : ""})</b>` : ""}`))}`,
      acts: [...list.filter(s => s.mode === "online" && s.link && !s.cancelled && role === "student").slice(0, 1).map(s => ({ label: `Join ${s.subject} (online)`, go: "schedule" })), { label: "Open schedule", go: "schedule" }], src: SRC.sched
    };
  }

  // teachers / contacting
  if (has(q, "teacher", "teaches", "who takes", "sir", "miss", "maam", "faculty", "message", "contact", "talk to", "speak")) {
    const T = teachersOf(batchIds);
    const sub = subjectIn(q, T.flatMap(t => t.teaches));
    const pick = sub ? T.filter(t => t.teaches.includes(sub)) : T.filter(t => q.includes(t.name.split(" ")[0].toLowerCase()));
    const list = pick.length ? pick : T;
    const acts = role === "parent" ? list.slice(0, 2).map(t => ({ label: `Message ${t.name.split(" ")[0]}`, msg: { contacts: [...T.map(x => ({ role: "staff", ref: x.id, label: `${x.name} — ${x.teaches.join(", ")}` })), { role: "admin", ref: "a1", label: "Smart Up office (admin)" }], preset: { to: `staff|${t.id}`, subject: kid ? `${kid.name.split(" ")[0]} — ` : "" } } }))
      : role === "student" ? [{ label: "Ask a teacher", go: "help" }] : [];
    return { html: `<p>${pick.length ? "" : "Your teachers:"}</p>${ul(list.map(t => `<b>${esc(t.name)}</b> — ${esc(t.teaches.join(", "))} (${esc(t.designation)})`))}`, acts, src: "From the class timetable" };
  }

  // materials / notes / chapter search
  if (has(q, "note", "notes", "material", "chapter", "textbook", "book", "pdf", "worksheet", "study", "syllabus", "revise", "revision", "download")) return materialsAnswer(q, batchIds);

  // notices
  if (has(q, "notice", "announcement", "news", "update", "urgent", "circular")) {
    const n = D.noticesForMe().slice(0, 5);
    return { html: n.length ? ul(n.map(x => `${x.level === "urgent" ? "<b style='color:var(--bad)'>URGENT</b> " : ""}<b>${esc(x.title)}</b>${x.body ? " — " + esc(x.body) : ""} <small class="muted">(${ago(x.at)})</small>`)) : "<p>No notices right now.</p>", acts: [{ label: "Open notices", go: "notices" }], src: SRC.notice };
  }
  // chapter names may be asked directly
  const m = materialsAnswer(q, batchIds, true);
  if (m) return m;
  if (nav) return { html: `<p>I think you're looking for <b>${esc(nav.label)}</b>.</p>`, acts: [{ label: `Open ${nav.label}`, go: nav.id }] };
  return { html: `<p>I couldn't find that in your portal records. Try asking about classes, attendance, exams, ${role === "parent" ? "fees, " : ""}notes or teachers — or I can pass your question to a person.</p>`, acts: [...(role === "parent" || role === "staff" ? [{ label: "Message the office", msg: { contacts: [{ role: "admin", ref: "a1", label: "Smart Up office (admin)" }], preset: { to: "admin|a1", text: raw } } }] : []), { label: "Report a problem", report: raw.slice(0, 200) }] };
}

function navMatch(q) {
  const mod = { parent: 1, student: 1, staff: 1, admin: 1 }[role] && window.__suNav;
  const items = (mod || []).flatMap(g => g.items);
  const words = q.split(" ").filter(w => w.length > 3);
  return items.find(i => q.includes(i.label.toLowerCase())) || items.find(i => words.some(w => i.label.toLowerCase().includes(w) && !["open", "show", "take", "with"].includes(w)));
}

function kidSummary(kid, q) {
  const pub = D.examsFor([kid.batchId]).filter(e => e.status === "published" && e.marks[kid.id] !== undefined);
  const sub = subjectIn(q, Object.keys(D.batch(kid.batchId).subjects));
  const who = role === "parent" ? esc(kid.name.split(" ")[0]) : "You";
  if (!pub.length) return { html: `<p>No results have been published yet.</p>`, src: SRC.exam };
  if (sub) {
    const l = pub.filter(e => e.subject === sub);
    if (!l.length) return { html: `<p>No ${esc(sub)} results yet.</p>` };
    const last = l.at(-1), k = myRank(last, kid.id);
    const avg = Math.round(l.reduce((a, e) => a + (e.marks[kid.id] / e.max) * 100, 0) / l.length);
    return { html: `<p>In <b>${esc(sub)}</b>, ${who} scored <b>${last.marks[kid.id]}/${last.max}</b> (${k.pct}%, grade ${grade(k.pct)}) in ${esc(last.title)} — rank <b>${k.rank} of ${k.of}</b>; class average ${k.avg}%.</p><p>Average across ${l.length} ${esc(sub)} tests: <b>${avg}%</b>.</p>`, acts: [{ label: "Open results", go: "results" }], src: SRC.exam };
  }
  const titles = [...new Set(pub.map(e => e.title))];
  const lastT = titles.at(-1), lastL = pub.filter(e => e.title === lastT);
  const tot = lastL.reduce((a, e) => a + e.marks[kid.id], 0), mx = lastL.reduce((a, e) => a + e.max, 0);
  const subs = [...new Set(pub.map(e => e.subject))].map(s => { const l = pub.filter(e => e.subject === s); return { s, p: l.reduce((a, e) => a + (e.marks[kid.id] / e.max) * 100, 0) / l.length }; }).sort((a, b) => b.p - a.p);
  const att = D.attStats(D.attendanceOf(kid.id, D.db.settings.year.start, today()));
  const prevT = titles.at(-2); let trend = "";
  if (prevT) { const pl = pub.filter(e => e.title === prevT); const pp = pl.reduce((a, e) => a + e.marks[kid.id], 0) / pl.reduce((a, e) => a + e.max, 0) * 100; const d = Math.round(pct(tot, mx) - pp); trend = d >= 0 ? ` — up ${d} points from ${esc(prevT)}` : ` — down ${-d} points from ${esc(prevT)}`; }
  const ups = D.examsFor([kid.batchId]).filter(e => e.status === "upcoming" && e.date >= today());
  return {
    html: `<p><b>${esc(kid.name)}</b> · ${esc(D.batch(kid.batchId).name)}</p>${ul([
      `Latest exam (${esc(lastT)}): <b>${tot}/${mx} · ${pct(tot, mx)}%</b>, grade ${grade(pct(tot, mx))}${trend}`,
      `Strongest: <b>${esc(subs[0].s)}</b> (${Math.round(subs[0].p)}%) · needs most work: <b>${esc(subs.at(-1).s)}</b> (${Math.round(subs.at(-1).p)}%)`,
      `Attendance this year: <b>${att.rate}%</b> (${att.A} absent, ${att.L} late)`,
      ups[0] ? `Next exam: ${esc(ups[0].subject)} ${esc(ups[0].title)} on ${fmtDate(ups[0].date, { day: true, noYear: true })}` : "No exams scheduled"
    ])}<p class="muted small">Tip: ask “How did ${role === "parent" ? esc(kid.name.split(" ")[0]) + " do" : "I do"} in ${esc(subs.at(-1).s)}?” for details.</p>`,
    acts: [{ label: "Open results", go: "results" }, { label: "Attendance", go: "attendance" }], src: `${SRC.exam} · ${SRC.att}`
  };
}

function materialsAnswer(q, batchIds, quiet = false) {
  const hits = [];
  batchIds.forEach(bid => {
    const B = D.batch(bid);
    library(B).forEach(L => L.books.forEach(b => b.parts.forEach(p => p.chapters.forEach(c => {
      const n = c.name.toLowerCase();
      const words = n.split(/[^a-z]+/).filter(w => w.length > 4);
      const score = q.includes(n) ? 10 : words.filter(w => q.includes(w)).length;
      if (score) hits.push({ score, B, subject: L.subject, c, book: b.title, url: p.url, official: p.official, ups: D.db.materials.filter(m => m.batchId === bid && m.chapter === c.name) });
    }))));
  });
  hits.sort((a, b) => b.score - a.score);
  if (!hits.length) {
    if (quiet) return null;
    const sub = subjectIn(q, batchIds.flatMap(b => Object.keys(D.batch(b).subjects)));
    const recent = D.db.materials.filter(m => batchIds.includes(m.batchId) && (!sub || m.subject === sub)).slice(0, 5);
    return { html: `<p>${recent.length ? `Latest ${sub ? esc(sub) + " " : ""}uploads from your teachers:` : "No uploads yet."}</p>${recent.length ? ul(recent.map(m => `<b>${esc(m.title)}</b> — ${esc(m.subject)}${m.chapter ? " · " + esc(m.chapter) : ""} (${ago(m.at)})`)) : ""}<p>Every chapter of your textbooks is in <b>Study materials</b> with a downloadable study sheet and the official textbook PDF.</p>`, acts: [{ label: "Open materials", go: "materials" }], src: SRC.mat };
  }
  const top = hits.slice(0, 3);
  return { html: `<p>I found ${top.length > 1 ? "these chapters" : "this chapter"}:</p>${ul(top.map(h => `<b>${esc(h.c.name)}</b> — ${esc(h.subject)}, ${esc(h.book)} (chapter ${h.c.n})${batchIds.length > 1 ? ` · ${esc(h.B.short)}` : ""}${h.ups.length ? ` · ${h.ups.length} class note${h.ups.length > 1 ? "s" : ""}` : ""} · <a class="link" href="${esc(h.url)}" target="_blank" rel="noopener noreferrer">${h.official ? "textbook PDF" : "official textbook"}</a>`))}`, acts: [{ label: "Open study materials", go: "materials" }], src: SRC.mat };
}

function staffAnswer(q) {
  if (has(q, "pending", "to do", "todo", "tasks", "what should i", "my work", "remaining")) {
    const tasks = [];
    for (let d = addDays(today(), -6); d <= today(); d = addDays(d, 1)) { const ss = D.sessions({ staffId: D.me.ref }, d, d).filter(s => !s.cancelled && (d < today() || D.sessionStatus(s) !== "upcoming")); [...new Set(ss.map(s => s.batchId))].forEach(b => { if (!D.db.attendance[b]?.[d]) tasks.push(`Mark attendance — ${esc(D.batch(b).short)}, ${fmtDate(d, { day: true, noYear: true })}`); }); }
    D.db.exams.filter(e => e.by === D.me.ref && e.status !== "published" && e.date < today()).forEach(e => tasks.push(`Enter/publish marks — ${esc(e.subject)} ${esc(e.title)} (${esc(D.batch(e.batchId).short)})`));
    D.db.paperReq.filter(r => r.status === "pending" && D.db.exams.find(e => e.id === r.examId)?.by === D.me.ref).forEach(r => tasks.push(`Answer-script request — ${esc(D.student(r.studentId).name)}`));
    D.db.assist.filter(a => a.staffId === D.me.ref && a.status === "open").forEach(a => tasks.push(`Reply to ${esc(D.student(a.studentId).name)} (${esc(a.subject)})`));
    return { html: tasks.length ? `<p>You have <b>${tasks.length}</b> thing${tasks.length > 1 ? "s" : ""} pending:</p>${ul(tasks.slice(0, 8))}` : "<p>You're all caught up. Nothing pending!</p>", acts: [{ label: "Attendance", go: "attendance" }, { label: "Exams", go: "exams" }], src: SRC.ops };
  }
  if (has(q, "absent", "who is absent", "who was absent", "missing")) {
    const d = dateIn(q) || [today(), "today"];
    const rows = D.myBatchIds().map(b => ({ b, row: D.db.attendance[b]?.[d[0]] })).filter(x => x.row);
    if (!rows.length) return { html: `<p>Attendance hasn't been marked for your classes ${esc(d[1])} yet.</p>`, acts: [{ label: "Mark attendance", go: "attendance" }] };
    const abs = rows.flatMap(x => Object.entries(x.row).filter(([, v]) => v === "A" || v === "L").map(([sid, v]) => `${esc(D.student(sid)?.name)} — ${v === "A" ? "absent" : "late"} (${esc(D.batch(x.b).short)})`));
    return { html: abs.length ? `<p>${esc(d[1][0].toUpperCase() + d[1].slice(1))}:</p>${ul(abs)}` : `<p>Everyone was present ${esc(d[1])}.</p>`, src: SRC.att };
  }
  if (has(q, "salary", "payslip", "pay slip", "salery")) {
    const s = D.db.payslips.filter(p => p.staffId === D.me.ref).sort((a, b) => b.month.localeCompare(a.month));
    return { html: s[0] ? `<p>Your last payslip (${fmtDate(s[0].month + "-01").slice(3)}): net pay <b>${money(s[0].net)}</b>, paid on ${fmtDate(s[0].paidOn)}. Total this academic year: <b>${money(s.reduce((a, p) => a + p.net, 0))}</b>.</p>` : "<p>No payslips yet.</p>", acts: [{ label: "Open salary", go: "salary" }], src: "From your payslips" };
  }
  if (has(q, "rating", "feedback")) {
    const fb = D.db.feedback.filter(f => f.staffId === D.me.ref && f.date >= addDays(today(), -30));
    return { html: fb.length ? `<p>Your anonymous class rating over the last 30 days is <b>${(fb.reduce((a, f) => a + f.ratings.overall, 0) / fb.length).toFixed(2)} / 5</b> from ${fb.length} ratings.</p>` : "<p>No ratings in the last 30 days.</p>", acts: [{ label: "Open feedback", go: "feedback" }] };
  }
  if (has(q, "fee", "payment", "invoice")) {
    const st = D.db.students.filter(s => D.myBatchIds().includes(s.batchId)).map(s => s.id);
    const inv = D.invoicesFor(st);
    return { html: `<p>For your students: <b>${inv.filter(i => i.status === "unpaid" && i.due < today()).length}</b> overdue invoices, <b>${inv.filter(i => i.status === "pending").length}</b> payments awaiting admin approval.</p><p class="muted small">Payments can be recorded only against an invoice and need admin approval.</p>`, acts: [{ label: "Open fees", go: "fees" }], src: SRC.fees };
  }
  return null;
}

function adminAnswer(q) {
  if (has(q, "briefing", "summary", "overview", "how is the centre", "status")) {
    const c = runChecks(), s = healthScore(c), on = D.online(), ap = D.db.approvals.filter(a => a.status === "pending");
    const t = today(); const rows = D.db.batches.map(b => D.db.attendance[b.id]?.[t]).filter(Boolean); let P = 0, A = 0; rows.forEach(r => Object.values(r).forEach(v => { if (v === "A") A++; else if (v !== "NJ") P++; }));
    const over = D.db.invoices.filter(i => i.status === "unpaid" && i.due < t);
    return { html: `<p><b>Daily briefing · ${fmtDate(t, { day: true, noYear: true })}</b></p>${ul([`${on.length} people online now`, `${ap.length} approvals waiting${ap.length ? ` (${ap.filter(a => a.type === "payment").length} payments)` : ""}`, rows.length ? `Today's attendance: ${pct(P, P + A)}% (${A} absent)` : "Attendance not marked yet today", `${over.length} overdue invoices · ${money(over.reduce((a, i) => a + i.total, 0))}`, `System health ${s}/100${c.filter(x => x.level === "bad").length ? ` — ${c.filter(x => x.level === "bad").map(x => esc(x.title.toLowerCase())).join("; ")}` : ""}`])}`, acts: [{ label: "Approvals", go: "approvals" }, { label: "System health", go: "health" }], src: SRC.ops };
  }
  if (has(q, "approval", "approve", "pending")) {
    const ap = D.db.approvals.filter(a => a.status === "pending");
    return { html: ap.length ? `<p>${ap.length} waiting:</p>${ul(ap.map(a => { const i = D.db.invoices.find(x => x.id === a.ref); return `${{ payment: "Payment", invoice: "Invoice", account: "Admission" }[a.type]} — ${i ? `${esc(D.student(i.studentId).name)} · ${money(i.total)}` : esc(D.student(a.ref)?.name)} (by ${esc(D.nameOf(a.by))}, ${ago(a.at)})`; }))}` : "<p>No approvals waiting.</p>", acts: [{ label: "Open approvals", go: "approvals" }], src: SRC.ops };
  }
  if (has(q, "online", "logged in", "who is on")) {
    const on = D.online();
    return { html: on.length ? `<p>${on.length} online now:</p>${ul(on.map(o => `${esc(o.name)} (${esc(o.role)})`))}` : "<p>Nobody else is online right now.</p>", acts: [{ label: "Logins", go: "logins" }], src: "From live presence" };
  }
  if (has(q, "health", "error", "issues", "problems", "system")) {
    const c = runChecks().filter(x => x.level !== "ok");
    return { html: `<p>Health score <b>${healthScore()}/100</b>.</p>${c.length ? ul(c.map(x => `${x.level === "bad" ? "🔴" : x.level === "warn" ? "🟡" : "🔵"} ${esc(x.title)}`)) : "<p>All checks passed.</p>"}`, acts: [{ label: "Open system health", go: "health" }], src: "From the operations agent" };
  }
  if (has(q, "overdue", "outstanding", "defaulter", "collection", "collected", "fee")) {
    const over = D.db.invoices.filter(i => i.status === "unpaid" && i.due < today());
    const fam = Object.values(over.reduce((a, i) => { (a[i.studentId] ||= { s: D.student(i.studentId), t: 0 }).t += i.total; return a; }, {}));
    const coll = D.db.invoices.filter(i => i.status === "paid").reduce((a, i) => a + i.total, 0);
    return { html: `<p>Collected this year: <b>${money(coll)}</b>. Overdue: <b>${money(over.reduce((a, i) => a + i.total, 0))}</b> from ${fam.length} famil${fam.length === 1 ? "y" : "ies"}:</p>${ul(fam.map(f => `${esc(f.s.name)} (${esc(D.batch(f.s.batchId).short)}) — ${money(f.t)}`))}`, acts: [{ label: "Open finance", go: "finance" }], src: SRC.fees };
  }
  if (has(q, "check in", "check-in", "checkin", "staff today", "late staff", "staff attendance")) {
    const t = today();
    return { html: ul(D.db.staff.map(s => { const l = D.db.staffLog.find(x => x.staffId === s.id && x.date === t); const c = D.sessions({ staffId: s.id }, t, t).filter(x => !x.cancelled); return `<b>${esc(s.name)}</b> — ${l ? `in ${fmtTime(l.in)}` : c.length ? "<span style='color:var(--bad)'>not checked in</span>" : "no classes"}${c.length ? ` · ${c.length} class${c.length > 1 ? "es" : ""}, first ${fmtTime(c[0].start)}` : ""}`; })), acts: [{ label: "Open logins", go: "logins" }], src: "From staff check-ins" };
  }
  if (has(q, "absent", "who is absent", "who was absent")) {
    const d = dateIn(q) || [today(), "today"];
    const abs = D.db.batches.flatMap(b => Object.entries(D.db.attendance[b.id]?.[d[0]] || {}).filter(([, v]) => v === "A").map(([sid]) => `${esc(D.student(sid)?.name)} (${esc(b.short)})`));
    return { html: abs.length ? `<p>Absent ${esc(d[1])}: ${abs.length}</p>${ul(abs)}` : `<p>No absences recorded ${esc(d[1])}.</p>`, acts: [{ label: "Attendance reports", go: "attendance" }], src: SRC.att };
  }
  if (has(q, "how many students", "student count", "strength", "enrol")) {
    return { html: ul(D.db.batches.map(b => `${esc(b.name)}: <b>${D.db.students.filter(s => s.batchId === b.id && s.status === "active").length}</b>`)), src: SRC.ops };
  }
  return null;
}
