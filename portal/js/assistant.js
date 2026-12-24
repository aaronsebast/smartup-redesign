/* Smart Up AI — answers questions from the signed-in person's own portal records,
   opens pages, contacts teachers/the office, and reports problems to the admin.
   It only reads through the same scoped queries the pages use, so it can never reveal
   another family's data. (In production the same tools can be given to an LLM on the server.) */
import * as D from "./db.js";
import { $, $$, esc, fmtDate, fmtMonth, fmtTime, today, addDays, dow, monthStart, money, pct, grade, ago } from "./util.js";
import { icon, toast } from "./ui.js";
import { library } from "./materials.js";
import { newMessage, teachersOf, myRank } from "./views/shared.js";
import { runChecks, healthScore } from "./sentinel.js";
import { classify, explain, TEAM, teamShort, itFix, IT_FIXES, PAYSLIP_HELP, CALL_SCRIPT, OBJECTIONS, objection, WHATSAPP } from "./brain.js";
import { forwardModal } from "./views/ops.js";
import { insights } from "./insights.js";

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
  try { history = JSON.parse(sessionStorage.getItem(KEY()) || "[]"); } catch { history = []; }
  if (!Array.isArray(history)) history = [];
  const open = q => { show(); if (q) ask(q); };
  $("#askBtn").onclick = () => open();
  document.addEventListener("su-ask", e => open(e.detail));
  document.addEventListener("keydown", e => {
    if (e.key === "/" && !/input|textarea|select/i.test(document.activeElement.tagName) && !$(".mdl")) { e.preventDefault(); open(); }
    if (e.key === "Escape" && !$("#ai").hidden && !$(".mdl")) hide();
  });
}
function chips() {
  const dept = D.deptOf();
  if (role === "staff" && dept === "marketing") return ["Who should I call next?", "Call script", "Parent says fees are high", "WhatsApp template", "Team requests", "My open enquiries", "Urgent enquiries"];
  if (role === "staff" && dept === "it") return ["Open IT tickets", "What's escalated?", "How to fix projector no signal", "IT playbook", "System health", "My last payslip"];
  if (role === "staff" && dept === "finance") return ["Fee approvals", "Profit this month", "Payroll status", "Finance requests", "Explain payslip deductions", "Biggest expenses", "Overdue fees"];
  return {
    parent: ["How is my child doing?", "Fees due", "Classes today", "Next exam", "Latest marks", "Message the Maths teacher", "Holidays"],
    student: ["How am I doing?", "My classes today", "Next exam", "Notes for my next chapter", "My attendance", "Who teaches Physics?", "Report a problem"],
    staff: ["What's pending for me?", "My classes today", "Projector not working in my room", "Explain my payslip deductions", "Upcoming exams", "Report a problem"],
    admin: ["Daily briefing", "Route staff requests", "Pending approvals", "Open account Priya", "Who is online?", "System health"]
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
  if (a.forward) forwardModal(a.forward, () => { history.push({ me: false, html: `<p>Sent. The team is notified and you'll see progress in <b>Team requests</b>.</p>`, acts: [{ label: "Open Team requests", go: "tickets" }] }); save(); paint(); });
  if (a.request) {
    try {
      const t = D.newThread({ role: "admin", ref: "a1" }, a.request.subject, a.request.text, a.request.priority);
      const tk = t.ticketId && D.db.tickets.find(x => x.id === t.ticketId);
      history.push({ me: false, html: tk ? `<p>Done — I sent it straight to <b>${esc(D.REQ_DEPTS[tk.dept])}</b>${tk.priority === "urgent" ? " as <b>urgent</b>" : ""}. The team is notified, the admins can see it, and you'll get a notification when it's completed.</p>` : `<p>Sent to the admins${a.request.priority === "urgent" ? " as <b>urgent</b>" : ""} — this one needs their decision. You'll get a notification when they reply.</p>`, acts: [{ label: "Open messages", go: "messages", params: { t: t.id } }] });
    } catch (e) { history.push({ me: false, html: `<p>${esc(e.message)}</p>` }); }
    save(); paint();
  }
  if (a.viewAs) { const [ro, re] = a.viewAs.split("|"); D.viewAs(ro, re).then(() => { history.replaceState(null, "", location.pathname); location.reload(); }, e => toast(e.message, "err")); }
  if (a.copy) { navigator.clipboard?.writeText(a.copy).then(() => toast("Copied — paste it into WhatsApp."), () => toast("Couldn't copy on this browser — select the text and copy it.", "info")); }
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
  const dept = D.deptOf();
  if (role === "staff" && dept !== "teaching") return `<p>Hi ${first}! I'm Smart Up AI. Ask me about ${{ marketing: "enquiries to call, follow-ups and urgent leads", it: "IT tickets, escalations and system health", finance: "profit and loss, payroll, expenses and fee collection" }[dept]}, your team requests, or your own salary.${{ marketing: " I can also give you a call script, answers to parent objections and a WhatsApp template.", it: " I also know step-by-step fixes for projectors, Wi-Fi, printers, laptops and more.", finance: " I can explain any payslip line in plain words." }[dept]}</p><p class="muted small">I only see what your department can see.</p>`;
  const what = { parent: "your child's classes, attendance, marks, fees and teachers", student: "your classes, exams, notes and teachers", staff: "your classes, pending work, students and salary", admin: "approvals, attendance, fees, staff and system health — and I read staff requests and suggest whether IT, Finance or Marketing should handle them" }[role];
  return `<p>Hi ${first}! I'm Smart Up AI. Ask me about ${what}. I can also open pages for you, message a teacher or the office, and report a problem to the admin.${role === "staff" ? " Describe any problem in your own words (English or Manglish) — I'll suggest a fix, or send it to the admin tagged for the right team." : ""}</p><p class="muted small">I only see your own records.</p>`;
}

function answer(raw) {
  const q = norm(raw);
  const kid = kidFor(q);
  const batchIds = D.myBatchIds();

  if (D.canSeePapers() && has(q, "question bank", "question paper", "question papers", "old paper", "old papers", "past paper", "past papers", "previous year", "previous years")) {
    const n = D.papers().filter(p => D.db.batches.some(b => batchIds.includes(b.id) && b.cls === p.cls && b.board === p.board)).length;
    return { html: `<p>Old question papers are in the <b>question bank</b>, by class, exam and year. ${n ? `There ${n === 1 ? "is 1 paper" : `are ${n} papers`} for ${role === "admin" ? "your classes" : role === "staff" ? "the classes you teach" : role === "parent" ? "your child's class" : "your class"}.` : ""}</p>`, acts: [{ label: "Open question bank", go: "papers" }] };
  }
  { const a = brainAnswer(raw, q); if (a) return a; }
  if (role === "admin" || (role === "staff" && D.deptOf() !== "teaching")) { const a = opsAnswer(q); if (a) return a; }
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
    return { html: s[0] ? `<p>Your last payslip (${fmtMonth(s[0].month + "-01")}): net pay <b>${money(s[0].net)}</b>, paid on ${fmtDate(s[0].paidOn)}. Total this academic year: <b>${money(s.reduce((a, p) => a + p.net, 0))}</b>.</p>` : "<p>No payslips yet.</p>", acts: [{ label: "Open salary", go: "salary" }], src: "From your payslips" };
  }
  if (has(q, "rating", "feedback")) {
    const fb = D.db.feedback.filter(f => f.staffId === D.me.ref && f.date >= addDays(today(), -30));
    return { html: fb.length ? `<p>Your anonymous class rating over the last 30 days is <b>${(fb.reduce((a, f) => a + f.ratings.overall, 0) / fb.length).toFixed(2)} / 5</b> from ${fb.length} ratings.</p>` : "<p>No ratings in the last 30 days.</p>", acts: [{ label: "Open feedback", go: "feedback" }] };
  }
  if (has(q, "fee", "payment", "invoice")) {
    const st = D.db.students.filter(s => D.myBatchIds().includes(s.batchId)).map(s => s.id);
    const inv = D.invoicesFor(st);
    return { html: `<p>For your students: <b>${inv.filter(i => i.status === "unpaid" && i.due < today()).length}</b> overdue invoices, <b>${inv.filter(i => i.status === "pending").length}</b> payments awaiting Finance approval.</p><p class="muted small">Payments can be recorded only against an invoice and need admin approval.</p>`, acts: [{ label: "Open fees", go: "fees" }], src: SRC.fees };
  }
  return null;
}

function adminAnswer(q) {
  if (has(q, "briefing", "summary", "overview", "how is the centre", "status")) {
    const c = runChecks(), s = healthScore(c), on = D.online(), ap = D.approvalsForMe().filter(a => a.status === "pending");
    const t = today(); const rows = D.db.batches.map(b => D.db.attendance[b.id]?.[t]).filter(Boolean); let P = 0, A = 0; rows.forEach(r => Object.values(r).forEach(v => { if (v === "A") A++; else if (v !== "NJ") P++; }));
    const over = D.db.invoices.filter(i => i.status === "unpaid" && i.due < t);
    return { html: `<p><b>Daily briefing · ${fmtDate(t, { day: true, noYear: true })}</b></p>${ul([`${on.length} ${on.length === 1 ? "person" : "people"} online now`, ap.length ? `${ap.length} new admission${ap.length === 1 ? "" : "s"} waiting for you` : "No admissions waiting", rows.length ? `Today's attendance: ${pct(P, P + A)}% (${A} absent)` : "Attendance not marked yet today", `${over.length} overdue invoices · ${money(over.reduce((a, i) => a + i.total, 0))}`, `System health ${s}/100${c.filter(x => x.level === "bad").length ? ` — ${c.filter(x => x.level === "bad").map(x => esc(x.title.toLowerCase())).join("; ")}` : ""}`])}`, acts: [{ label: "New admissions", go: "approvals" }, { label: "AI autopilot", go: "autopilot" }, { label: "System health", go: "health" }], src: SRC.ops };
  }
  if (has(q, "approval", "approve", "pending")) {
    const ap = D.approvalsForMe().filter(a => a.status === "pending");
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

/* ---------------- office departments (and admin): enquiries, IT, finance ---------------- */
function opsAnswer(q) {
  const dept = role === "admin" ? "admin" : D.deptOf();
  const lead = l => `<b>${esc(l.name)}</b> · ${esc(l.phone)} · ${esc(l.interest)} — ${esc(D.LEAD_STATUS[l.status])}${D.leadOverdue(l) ? " (3+ days!)" : ""}`;
  if ((dept === "admin" || dept === "marketing") && has(q, "enquir", "lead", "call next", "who should i call", "follow up", "follow-up", "calls")) {
    const all = D.leadsForMe();
    if (has(q, "urgent", "overdue", "3 days", "late")) { const l = all.filter(D.leadOverdue); return { html: l.length ? `<p>${l.length} enquir${l.length > 1 ? "ies have" : "y has"} been pending for more than 3 days:</p>${ul(l.slice(0, 6).map(lead))}` : "<p>No enquiry is overdue. Everything has been followed up within 3 days.</p>", acts: [{ label: "Open enquiries", go: dept === "admin" ? "enquiries" : "leads", params: { status: "urgent" } }], src: SRC.ops }; }
    if (has(q, "team", "week") && dept === "marketing") { const wk = Date.now() - 7 * 864e5; const t = D.db.staff.filter(s => s.dept === "marketing").map(s => ({ s, n: all.reduce((a, l) => a + l.history.filter(h => h.by.ref === s.id && h.action === "Called" && h.at > wk).length, 0) })).sort((a, b) => b.n - a.n); return { html: `<p>Calls logged in the last 7 days:</p>${ul(t.map(x => `<b>${esc(x.s.name)}</b> — ${x.n}`))}`, src: SRC.ops }; }
    if (has(q, "my", "mine") && dept === "marketing") { const l = all.filter(x => x.claimedBy === D.me.ref && x.status !== "completed"); return { html: l.length ? `<p>You're handling ${l.length} open enquir${l.length > 1 ? "ies" : "y"}:</p>${ul(l.slice(0, 8).map(lead))}` : "<p>You have no open enquiries. Pick one from the team pool.</p>", acts: [{ label: "Open enquiries", go: "leads" }], src: SRC.ops }; }
    const next = all.filter(l => l.status !== "completed" && (dept === "admin" || !l.claimedBy)).sort((a, b) => (D.leadOverdue(b) - D.leadOverdue(a)) || a.at - b.at);
    return { html: next.length ? `<p>${dept === "admin" ? `${all.filter(l => l.status !== "completed").length} open enquiries · ${all.filter(l => !l.shared).length} not yet sent to marketing.` : "Call these next (oldest and urgent first):"}</p>${ul(next.slice(0, 5).map(lead))}` : "<p>No open enquiries right now.</p>", acts: [{ label: "Open enquiries", go: dept === "admin" ? "enquiries" : "leads" }], src: SRC.ops };
  }
  if ((dept === "admin" || dept === "it") && has(q, "ticket", "it support", "escalat", "it team", "team request", "finance request", "marketing request")) {
    const team = dept === "admin" ? (has(q, "finance") ? "finance" : has(q, "marketing") ? "marketing" : has(q, "it ", "it support", "it team", "ticket") && !has(q, "team request") ? "it" : null) : null;
    const a = D.ticketsForMe(team || undefined).filter(t => t.status !== "done");
    const l = has(q, "escalat", "overdue") ? a.filter(D.ticketOverdue) : has(q, "my", "mine") ? a.filter(t => t.claimedBy === D.me.ref) : a;
    return { html: l.length ? `<p>${l.length} ${dept === "admin" ? (team ? esc(D.REQ_DEPTS[team]) + " request" : "team request") : "ticket"}${l.length > 1 ? "s" : ""}:</p>${ul(l.map(t => `${dept === "admin" && !team ? `<span class="aichip aichip--${D.tdept(t)}">${teamShort(D.tdept(t))}</span> ` : ""}<b>${esc(t.title)}</b> — ${esc(D.TICKET_STATUS[t.status])}${D.ticketOverdue(t) ? " · escalated (3+ days)" : ""}${t.claimedBy ? " · " + esc(D.staff(t.claimedBy)?.name) : ""}`))}` : "<p>Nothing open in that list.</p>", acts: [{ label: dept === "admin" ? "Open Team requests" : "Open IT tickets", go: "tickets", params: team ? { dept: team } : undefined }], src: SRC.ops };
  }
  if ((dept === "admin" || dept === "finance") && has(q, "profit", "loss", "p&l", "income", "expense", "expenses", "spending", "payroll", "salaries", "biggest")) {
    if (has(q, "payroll", "salaries")) {
      const m = new Date().toISOString().slice(0, 7), list = D.payslipsFor(m);
      const c = s => list.filter(p => p.status === s).length;
      return { html: list.length ? `<p>Payroll for this month: <b>${c("paid")}</b> paid · <b>${c("submitted")}</b> waiting for admin · <b>${c("draft") + c("rejected")}</b> drafts${c("rejected") ? ` (${c("rejected")} sent back)` : ""}.</p>` : "<p>This month's payslips haven't been prepared yet.</p>", acts: [{ label: dept === "admin" ? "Payslip approvals" : "Open payroll", go: "payroll" }], src: "From payroll" };
    }
    const pl = D.profitLoss(); const cur = pl.at(-1) || { income: 0, salaries: 0, costs: 0, net: 0 }; const ytd = pl.reduce((a, r) => a + r.net, 0);
    if (has(q, "biggest", "expense", "expenses", "spending")) { const cats = {}; pl.forEach(r => Object.entries(r.byCat).forEach(([k, v]) => (cats[k] = (cats[k] || 0) + v))); cats.Salaries = pl.reduce((a, r) => a + r.salaries, 0); const top = Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 5); return { html: `<p>Biggest costs this academic year:</p>${ul(top.map(([k, v]) => `<b>${esc(k)}</b> — ${money(v)}`))}`, acts: [{ label: "Open expenses", go: dept === "admin" ? "pl" : "expenses" }], src: "From expenses & payroll" }; }
    return { html: `<p>This month: income <b>${money(cur.income)}</b>, spending <b>${money(cur.salaries + cur.costs)}</b> → <b>${cur.net >= 0 ? "profit" : "loss"} of ${money(Math.abs(cur.net))}</b>.<br>Year to date: ${ytd >= 0 ? "profit" : "loss"} of <b>${money(Math.abs(ytd))}</b>.</p>`, acts: [{ label: "Profit & loss", go: dept === "admin" ? "pl" : "home" }], src: "From approved fees, payroll and expenses" };
  }
  if (dept === "finance" && has(q, "overdue", "fee", "fees", "collection")) {
    const o = D.db.invoices.filter(i => i.status === "unpaid" && i.due < new Date().toISOString().slice(0, 10));
    return { html: `<p>${o.length} overdue invoices totalling <b>${money(o.reduce((a, i) => a + i.total, 0))}</b>.</p>`, acts: [{ label: "Fee collection", go: "fees" }], src: SRC.fees };
  }
  if (dept === "it" && has(q, "health", "system")) return { html: "<p>The System status page shows every check the operations agent runs.</p>", acts: [{ label: "Open system status", go: "health" }] };
  return null;
}

/* ---------------- Smart Up AI brain: routing, playbooks, self-help ---------------- */
const TEAMS3 = ["it", "finance", "marketing"];
const steps = a => `<ol class="ai__steps">${a.map(x => `<li>${esc(x)}</li>`).join("")}</ol>`;
function brainAnswer(raw, q) {
  const dept = role === "admin" ? "admin" : role === "staff" ? D.deptOf() : role;
  // --- students & parents: AI progress report
  if ((role === "student" || role === "parent") && has(q, "progress", "improv", "weak", "strong", "trend", "how am i doing", "how is", "doing", "overall", "average", "study plan", "focus")) {
    const kid = role === "student" ? D.student(D.me.ref) : (D.myStudents().find(k => q.includes(k.name.split(" ")[0].toLowerCase())) || D.myStudents()[0]);
    const I = kid && insights(kid.id);
    if (I && !I.empty) return { html: `${I.say.slice(0, 2).map(x => `<p>${x.text}</p>`).join("")}${ul([`Best: <b>${esc(I.best.subject)}</b> ${I.best.avg}% · Focus: <b>${esc(I.weak.subject)}</b> ${I.weak.avg}%`, ...I.plan.slice(0, 2).map(p => `<b>${esc(p.title)}</b> — ${esc(p.text)}`)])}`, acts: [{ label: role === "student" ? "Open my progress" : "Open progress report", go: "progress" }, { label: "Teacher reviews", go: "reviews" }], src: "Smart Up AI · from published results" };
  }
  // --- finance: fee approvals
  if (dept === "finance" && has(q, "approval", "approve", "pending payment", "verify payment", "fee payments")) {
    const l = D.approvalsForMe().filter(a => a.status === "pending");
    return { html: l.length ? `<p>${l.length} waiting for you:</p>${ul(l.map(a => { const i = D.db.invoices.find(x => x.id === a.ref); return `${a.type === "payment" ? "Payment" : "Invoice"} · ${esc(i?.no || "")} · ${esc(D.student(i?.studentId)?.name || "")} · <b>${money(i?.total || 0)}</b> (by ${esc(D.nameOf(a.by))})`; }))}` : "<p>No fee approvals waiting.</p>", acts: [{ label: "Open Fee approvals", go: "approvals" }], src: SRC.ops };
  }
  // --- admin: open anyone's portal
  if (role === "admin" && has(q, "open account", "view as", "login as", "log in as", "sign in as", "open portal", "see as", "open the portal", "act as")) {
    const words = q.split(" ").filter(w => w.length > 2 && !["open", "account", "view", "login", "log", "sign", "portal", "the", "see", "act", "for"].includes(w));
    const all = [...D.db.staff.map(p => ({ role: "staff", p })), ...D.db.students.filter(x => x.status === "active").map(p => ({ role: "student", p })), ...D.db.parents.filter(x => x.status === "active").map(p => ({ role: "parent", p }))];
    const hits = all.filter(x => words.some(w => x.p.name.toLowerCase().includes(w))).slice(0, 5);
    return { html: hits.length ? `<p>Open whose portal? No password needed — it's recorded in the activity log.</p>` : `<p>Tell me a name, e.g. “open account Priya”. Or use <b>Open any account</b> on the home page.</p>`, acts: hits.map(x => ({ label: `${x.p.name} (${x.role})`, viewAs: `${x.role}|${x.p.id}` })), src: "Admin tools" };
  }
  // --- admin: triage every open staff request
  if (role === "admin" && has(q, "triage", "route", "routing", "which team", "who should handle", "suggest team", "staff requests", "open requests", "pending requests", "unrouted")) {
    const rest = q.replace(/\b(triage|route|routing|which team|who should handle|suggest team|should|this|the|a|to|for|is|it|staff requests|open requests|pending requests)\b/g, " ").trim();
    if (rest.split(" ").filter(w => w.length > 2).length < 3) {
      const open = D.threadsForMe().filter(t => t.kind === "staff-admin" && t.status !== "resolved" && !t.ticketId);
      if (!open.length) return { html: "<p>No staff request is waiting to be routed — everything is answered or already with a team.</p>", acts: [{ label: "Open Team requests", go: "tickets" }] };
      const rows = open.map(t => { const detail = t.msgs.filter(m => m.from.role !== "admin").map(m => m.text).join("\n\n"); return { t, detail, c: classify(t.subject, detail) }; });
      return {
        html: `<p>I read all <b>${open.length}</b> open staff request${open.length > 1 ? "s" : ""}. My suggestions:</p>${ul(rows.map(({ t, c }) => `<b>${esc(t.subject)}</b> <span class="muted">(${esc(D.nameOf(t.a))})</span><br><span class="aichip aichip--${c.dept}">${TEAMS3.includes(c.dept) ? teamShort(c.dept) : "Your decision"}</span> <small class="muted">${esc(explain(c))}</small>`))}<p class="muted small">${rows.some(x => TEAMS3.includes(x.c.dept)) ? "Tap to review and send — you can change the team first. " : ""}${rows.some(x => !TEAMS3.includes(x.c.dept)) ? "Leave, timetable and academic requests stay with you — open them to reply." : ""}</p>`,
        acts: rows.filter(x => TEAMS3.includes(x.c.dept)).slice(0, 5).map(({ t, c, detail }) => ({ label: `${t.subject.length > 26 ? t.subject.slice(0, 26) + "…" : t.subject} → ${teamShort(c.dept)}`, forward: { dept: c.dept, ai: c, threadId: t.id, title: c.title, detail, priority: c.urgent || t.priority === "urgent" ? "urgent" : "normal" } }))
          .concat(rows.filter(x => !TEAMS3.includes(x.c.dept)).slice(0, 3).map(({ t }) => ({ label: `Open “${t.subject.length > 24 ? t.subject.slice(0, 24) + "…" : t.subject}”`, go: `messages?t=${t.id}` }))),
        src: "Smart Up AI · request routing"
      };
    }
    const c = classify(raw, raw);
    if (TEAMS3.includes(c.dept)) return routeReply(c, raw);
    return { html: `<p>That one isn't IT, Finance or Marketing — it's an <b>admin decision</b> (${esc(explain(c))}).</p>` , src: "Smart Up AI · request routing" };
  }
  // --- team request lists for finance / marketing staff
  if ((dept === "finance" || dept === "marketing") && has(q, "request", "requests", "tasks", "jobs", "assigned")) {
    const l = D.ticketsForMe().filter(t => t.status !== "done");
    return { html: l.length ? `<p>${l.length} open request${l.length > 1 ? "s" : ""} for ${esc(TEAM[dept])}:</p>${ul(l.map(t => `<b>${esc(t.title)}</b> — ${esc(D.TICKET_STATUS[t.status])}${t.claimedBy ? " · " + esc(D.staff(t.claimedBy)?.name) : ""}${D.ticketOverdue(t) ? " · <b>3+ days</b>" : ""}`))}` : `<p>No open requests for ${esc(TEAM[dept])}.</p>`, acts: [{ label: "Open Team requests", go: "requests" }], src: SRC.ops };
  }
  // --- IT playbook: how to fix
  if (has(q, "fix", "troubleshoot", "repair", "reset", "not working", "stopped", "doesnt work", "does not work", "not connecting", "cant", "cannot", "problem", "issue", "poyi", "illa", "broken", "error", "no signal", "jam", "hang", "slow", "dead", "how to", "how do i") && !has(q, "profit", "revenue", "income", "expense", "payslip", "salary", "fee", "enquir", "lead")) {
    const f = itFix(q);
    if (f) {
      const c = classify(raw, raw);
      const canSend = role === "staff" && dept !== "it";
      return {
        html: `<p><b>${esc(f.t)}</b> — try these first (usually fixes it in 2 minutes):</p>${steps(f.steps)}${canSend ? `<p class="muted small">Still not working? I'll send it straight to <b>IT support</b>${c.urgent ? " as urgent" : ""}.</p>` : role === "admin" ? `<p class="muted small">Needs a technician? Create a request for IT support.</p>` : ""}`,
        acts: canSend ? [{ label: "Still broken — send to IT", request: { subject: raw.slice(0, 80), text: raw, priority: c.urgent ? "urgent" : "normal", dept: "it" } }] : role === "admin" ? [{ label: "Create request for IT", forward: { dept: "it", ai: c, title: raw.slice(0, 120), detail: raw, priority: c.urgent ? "urgent" : "normal" } }] : dept === "it" ? [{ label: "Open IT tickets", go: "tickets" }] : [],
        src: "Smart Up AI · IT playbook"
      };
    }
  }
  if (dept === "it" && has(q, "playbook", "guides", "common problems", "what can i fix")) return { html: `<p>I have step-by-step guides for:</p>${ul(IT_FIXES.map(f => esc(f.t)))}<p class="muted small">Ask e.g. “how to fix projector no signal”.</p>`, src: "Smart Up AI · IT playbook" };
  // --- payslip explained (any staff)
  if (role === "staff" && has(q, "explain", "why", "what is", "meaning", "deduct", "deduction", "pf", "lop", "loss of pay", "professional tax", "net pay") && has(q, "payslip", "salary", "pay", "deduct", "deduction", "pf", "lop", "tax")) {
    const me = D.staff(D.me.ref), p = D.db.payslips.filter(x => x.staffId === me.id && x.status === "paid").sort((a, b) => b.month.localeCompare(a.month))[0];
    return {
      html: `${p ? `<p>Your latest payslip (${esc(fmtMonth(p.month + "-01"))}): basic ${money(p.basic)} + allowance ${money(p.allowance)}${p.bonus ? ` + bonus ${money(p.bonus)}` : ""} − PF ${money(p.pf)} − professional tax ${money(p.pt)}${p.lop ? ` − loss of pay ${money(p.lop)}` : ""} = <b>${money(p.net)}</b>.</p>` : ""}${ul(PAYSLIP_HELP.map(([k, v]) => `<b>${esc(k)}</b> — ${esc(v)}`))}<p class="muted small">Something wrong? I'll send it straight to Finance.</p>`,
      acts: [{ label: "Something's wrong — send to Finance", request: { subject: `Payslip query${p ? " — " + fmtMonth(p.month + "-01") : ""}`, text: raw, priority: "normal", dept: "finance" } }, { label: "Open my salary", go: "salary" }],
      src: "Smart Up AI · payroll guide"
    };
  }
  // --- marketing playbook
  if (dept === "marketing" || role === "admin") {
    if (has(q, "script", "what to say", "how to talk", "how should i call", "call tips", "pitch")) return { html: `<p>A call that converts — five steps:</p>${steps(CALL_SCRIPT)}<p class="muted small">Ask me about objections too: “parent says fees are high”.</p>`, acts: [{ label: "Who should I call next?", ask: "Who should I call next?" }], src: "Smart Up AI · admissions playbook" };
    if (has(q, "objection", "says", "parent said", "they said", "too expensive", "high fee", "fees are high", "think about it", "not interested", "already", "far")) {
      const o = objection(q);
      if (o) return { html: `<p><b>${esc(o.t)}</b></p><p>${esc(o.a)}</p>`, acts: [{ label: "Full call script", ask: "call script" }], src: "Smart Up AI · admissions playbook" };
      return { html: `<p>Common objections and answers:</p>${ul(OBJECTIONS.map(o => `<b>${esc(o.t)}</b> — ${esc(o.a)}`))}`, src: "Smart Up AI · admissions playbook" };
    }
    if (has(q, "whatsapp", "message template", "template", "sms")) { const text = WHATSAPP(""); return { html: `<p>WhatsApp message (fill in the day and time):</p><pre class="ai__pre">${esc(text)}</pre>`, acts: [{ label: "Copy message", copy: text }], src: "Smart Up AI · admissions playbook" }; }
    if (has(q, "fee for", "fees for", "fee of", "how much", "fee structure", "course fee", "batch fee")) {
      const m = q.match(/\b(7|8|9|10|11|12)\b/), n = m ? +m[1] : has(q, "plus one", "plus 1") ? 11 : has(q, "plus two", "plus 2") ? 12 : 0;
      const rows = D.db.batches.filter(b => !n || b.cls === n).map(b => `<b>${esc(b.name)}</b> — ${money(b.fee)} / year (10 instalments of ${money(Math.round(b.fee / 10))})`);
      return { html: `<p>Current batches and fees:</p>${ul(rows)}`, src: "From classes & fees" };
    }
  }
  // --- anyone (staff) describing a request in their own words → route it
  if (role === "staff" && raw.length > 18) {
    const c = classify(raw, raw);
    if (TEAMS3.includes(c.dept) && c.confidence >= 0.7 && c.dept !== dept && has(q, "please", "need", "want", "can you", "could", "help", "issue", "problem", "not", "wrong", "request", "arrange", "urgent", "pls", "kindly")) {
      return {
        html: `<p>This sounds like something for <b>${esc(TEAM[c.dept])}</b>.</p><p class="muted small">${esc(explain(c))}</p><p>I can send it now${c.urgent ? " as urgent" : ""} — it goes straight to ${esc(TEAM[c.dept])} and the admins can see it. You'll be told when it's done.</p>`,
        acts: [{ label: `Send to ${teamShort(c.dept)} now`, request: { subject: c.title.slice(0, 80), text: raw, priority: c.urgent ? "urgent" : "normal", dept: c.dept } }],
        src: "Smart Up AI · request routing"
      };
    }
  }
  // --- admin typed a request in plain words → create one for the right team
  if (role === "admin" && raw.length > 25 && has(q, "need", "please", "arrange", "get someone", "ask someone", "make sure", "prepare", "send to", "assign", "wrong", "broken", "not working", "issue", "problem", "complain") && !has(q, "how many", "show me", "list", "who is", "briefing")) {
    const c = classify(raw, raw);
    if (TEAMS3.includes(c.dept) && c.confidence >= 0.7) return routeReply(c, raw);
  }
  return null;
}

function routeReply(c, raw) {
  return { html: `<p>That's a job for <b>${esc(TEAM[c.dept])}</b>${c.urgent ? " — and it sounds <b>urgent</b>" : ""}.</p><p class="muted small">${esc(explain(c))}</p>`, acts: [{ label: `Create request for ${teamShort(c.dept)}`, forward: { dept: c.dept, ai: c, title: c.title, detail: raw, priority: c.urgent ? "urgent" : "normal" } }, ...TEAMS3.filter(x => x !== c.dept).map(x => ({ label: `No — ${teamShort(x)}`, forward: { dept: x, ai: c, title: c.title, detail: raw } }))], src: "Smart Up AI · request routing" };
}
