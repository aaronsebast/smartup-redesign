/* Admin portal — owner view: approvals, people, classes, reports, finance, logs, health, academic year. */
import { papersView } from "./papers.js";
import * as D from "../db.js";
import { $, $$, esc, fmtDate, fmtTime, fmtMonth, today, addDays, monthStart, monthEnd, addMonths, ago, money, pct, grade, fmtStamp, monthKey, dow, download, iso } from "../util.js";
import { icon, card, empty, pill, status, stat, tabs, table, wireTables, modal, formModal, field, sel, toast, avatarImg, confirm1, confirm2, attDot, attBar, attLegend, attCalendar, hbars, columns, line, ring, ATT_LABEL } from "../ui.js";
import { head, sessRow, daysList, messagesView, noticeList, profileView, stars, resultsView } from "./shared.js";
import { editSession, extraClass, admissionModal, marksModal, rankModal, scriptsModal, examModal, invoiceModal, paymentModal, noticeModal, feedbackReport, payslipDoc, invStatus } from "./staff.js";
import { invoiceDoc, receiptDoc } from "./parent.js";
import { runChecks, healthScore } from "../sentinel.js";
import { clearFiles } from "../files.js";
import { countChapters } from "../materials.js";
import { workbook } from "../report.js";
import { classify, explain, teamShort, TEAM } from "../brain.js";
import { approvalsView, apRow, wireAp, approve } from "./approve.js";
import { autopilotView, feed, wireFeed, decisions, returned, unsure, keptLeads, aiTickets } from "./autopilot.js";
import { openLead, openTicket, leadsView, leadRow, wireLeads, ticketsView, ticketRow, wireTickets, forwardModal, payrollApprovals, plView, siteCard, wireSite } from "./ops.js";
import { dayBoard, boardDay, wireBoard, flow } from "../board.js";
import { broadcastView } from "./broadcast.js";
import { calendarView } from "./calendar.js";
import { student360 } from "./student360.js";
import { celebrate } from "../motion.js";
import { editorView, editRecord, editYear } from "./editor.js";
import { arrange, homeModal } from "./arrange.js";

export const home = "home";
const pendingAp = () => D.approvalsForMe().filter(a => a.status === "pending");
const urgentThreads = () => D.threadsForMe().filter(t => t.priority === "urgent" && t.status !== "resolved" && !t.ticketId);
const active = () => D.db.students.filter(s => s.status === "active");
const ROLE = { parent: "Parent", student: "Student", staff: "Staff", admin: "Admin", system: "System", unknown: "Unknown" };
const odLeads = () => D.db.leads.filter(D.leadOverdue);
/* ---- Smart Up AI: read staff requests and suggest the right team ---- */
const TEAMS = ["it", "finance", "marketing"];
const aiCache = new Map();
function aiFor(t) {
  if (!t || t.kind !== "staff-admin") return null;
  const text = t.msgs.filter(m => m.from.role !== "admin").map(m => m.text).join("\n");
  const key = t.id + "|" + text.length;
  if (!aiCache.has(key)) aiCache.set(key, classify(t.subject, text));
  return aiCache.get(key);
}
const openRequests = () => D.threadsForMe().filter(t => t.kind === "staff-admin" && t.status !== "resolved");
function aiBanner(t) {
  if (t.kind !== "staff-admin") return "";
  const tk = t.ticketId && D.db.tickets.find(x => x.id === t.ticketId);
  if (tk) return `<div class="aisug aisug--done"><span class="aisug__i">${icon("check")}</span><div class="aisug__t"><b>With ${esc(D.REQ_DEPTS[D.tdept(tk)])}</b> · ${esc(D.TICKET_STATUS[tk.status])}${tk.claimedBy ? ` · ${esc(D.staff(tk.claimedBy)?.name)}` : ""}<small>Sent ${ago(tk.forwardedAt)}${tk.ai ? ` · AI suggestion ${tk.ai.followed ? "followed" : "overridden"}` : ""}</small></div><div class="aisug__b"><a class="btn btn--ghost btn--sm" href="#/tickets?dept=${D.tdept(tk)}">Open</a></div></div>`;
  if (t.status === "resolved") return "";
  const c = aiFor(t), team = TEAMS.includes(c.dept);
  return `<div class="aisug aisug--${c.dept}"><span class="aisug__i">${icon("spark")}</span><div class="aisug__t"><b>Smart Up AI</b> ${team ? `suggests <b>${esc(TEAM[c.dept])}</b>` : c.dept === "academic" ? "— this needs your decision (leave / timetable / academics)" : "— no team match; reply or decide yourself"}<small>${esc(explain(c))}</small></div>
    <div class="aisug__b">${team ? `<button class="btn btn--primary btn--sm" data-route="${c.dept}">${icon("send")} Send to ${teamShort(c.dept)}</button>` : ""}${TEAMS.filter(x => x !== c.dept).map(x => `<button class="btn btn--ghost btn--sm" data-route="${x}">${teamShort(x)}</button>`).join("")}</div></div>`;
}
function wireAi(root, t, rerender) {
  $$("[data-route]", root).forEach(b => b.onclick = () => {
    const c = aiFor(t);
    forwardModal({ dept: b.dataset.route, ai: c, threadId: t.id, title: c.title, detail: t.msgs.filter(m => m.from.role !== "admin").map(m => m.text).join("\n\n"), priority: c.urgent || t.priority === "urgent" ? "urgent" : "normal" }, rerender);
  });
}
function triageCard() {
  const list = openRequests().filter(t => !t.ticketId).map(t => ({ t, c: aiFor(t) }));
  if (!list.length) return "";
  return `<div class="card"><div class="card__h"><h3>${icon("spark")} Smart Up AI · request triage</h3>${pill(list.length + " open", "info")}</div><div class="card__b"><p class="muted small" style="margin-bottom:10px">Every staff request is read by the AI and matched to the team that should handle it. One tap sends it — you can change the team before sending.</p>
    <ul class="leads">${list.map(({ t, c }) => `<li class="lead ${t.priority === "urgent" ? "is-urgent" : ""}"><div class="lead__main"><b>${t.priority === "urgent" ? pill("Urgent", "urgent") + " " : ""}${esc(t.subject)}</b><small>${esc(D.nameOf(t.a))} · ${ago(t.msgs.at(-1).at)}</small><small class="muted">${icon("spark")} ${esc(explain(c))}</small></div>
      <div class="lead__meta"><span class="aichip aichip--${c.dept}">${TEAMS.includes(c.dept) ? teamShort(c.dept) : "Your call"}</span></div>
      <div class="lead__act">${TEAMS.includes(c.dept) ? `<button class="btn btn--primary btn--sm" data-tri="${t.id}" data-d="${c.dept}">${icon("send")} Send to ${teamShort(c.dept)}</button>` : ""}<a class="btn btn--ghost btn--sm" href="#/messages?t=${t.id}">Open</a></div></li>`).join("")}</ul></div></div>`;
}
const newLeads = () => D.db.leads.filter(l => !l.shared && l.status !== "completed");
const odTickets = () => D.db.tickets.filter(D.ticketOverdue);
const payWaiting = () => D.db.payslips.filter(p => p.status === "submitted");
const teaching = () => D.db.staff.filter(s => (s.dept || "teaching") === "teaching");
const subjectsAll = () => [...new Set(D.db.batches.flatMap(b => Object.keys(b.subjects)))].sort();

export const nav = [
  { items: [
    { id: "home", label: "Dashboard", icon: "grid" },
    { id: "calendar", label: "Calendar", icon: "calendar" },
    { id: "send", label: "Send a message", icon: "send", badge: () => D.db.broadcasts.filter(b => b.status === "scheduled").length },
    { id: "edit", label: "Edit any record", icon: "edit" }
  ] },
  { group: "To approve", items: [
    { id: "approvals", label: "New admissions", icon: "shield", badge: () => pendingAp().length, urgent: () => pendingAp().length > 0 },
    { id: "payroll", label: "Payslips", icon: "briefcase", badge: () => payWaiting().length, urgent: () => payWaiting().length > 0 },
    { id: "messages", label: "Staff requests", icon: "inbox", badge: () => D.threadsForMe().filter(t => t.status !== "resolved" && t.kind === "staff-admin" && !t.ticketId).length, urgent: () => urgentThreads().length > 0 },
    { id: "autopilot", label: "AI autopilot", icon: "spark", badge: () => decisions(), urgent: () => decisions() > 0 }
  ] },
  { group: "People and classes", items: [
    { id: "people", label: "People", icon: "users" },
    { id: "classes", label: "Classes and timetable", icon: "clock" },
    { id: "attendance", label: "Attendance", icon: "checks" },
    { id: "exams", label: "Exams and results", icon: "clipboard" },
    { id: "papers", label: "Question bank", icon: "file" }
  ] },
  { group: "Office", items: [
    { id: "enquiries", label: "Enquiries", icon: "phone", badge: () => odLeads().length || newLeads().length, urgent: () => odLeads().length > 0 },
    { id: "tickets", label: "Team requests", icon: "tool", badge: () => D.db.tickets.filter(t => t.status !== "done").length, urgent: () => odTickets().length > 0 },
    { id: "finance", label: "Fees", icon: "wallet" },
    { id: "pl", label: "Profit and loss", icon: "chart" },
    { id: "notices", label: "Notices", icon: "bell" },
    { id: "feedback", label: "Feedback and complaints", icon: "star", badge: () => D.db.complaints.filter(c => c.status === "open").length }
  ] },
  { group: "Control", closed: true, items: [
    { id: "logins", label: "Sign-ins and who is online", icon: "activity" },
    { id: "audit", label: "Activity log", icon: "layers" },
    { id: "health", label: "System health", icon: "pulse", badge: () => runChecks().filter(f => f.level === "bad").length, urgent: () => true },
    { id: "year", label: "Academic year", icon: "archive" }
  ] }
];

export function urgent() {
  const out = urgentThreads().map(t => ({ title: `URGENT from ${D.nameOf(t.a)}: ${t.subject}`, text: t.msgs.at(-1).text, go: `messages?t=${t.id}` }));
  const r = returned(); if (r.length) out.push({ title: `${r.length} error report${r.length > 1 ? "s" : ""} from the teams`, text: r.map(x => x.title).join(" · "), go: "autopilot" });
  return out;
}

/* Everything waiting for the admin, most serious first, each with its action beside it. */
function queue(ctx) {
  const out = [], t = today(), go = ctx.go, re = ctx.refresh;
  const told = k => sessionStorage.getItem("su-told-" + k) === t, tell = k => sessionStorage.setItem("su-told-" + k, t);
  const remind = (key, label, fn) => told(key) ? { label: "Reminded", done: true } : { label, main: true, run: () => { try { tell(key); fn(); toast("Reminder sent."); } catch (e) { toast(e.message, "err"); } } };
  urgentThreads().forEach(x => out.push({ bad: true, icon: "flag", title: esc(x.subject), sub: `Urgent, from ${esc(D.nameOf(x.a))}, ${ago(x.msgs.at(-1).at)}`, acts: [{ label: "Reply", main: true, run: () => go("messages", { t: x.id }) }] }));
  returned().forEach(x => out.push({ bad: true, icon: "flagx", title: esc(x.title), sub: `${esc(D.REQ_DEPTS[x.returned.from] || "A team")} says this isn't for them: ${esc(x.returned.reason)}`, acts: [{ label: "Decide", main: true, run: () => openTicket(x.id, re) }] }));
  pendingAp().forEach(a => { const s = D.student(a.ref); if (s) out.push({ icon: "user", title: `Admission: ${esc(s.name)}`, sub: `${esc(D.batch(s.batchId)?.name)}, added by ${esc(D.nameOf(a.by))} ${ago(a.at)}`, acts: [{ label: "Details", run: () => go("approvals") }, { label: "Approve", main: true, run: () => approve(a, () => { celebrate(); re(); }) }] }); });
  if (payWaiting().length) out.push({ icon: "briefcase", title: `${payWaiting().length} payslip${payWaiting().length > 1 ? "s" : ""} to approve`, sub: `${money(payWaiting().reduce((a, x) => a + x.net, 0))} in total, prepared by Finance`, acts: [{ label: "Review", main: true, run: () => go("payroll") }] });
  unsure().filter(x => !urgentThreads().includes(x)).forEach(x => { const c = aiFor(x), team = c && TEAMS.includes(c.dept); out.push({ icon: "inbox", title: esc(x.subject), sub: `From ${esc(D.nameOf(x.a))}, ${ago(x.msgs.at(-1).at)}`, acts: [{ label: "Reply", main: !team, run: () => go("messages", { t: x.id }) }, ...(team ? [{ label: `Send to ${teamShort(c.dept)}`, main: true, run: () => forwardModal({ dept: c.dept, ai: c, threadId: x.id, title: c.title, detail: x.msgs.filter(m => m.from.role !== "admin").map(m => m.text).join("\n\n"), priority: c.urgent ? "urgent" : "normal" }, re) }] : [])] }); });
  keptLeads().forEach(l => out.push({ icon: "phone", title: `Enquiry: ${esc(l.name)}`, sub: l.returned ? `Marketing reported a problem: ${esc(l.returned.reason)}` : esc(l.ai?.why?.[0] || "Smart Up AI kept this for you"), acts: [{ label: "Decide", main: true, run: () => openLead(l.id, re) }] }));
  D.db.complaints.filter(c => c.status === "open").forEach(c => out.push({ bad: c.priority === "high", icon: "star", title: `Complaint: ${esc(c.category)}`, sub: `${esc(D.parent(c.parentId)?.name || "A parent")}, ${ago(c.at)}`, acts: [{ label: "Respond", main: true, run: () => go("feedback", { tab: "complaints" }) }] }));
  if (odLeads().length) out.push({ bad: true, icon: "phone", title: `${odLeads().length} ${odLeads().length === 1 ? "enquiry has" : "enquiries have"} waited over 3 days`, sub: esc(odLeads().slice(0, 3).map(l => l.name).join(", ")), acts: [{ label: "Open", run: () => go("enquiries", { status: "urgent" }) }, remind("leads", "Remind Marketing", () => D.sendBroadcast({ title: "Enquiries waiting over 3 days", text: `Please call these today: ${odLeads().map(l => l.name).join(", ")}.`, level: "urgent", target: { kind: "dept", ids: ["marketing"] } }))] });
  if (odTickets().length) out.push({ bad: true, icon: "tool", title: `${odTickets().length} team request${odTickets().length > 1 ? "s are" : " is"} over 3 days old`, sub: esc(odTickets().slice(0, 2).map(x => x.title).join(", ")), acts: [{ label: "Open", main: true, run: () => go("tickets") }] });
  for (let i = 0; i < 4; i++) { // registers that nobody has marked
    const d = addDays(t, -i);
    D.db.batches.forEach(b => {
      if (D.db.attendance[b.id]?.[d]) return;
      const ss = D.sessions({ batchIds: [b.id] }, d, d).filter(x => D.sessionStatus(x) === "done"); if (!ss.length) return;
      const who = D.staff(ss[0].staffId);
      out.push({ icon: "checks", title: `Attendance not marked: ${esc(b.short)}`, sub: `${d === t ? "Today" : fmtDate(d, { day: true, noYear: true })}, ${esc(ss[0].subject)} with ${esc(who?.name || "")}`, acts: [{ label: "Open", run: () => go("attendance", { mode: "day", b: b.id, d }) }, ...(who ? [remind(`att-${b.id}-${d}`, `Remind ${who.name.split(" ")[0]}`, () => D.nudge({ role: "staff", ref: who.id }, `Please mark attendance for ${b.short} on ${fmtDate(d, { day: true, noYear: true })}.`))] : [])] });
    });
  }
  const over = D.db.invoices.filter(i => i.status === "unpaid" && i.due < t), fam = new Set(over.map(i => i.studentId)).size;
  if (fam) out.push({ icon: "wallet", title: `${fam} famil${fam === 1 ? "y has" : "ies have"} overdue fees`, sub: `${money(over.reduce((a, i) => a + i.total, 0))} in total`, acts: [{ label: "See who", run: () => go("finance") }, { label: "Write a reminder", main: true, run: () => go("send", { to: "overdue" }) }] });
  const y = D.db.settings.year; if (y.purgeOn && y.purgeOn <= t) out.push({ icon: "archive", title: "The academic year has ended", sub: "Archive it and start the new one", acts: [{ label: "Open", main: true, run: () => go("year") }] });
  return out;
}
export function openPerson(role, ref, after) { const p = D.personOf({ role, ref }); if (p) (role === "staff" ? staffProfile : parentProfile)(p, after); }

/* =============================== views =============================== */
export const views = {
  papers(el, params, ctx) { papersView(el, params, ctx); },
  home(el, params, ctx) {
    const t = today(), h = new Date().getHours(), st = active(), on = D.online();
    const tc = { P: 0, L: 0, A: 0, NJ: 0 }; D.db.batches.map(b => D.db.attendance[b.id]?.[t]).filter(Boolean).forEach(row => Object.values(row).forEach(v => tc[v]++));
    const attPct = tc.P + tc.L + tc.A ? Math.round(((tc.P + tc.L) / (tc.P + tc.L + tc.A)) * 100) : null;
    const paidM = D.db.invoices.filter(i => i.status === "paid" && i.payment && monthKey(i.payment.date) === monthKey(t)).reduce((a, i) => a + i.total, 0);
    const over = D.db.invoices.filter(i => i.status === "unpaid" && i.due < t);
    const L = D.db.leads, open = L.filter(l => l.status !== "completed"), hot = open.filter(l => l.ai?.temp === "hot").length;
    const aiDay = aiTickets().filter(x => Date.now() - x.forwardedAt < 864e5).length + L.filter(l => l.sharedBy === "ai" && Date.now() - l.sharedAt < 864e5).length;
    const q = queue(ctx), day = boardDay(), all = params.all === "1";
    const teams = ["it", "finance", "marketing"].map(d => { const l = D.db.tickets.filter(x => D.tdept(x) === d && !["done", "returned"].includes(x.status)); return { d, open: l.filter(x => x.status === "open").length, prog: l.filter(x => x.status === "progress").length, late: l.filter(D.ticketOverdue).length, done: D.db.tickets.filter(x => D.tdept(x) === d && x.status === "done" && Date.now() - x.doneAt < 7 * 864e5).length }; });
    el.innerHTML = `
    ${head(`Good ${h < 12 ? "morning" : h < 17 ? "afternoon" : "evening"}, ${esc(D.personOf(D.me).name.split(" ")[0])}`, `${fmtDate(t, { day: true, long: true })}. ${q.length ? `${q.length} ${q.length === 1 ? "thing needs" : "things need"} you` : "Nothing needs you right now"}${aiDay ? `, and Smart Up AI has already handled ${aiDay} request${aiDay === 1 ? "" : "s"} today` : ""}.`, `<button class="btn btn--ghost" data-arr>${icon("grid")} Arrange page</button><button class="btn btn--ghost" data-find>${icon("enter")} Open an account</button><a class="btn btn--ghost" href="#/send">${icon("send")} Send a message</a><a class="btn btn--urgent" href="#/send?to=everyone&amp;level=urgent">${icon("flag")} Urgent notice</a>`)}
    <div class="stats">
      ${stat("Students", st.length, `${D.db.batches.length} classes`, "", "users", "people")}
      ${stat("Attendance today", attPct == null ? "—" : attPct + "%", attPct == null ? "Not marked yet" : `${tc.A} absent, ${tc.L} late`, attPct == null ? "" : attPct >= 85 ? "ok" : "warn", "checks", "attendance")}
      ${stat("Fees this month", money(paidM), over.length ? `${money(over.reduce((a, i) => a + i.total, 0))} overdue` : "Nothing overdue", over.length ? "warn" : "ok", "wallet", "finance")}
      ${stat("Open enquiries", open.length, odLeads().length ? `${odLeads().length} waiting over 3 days` : hot ? `${hot} very interested` : "All called in time", odLeads().length ? "bad" : "", "phone", "enquiries")}
      ${stat("Online now", on.length, on.length ? on.slice(0, 3).map(o => esc(o.name.split(" ")[0])).join(", ") : "Nobody else", "", "activity", "logins")}
    </div>
    ${dayBoard(day, { marks: true, action: `<a class="link small" href="#/classes">Timetable</a>` })}
    <div class="grid g-main">
      <section class="card q"><header class="card__h"><h3>Needs you</h3>${q.length ? `<span class="q__n" data-live="needs">${q.length}</span>` : ""}</header><div class="card__b">${q.length ? `<ul class="q__l">${(all ? q : q.slice(0, 6)).map((x, i) => `<li class="q__i ${x.bad ? "is-bad" : ""}" style="--d:${i * 40}ms"><span class="q__ic">${icon(x.icon)}</span><div><b>${x.title}</b><small>${x.sub}</small></div><div class="q__a">${x.acts.map((a, k) => a.done ? `<span class="pill">${esc(a.label)}</span>` : `<button class="btn btn--sm ${a.main ? "btn--primary" : "btn--ghost"}" data-q="${i}.${k}">${esc(a.label)}</button>`).join("")}</div></li>`).join("")}</ul>${q.length > 6 && !all ? `<a class="btn btn--ghost btn--block" href="#/home?all=1">Show ${q.length - 6} more</a>` : ""}` : `<div class="empty empty--good">${icon("check")}<p>You are all caught up. New approvals and problems will appear here.</p></div>`}</div></section>
      ${card("Happening now", `<ul class="act">${D.db.audit.slice(0, 7).map(a => `<li><i></i><div><b>${esc(a.action)}</b><small>${esc(D.nameOf(a.actor))}, ${ago(a.at)}</small></div></li>`).join("")}</ul>`, { action: `<a class="link small" href="#/audit">Activity log</a>` })}
    </div>
    <section class="card"><header class="card__h"><h3>Enquiries, from first call to admission</h3><a class="link small" href="#/enquiries">All enquiries</a></header><div class="card__b">${flow([
      { label: "Not called yet", n: open.filter(l => !l.claimedBy).length, go: "enquiries?status=pending", tone: "warn", sub: (n => n ? `${n} very interested` : "")(open.filter(l => !l.claimedBy && l.ai?.temp === "hot").length) },
      { label: "Being called", n: open.filter(l => l.claimedBy && l.status === "pending").length, go: "enquiries?status=pending", tone: "info" },
      { label: "Under review", n: open.filter(l => l.status === "review").length, go: "enquiries?status=review", tone: "brand" },
      { label: "Completed", n: L.length - open.length, go: "enquiries?status=completed", tone: "ok" }
    ])}</div></section>
    <div class="grid g-main">
      ${card("Sent to the right team by Smart Up AI", feed(5), { action: `<a class="link small" href="#/autopilot">AI autopilot</a>` })}
      ${card("Teams", `<ul class="teams">${teams.map(x => `<li><span class="teams__i tb--${x.d}">${icon({ it: "tool", finance: "rupee", marketing: "megaphone" }[x.d])}</span><div><b>${esc(D.REQ_DEPTS[x.d])}</b><small>${x.open + x.prog ? `${x.open} new, ${x.prog} in progress` : "Nothing open"}${x.late ? `, <span class="bad">${x.late} late</span>` : ""}. ${x.done} done this week</small></div><a class="btn btn--ghost btn--sm" href="#/tickets?dept=${x.d}">Open</a></li>`).join("")}</ul>`)}
    </div>`;
    wireFeed(el, ctx.refresh); wireBoard(el, ctx);
    $$("[data-q]", el).forEach(b => b.onclick = () => { const [i, k] = b.dataset.q.split("."); q[+i].acts[+k].run(b); });
    $("[data-find]", el).onclick = () => findAccount();
    arrange(el); $("[data-arr]", el).onclick = () => homeModal(ctx.refresh);
  },
  calendar(el, params, ctx) { calendarView(el, params, ctx); },
  edit(el, params, ctx) { editorView(el, params, ctx); },
  send(el, params, ctx) { return broadcastView(el, params, ctx); },
  student(el, params, ctx) {
    const s = D.student(params.id);
    student360(el, s, ctx, { admin: true, account: s ? `<dl class="kv"><dt>Student sign-in</dt><dd><code>${esc(D.userOf("student", s.id)?.u || "—")}</code> ${status(D.userOf("student", s.id)?.status || "none")}</dd><dt>Parent sign-in</dt><dd><code>${esc(D.userOf("parent", s.parentId)?.u || "—")}</code></dd></dl>${accountActions("student", s.id)}` : "", wire: root => wireAccount(root, () => {}, "student", s.id, "students", s, () => D.student(s.id) ? ctx.refresh() : ctx.go("people")) });
  },

  approvals(el, params, ctx) { approvalsView(el, params, ctx); },
  autopilot(el, params, ctx) { autopilotView(el, params, ctx); },

  messages(el, params) {
    let tab = params.tab || "staff";
    const render = () => {
      if (tab === "staff") {
        messagesView(el, {
          threadBanner: t => aiBanner(t),
          listChip: t => { const c = aiFor(t); return c && c.dept !== "admin" && c.dept !== "academic" && !t.ticketId ? `<span class="aichip aichip--${c.dept}" title="${esc(explain(c))}">${icon("spark")} ${teamShort(c.dept)}</span> ` : ""; },
          wireThread: (root, t, rerender) => wireAi(root, t, rerender),
          contacts: [...D.db.staff.map(s => ({ role: "staff", ref: s.id, label: `${s.name} — ${s.subjects.join(", ") || s.designation}` })), ...D.db.parents.filter(p => p.status === "active").map(p => ({ role: "parent", ref: p.id, label: `${p.name} (parent of ${p.studentIds.map(id => D.student(id)?.name.split(" ")[0]).join(", ")})` }))], title: "Staff requests & messages", sub: "Urgent requests stay at the top and highlighted until resolved", allowPriority: true, params });
        $(".ph__a", el).insertAdjacentHTML("afterbegin", `<button class="btn btn--ghost" data-mon>${icon("eye")} Parent–teacher conversations</button>`);
        $("[data-mon]", el).onclick = () => { tab = "monitor"; render(); };
      } else {
        const th = D.db.threads.filter(t => t.kind === "parent-staff").sort((a, b) => b.msgs.at(-1).at - a.msgs.at(-1).at);
        el.innerHTML = `${head("Parent–teacher conversations", "Read-only monitoring for safeguarding and quality. Parents and teachers are told conversations may be reviewed.", `<button class="btn btn--ghost" data-back>${icon("back")} Back to staff requests</button>`)}
        ${th.length ? th.map(t => `<div class="card"><div class="card__h"><div><h3>${esc(t.subject)}</h3><p class="card__sub">${esc(D.nameOf(t.a))} ↔ ${esc(D.nameOf(t.b))} · ${t.msgs.length} messages</p></div>${status(t.status)}</div><div class="card__b"><div class="msgs" style="max-height:280px">${t.msgs.map(m => `<div class="msg ${m.from.role === "staff" ? "mine" : ""}">${esc(m.text)}<small>${esc(D.nameOf(m.from))} · ${fmtStamp(m.at)}</small></div>`).join("")}</div></div></div>`).join("") : card("", empty("No conversations yet."))}`;
        $("[data-back]", el).onclick = () => { tab = "staff"; render(); };
      }
    };
    render();
  },

  people(el, params, ctx) {
    let tab = params.tab || "students";
    const render = () => {
      const studs = D.db.students.filter(s => s.status !== "rejected");
      let body = "";
      if (tab === "students") body = table([
        { l: "Student", r: s => `<div class="person">${avatarImg({ name: s.name }, 32)}<div><b>${esc(s.name)}</b><small>${esc(s.admNo)}</small></div></div>` },
        { l: "Class", r: s => esc(D.batch(s.batchId)?.short) },
        { l: "Attendance", r: s => { const a = D.attStats(D.attendanceOf(s.id, D.db.settings.year.start, today())); return a.counted ? `<div style="display:flex;gap:8px;align-items:center">${attBar(a)}<b>${a.rate}%</b></div>` : "—"; } },
        { l: "Average", cls: "r", r: s => { const ex = D.db.exams.filter(e => e.batchId === s.batchId && e.status === "published" && e.marks[s.id] !== undefined); return ex.length ? Math.round(ex.reduce((a, e) => a + (e.marks[s.id] / e.max) * 100, 0) / ex.length) + "%" : "—"; } },
        { l: "Fees", r: s => { const inv = D.invoicesFor([s.id]); const o = inv.filter(i => invStatus(i) === "overdue").length; const p = inv.filter(i => i.status === "pending").length; return o ? pill(`${o} overdue`, "bad") : p ? pill("Verifying", "info") : pill("Up to date", "ok"); } },
        { l: "Status", r: s => status(s.status) }
      ], studs, { searchable: true, csv: "students", onRow: true });
      if (tab === "parents") body = table([
        { l: "Parent", r: p => `<b>${esc(p.name)}</b>` }, { l: "Children", r: p => p.studentIds.map(id => esc(D.student(id)?.name)).join(", ") }, { l: "Phone", r: p => esc(p.phone) }, { l: "Email", r: p => esc(p.email) },
        { l: "Last sign-in", r: p => { const l = D.db.logins.find(x => x.role === "parent" && x.ref === p.id && x.ok); return l ? ago(l.at) : "—"; } }, { l: "Sign-in", r: p => status(D.userOf("parent", p.id)?.status || "none") }
      ], D.db.parents, { searchable: true, csv: "parents", onRow: true });
      if (tab === "staff") body = Object.entries(D.DEPTS).map(([dk, dl]) => { const L = D.db.staff.filter(s => (s.dept || "teaching") === dk); return L.length ? `<h4 class="grp">${esc(dl)} <small>${L.length}</small></h4><div class="grid g3">${L.map(s => { const fb = D.db.feedback.filter(f => f.staffId === s.id); const avg = fb.length ? fb.reduce((a, f) => a + f.ratings.overall, 0) / fb.length : 0; return `<button class="card staff-card" data-staff="${s.id}"><div class="card__b"><div class="person">${avatarImg(s, 56)}<div><b style="font-size:1.05rem">${esc(s.name)}</b><small>${esc(s.designation)}</small></div>${D.userOf("staff", s.id)?.status === "disabled" ? pill("Disabled", "bad") : ""}</div><div style="margin-top:12px">${accessSummary(s)}</div>${dk === "teaching" ? `<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px">${stars(avg)}<small class="muted">${avg ? avg.toFixed(1) : "—"} · ${fb.length} ratings</small></div>` : ""}</div></button>`; }).join("")}</div>` : ""; }).join("");
      el.innerHTML = `${head("People", "Create, edit, disable or remove any student, parent or staff account", `<button class="btn btn--ghost" data-newstaff>${icon("plus")} Staff member</button><button class="btn btn--primary" data-adm>${icon("plus")} Admission</button>`)}
      ${tabs([["students", "Students", studs.length], ["parents", "Parents", D.db.parents.length], ["staff", "Staff", D.db.staff.length]], tab)}${card("", body)}`;
      $$("[data-tab]", el).forEach(x => x.onclick = () => { tab = x.dataset.tab; render(); });
      $$("tr[data-row]", el).forEach(tr => tr.onclick = () => tab === "students" ? ctx.go("student", { id: studs[+tr.dataset.row].id }) : parentProfile(D.db.parents[+tr.dataset.row], render));
      $$("[data-staff]", el).forEach(b => b.onclick = () => staffProfile(D.staff(b.dataset.staff), render));
      $("[data-adm]", el).onclick = () => admissionModal(D.db.batches.map(b => b.id), render);
      $("[data-newstaff]", el).onclick = () => newStaffModal(render);
      wireTables(el);
    };
    render();
  },

  classes(el, params, ctx) {
    let tab = params.tab || "week", bf = params.b || D.db.batches[0].id;
    const render = () => {
      const B = D.batch(bf);
      let body = "";
      if (tab === "week") {
        const tt = D.db.timetable.filter(t => t.batchId === bf);
        body = `<div class="card"><div class="card__h"><h3>${esc(B.name)} · weekly timetable</h3><div class="btns"><button class="btn btn--ghost btn--sm" data-slot>${icon("plus")} Add slot</button></div></div><div class="card__b" style="overflow-x:auto"><div class="tt"><div></div>${[1, 2, 3, 4, 5, 6].map(d => `<div class="tt__h">${["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d]}</div>`).join("")}<div class="tt__h">Slots</div>${[1, 2, 3, 4, 5, 6].map(d => `<div class="tt__c">${tt.filter(t => t.dow === d).sort((a, b) => a.start.localeCompare(b.start)).map(t => `<div class="tt__s ${t.mode === "online" ? "on" : ""}" data-tt="${t.id}" tabindex="0"><b>${esc(t.subject)}</b>${esc(D.staff(t.staffId)?.name)}<br>${fmtTime(t.start)}–${fmtTime(t.end)}<br><small>${t.mode === "online" ? "Online" : esc(t.room)}</small></div>`).join("") || `<span class="muted small">—</span>`}</div>`).join("")}</div></div></div>`;
      } else if (tab === "next") {
        body = card(`${esc(B.name)} · next 30 days`, daysList(D.sessions({ batchIds: [bf] }, today(), addDays(today(), 30)), { edit: true }));
      } else {
        body = `<div class="grid g2">${D.db.batches.map(b => { const n = D.db.students.filter(s => s.batchId === b.id && s.status === "active").length; return card(esc(b.name), `<dl class="kv"><dt>Students</dt><dd>${n}</dd><dt>Room</dt><dd>${esc(b.room)}</dd><dt>Annual fee</dt><dd>${money(b.fee)}</dd><dt>Subjects</dt><dd>${Object.keys(b.subjects).map(esc).join(", ")}</dd><dt>Syllabus</dt><dd>${countChapters(b)} chapters (${b.board === "kerala" ? "SCERT" : "NCERT"})</dd><dt>Weekly hours</dt><dd>${(D.db.timetable.filter(t => t.batchId === b.id).reduce((a, t) => a + (+t.end.slice(0, 2) * 60 + +t.end.slice(3) - (+t.start.slice(0, 2) * 60 + +t.start.slice(3))), 0) / 60).toFixed(1)} h</dd></dl>`, { action: `<button class="btn btn--ghost btn--sm" data-eb="${b.id}">${icon("edit")} Edit</button>` }); }).join("")}</div>`;
      }
      el.innerHTML = `${head("Classes & timetable", "Edit any class, its timing, mode and teacher. Online classes always need a meeting link; clashes are blocked.", `<button class="btn btn--ghost" data-newb>${icon("plus")} New class</button><button class="btn btn--primary" data-extra>${icon("plus")} Extra class</button>`)}
      <div class="filters">${tab !== "all" ? `<label class="fld"><span class="fld__l">Class</span>${sel("b", D.db.batches.map(b => [b.id, b.name]), bf, 'id="cb"')}</label>` : ""}</div>
      ${tabs([["week", "Weekly timetable"], ["next", "Next 30 days"], ["all", "All classes"]], tab)}${body}`;
      $$("[data-tab]", el).forEach(x => x.onclick = () => { tab = x.dataset.tab; render(); });
      $("#cb", el) && ($("#cb", el).onchange = e => { bf = e.target.value; render(); });
      $("[data-extra]", el).onclick = () => extraClass(D.db.batches.map(b => b.id), render, true);
      $$("[data-edit]", el).forEach(b => b.onclick = () => { const d = b.dataset.edit.split("|")[1]; editSession(D.sessions({ batchIds: [bf] }, d, d).find(s => s.key === b.dataset.edit), render); });
      $$("[data-tt]", el).forEach(b => b.onclick = () => slotModal(D.db.timetable.find(t => t.id === b.dataset.tt), render));
      $("[data-slot]", el) && ($("[data-slot]", el).onclick = () => slotModal(null, render, bf));
      $$("[data-eb]", el).forEach(b => b.onclick = () => editRecord("batches", b.dataset.eb, render));
      $("[data-newb]", el).onclick = () => formModal({
        title: "Create a class", submitLabel: "Create", note: "Subjects and chapter-wise study materials are filled in automatically from the chosen syllabus.",
        fields: `<div class="row">${field("Syllabus", sel("board", [["kerala", "Kerala State (SCERT)"], ["cbse", "CBSE (NCERT)"]]))}${field("Class", sel("cls", [7, 8, 9, 10, 11, 12].map(c => [c, c >= 11 ? (c === 11 ? "Plus One" : "Plus Two") : "Class " + c])))}${field("Stream (Plus One/Two)", sel("stream", [["", "—"], ["sci", "Science"], ["com", "Commerce"], ["hum", "Humanities"]]))}</div><div class="row">${field("Room", `<input name="room" value="Room 5">`)}${field("Annual fee (₹)", `<input type="number" name="fee" value="30000">`)}</div>`,
        submit(d) { if (+d.cls >= 11 && !d.stream) throw new Error("Choose a stream for Plus One/Two."); bf = D.createBatch(d); tab = "week"; toast("Class created — add timetable slots next."); render(); }
      });
    };
    render();
  },

  attendance(el, params, ctx) {
    const f = { b: params.b || "all", mode: params.mode || "month", d: params.d || today(), m: params.m || today().slice(0, 7), s: params.s || "" };
    const render = () => {
      const from = f.mode === "day" ? f.d : f.mode === "month" ? f.m + "-01" : D.db.settings.year.start;
      const to = f.mode === "day" ? f.d : f.mode === "month" ? (monthEnd(f.m + "-01") < today() ? monthEnd(f.m + "-01") : today()) : today();
      const prevFrom = f.mode === "month" ? addMonths(from, -1) : addDays(from, -1), prevTo = f.mode === "month" ? addDays(from, -1) : addDays(from, -1);
      let studs = active().filter(s => f.b === "all" || s.batchId === f.b);
      if (f.s) studs = studs.filter(s => s.id === f.s);
      const rows = studs.map(s => { const a = D.attStats(D.attendanceOf(s.id, from, to)); const p = D.attStats(D.attendanceOf(s.id, prevFrom, prevTo)); return { s, a, delta: p.counted && a.counted ? a.rate - p.rate : null }; });
      const tot = rows.reduce((x, r) => { ["P", "L", "A", "NJ"].forEach(k => (x[k] += r.a[k])); return x; }, { P: 0, L: 0, A: 0, NJ: 0 });
      const rate = pct(tot.P + tot.L, tot.P + tot.L + tot.A);
      const byClass = D.db.batches.filter(b => f.b === "all" || b.id === f.b).map(b => { const r = rows.filter(x => x.s.batchId === b.id); const c = r.reduce((x, y) => x + y.a.counted, 0), p = r.reduce((x, y) => x + y.a.P + y.a.L, 0); return { label: b.short, value: c ? (p / c) * 100 : 0, tone: c && p / c >= 0.9 ? "ok" : "warn" }; });
      const trendDays = [];
      for (let d = addDays(to, -29); d <= to; d = addDays(d, 1)) { let c = 0, p = 0; D.db.batches.filter(b => f.b === "all" || b.id === f.b).forEach(b => { const row = D.db.attendance[b.id]?.[d]; if (!row) return; Object.entries(row).forEach(([sid, v]) => { if (f.s && sid !== f.s) return; if (v === "NJ") return; c++; if (v !== "A") p++; }); }); if (c) trendDays.push({ label: fmtDate(d, { noYear: true }).split(" ")[0], y: (p / c) * 100 }); }
      const one = f.s ? D.student(f.s) : null;
      el.innerHTML = `${head("Attendance reports", "Filter by class, day, month or student. P green · L yellow · A red · NJ grey (not joined yet).")}
      <div class="card"><div class="card__b filters">
        <label class="fld"><span class="fld__l">Class</span>${sel("b", [["all", "All classes"], ...D.db.batches.map(b => [b.id, b.name])], f.b, 'id="ab"')}</label>
        <label class="fld"><span class="fld__l">Period</span>${sel("mode", [["day", "Single day"], ["month", "Month"], ["year", "Academic year"]], f.mode, 'id="am"')}</label>
        ${f.mode === "day" ? `<label class="fld"><span class="fld__l">Day</span><input type="date" id="ad" value="${f.d}" max="${today()}"></label>` : f.mode === "month" ? `<label class="fld"><span class="fld__l">Month</span><input type="month" id="amm" value="${f.m}" max="${today().slice(0, 7)}"></label>` : ""}
        <label class="fld"><span class="fld__l">Student</span>${sel("s", [["", "All students"], ...active().filter(s => f.b === "all" || s.batchId === f.b).map(s => [s.id, s.name])], f.s, 'id="as"')}</label>
      </div></div>
      <div class="stats">${stat("Attendance rate", rate + "%", `${fmtDate(from, { noYear: true })} – ${fmtDate(to)}`, rate >= 90 ? "ok" : rate >= 75 ? "warn" : "bad", "checks")}${stat("Present", tot.P, "student-days", "ok", "check")}${stat("Late", tot.L, "student-days", "warn", "clock")}${stat("Absent", tot.A, "student-days", tot.A ? "bad" : "", "x")}${stat("Not joined", tot.NJ, "late joiners", "", "user")}</div>
      ${one ? `<div class="grid g2">${card(`${esc(one.name)} · ${fmtDate(f.mode === "day" ? f.d : from, { noYear: true }).split(" ")[1] || ""}`, attCalendar(D.attendanceOf(one.id, monthStart(from), monthEnd(from)), monthStart(from), { holidays: D.db.settings.holidays }) + attLegend())}${card("Daily trend (last 30 days)", line([{ name: "Attendance", points: trendDays, tone: "ok" }]))}</div>` : `<div class="grid g2">${card("By class", hbars(byClass))}${card("Daily trend (last 30 days)", line([{ name: "Attendance", points: trendDays, tone: "ok" }]))}</div>`}
      ${card(f.mode === "day" ? `Register · ${fmtDate(f.d, { day: true, long: true })}` : "By student", table([
        { l: "Student", r: r => `<b>${esc(r.s.name)}</b><br><small class="muted">${esc(D.batch(r.s.batchId).short)}</small>` },
        ...(f.mode === "day" ? [{ l: "Status", r: r => { const v = D.attendanceOf(r.s.id, f.d, f.d)[0]?.status; return v === undefined ? '<span class="muted">No class</span>' : `<div class="mark mark--row" role="radiogroup" aria-label="${esc(r.s.name)}" data-am="${r.s.id}">${["P", "L", "A", "NJ"].map(k => `<button type="button" role="radio" aria-checked="${v === k}" data-v="${k}" class="${v === k ? "on" : ""}" title="${ATT_LABEL[k]}">${k}</button>`).join("")}</div>`; } }] : [
          { l: "Breakdown", r: r => attBar(r.a) }, { l: "P", cls: "r", r: r => r.a.P }, { l: "L", cls: "r", r: r => r.a.L }, { l: "A", cls: "r", r: r => r.a.A }, { l: "NJ", cls: "r", r: r => r.a.NJ },
          { l: "Rate", cls: "r", r: r => r.a.counted ? `<b style="color:${r.a.rate < 75 ? "var(--bad)" : "inherit"}">${r.a.rate}%</b>` : "—" },
          { l: "Progress", cls: "r", r: r => r.delta === null ? "—" : `<span style="color:${r.delta >= 0 ? "var(--ok)" : "var(--bad)"}">${r.delta >= 0 ? "▲" : "▼"} ${Math.abs(r.delta)}%</span>` }])
      ], rows.sort((a, b) => a.a.rate - b.a.rate), { searchable: true, csv: `attendance-${f.mode}-${from}`, dense: true }))}`;
      $$("[data-am] button", el).forEach(b => b.onclick = () => { const s = D.student(b.parentElement.dataset.am); if (b.classList.contains("on")) return; $$("button", b.parentElement).forEach(x => x.classList.toggle("on", x === b)); try { D.saveAttendance(s.batchId, f.d, { [s.id]: b.dataset.v }); toast(`${s.name}: ${ATT_LABEL[b.dataset.v].toLowerCase()} on ${fmtDate(f.d, { noYear: true })}. The parent is told.`); render(); } catch (e) { toast(e.message, "err"); render(); } });
      const set = (k, v) => { f[k] = v; if (k === "b") f.s = ""; render(); };
      $("#ab", el).onchange = e => set("b", e.target.value); $("#am", el).onchange = e => set("mode", e.target.value); $("#as", el).onchange = e => set("s", e.target.value);
      $("#ad", el) && ($("#ad", el).onchange = e => set("d", e.target.value)); $("#amm", el) && ($("#amm", el).onchange = e => set("m", e.target.value));
      wireTables(el);
    };
    render();
  },

  exams(el, params, ctx) {
    let bf = params.b || D.db.batches[0].id, tt = params.t || "";
    const render = () => {
      const ex = D.examsFor([bf]);
      const titles = [...new Set(ex.filter(e => e.status === "published").map(e => e.title))];
      if (!titles.includes(tt)) tt = titles.at(-1) || "";
      const studs = active().filter(s => s.batchId === bf);
      const set = ex.filter(e => e.title === tt && e.status === "published");
      const overall = studs.map(s => { const l = set.filter(e => e.marks[s.id] !== undefined); const m = l.reduce((a, e) => a + e.marks[s.id], 0), mx = l.reduce((a, e) => a + e.max, 0); return { s, m, mx, p: mx ? (m / mx) * 100 : 0 }; }).filter(r => r.mx).sort((a, b) => b.p - a.p);
      let rk = 0, prev = null; overall.forEach((r, i) => { if (r.p !== prev) rk = i + 1; r.rank = rk; prev = r.p; });
      el.innerHTML = `${head("Exams & results", "All exams across classes. Overall rank is computed from total marks in an exam series.", `<button class="btn btn--primary" data-new>${icon("plus")} Schedule exam</button>`)}
      <div class="filters"><label class="fld"><span class="fld__l">Class</span>${sel("b", D.db.batches.map(b => [b.id, b.name]), bf, 'id="eb"')}</label>${titles.length ? `<label class="fld"><span class="fld__l">Exam series</span>${sel("t", titles, tt, 'id="et"')}</label>` : ""}</div>
      <div class="grid g2">
        ${card(`Overall ranking · ${esc(tt || "—")}`, table([{ l: "Rank", r: r => `<span class="rank ${r.rank <= 3 ? "rank--" + r.rank : ""}">${r.rank}</span>` }, { l: "Student", r: r => `<b>${esc(r.s.name)}</b>` }, { l: "Total", cls: "r", r: r => `${r.m}/${r.mx}` }, { l: "%", cls: "r", r: r => Math.round(r.p) + "%" }, { l: "Grade", r: r => pill(grade(r.p), r.p >= 75 ? "ok" : r.p < 40 ? "bad" : "") }], overall, { dense: true, csv: `ranking-${tt}`, empty: "No published results." }))}
        ${card("Subject averages", hbars(set.map(e => { const v = Object.values(e.marks); return { label: e.subject, value: v.length ? (v.reduce((a, x) => a + x, 0) / v.length / e.max) * 100 : 0, tone: "brand" }; })))}
      </div>
      ${card("All exams for this class", table([
        { l: "Exam", r: e => `<b>${esc(e.subject)} · ${esc(e.title)}</b><br><small class="muted">${esc(D.staff(e.by)?.name || "")} · ${e.max} marks</small>` },
        { l: "Date", r: e => fmtDate(e.date, { day: true }) }, { l: "Status", r: e => status(e.status === "upcoming" && e.date < today() ? "completed" : e.status) },
        { l: "Avg", cls: "r", r: e => { const v = Object.values(e.marks); return v.length ? Math.round((v.reduce((a, x) => a + x, 0) / v.length / e.max) * 100) + "%" : "—"; } },
        { l: "", r: e => `<div class="btns" style="justify-content:flex-end">${e.date <= today() ? `<button class="btn btn--soft btn--sm" data-marks="${e.id}">${icon("edit")} Marks</button>` : ""}${Object.keys(e.marks).length ? `<button class="btn btn--ghost btn--sm" data-rank="${e.id}">${icon("trend")}</button><button class="btn btn--ghost btn--sm" data-scripts="${e.id}">${icon("file")}</button>` : ""}<button class="icon-btn" data-ex="${e.id}" aria-label="Edit exam">${icon("edit")}</button><button class="icon-btn" data-del="${e.id}" aria-label="Delete exam">${icon("trash")}</button></div>` }
      ], ex.slice().reverse(), { searchable: true, csv: "exams" }))}`;
      $("#eb", el).onchange = e => { bf = e.target.value; tt = ""; render(); };
      $("#et", el) && ($("#et", el).onchange = e => { tt = e.target.value; render(); });
      $("[data-new]", el).onclick = () => examModal(D.db.batches.map(b => b.id), render, b => Object.keys(D.batch(b).subjects));
      const X = id => D.db.exams.find(e => e.id === id);
      $$("[data-ex]", el).forEach(b => b.onclick = () => editRecord("exams", b.dataset.ex, render));
      $$("[data-marks]", el).forEach(b => b.onclick = () => marksModal(X(b.dataset.marks), render));
      $$("[data-rank]", el).forEach(b => b.onclick = () => rankModal(X(b.dataset.rank)));
      $$("[data-scripts]", el).forEach(b => b.onclick = () => scriptsModal(X(b.dataset.scripts), render));
      $$("[data-del]", el).forEach(b => b.onclick = async () => { const e = X(b.dataset.del); if (await confirm1("Delete exam?", `${esc(e.subject)} · ${esc(e.title)} and its marks will be removed.`, "Delete", true)) { D.deleteRecord("exams", e.id); toast("Exam deleted."); render(); } });
      wireTables(el);
    };
    render();
  },

  finance(el, params, ctx) {
    let tab = params.tab || "overview";
    const render = () => {
      const Y = D.db.settings.year, inv = D.db.invoices.filter(i => i.status !== "void" && i.status !== "draft");
      const paid = inv.filter(i => i.status === "paid"), unpaid = inv.filter(i => i.status === "unpaid"), over = unpaid.filter(i => i.due < today()), pend = inv.filter(i => i.status === "pending");
      const billed = inv.reduce((a, i) => a + i.total, 0), coll = paid.reduce((a, i) => a + i.total, 0);
      const months = []; for (let m = Y.start; m <= today(); m = addMonths(m, 1)) months.push(m);
      const byMonth = months.map(m => ({ label: fmtMonth(m).slice(0, 3), value: paid.filter(i => monthKey(i.payment.date) === monthKey(m)).reduce((a, i) => a + i.total, 0) }));
      const byMode = {}; paid.forEach(i => (byMode[i.payment.mode] = (byMode[i.payment.mode] || 0) + i.total));
      const list = tab === "unpaid" ? unpaid : tab === "paid" ? paid : tab === "pending" ? pend : inv;
      el.innerHTML = `${head("Fees & finance", `Academic year ${esc(Y.label)} (1 Apr – 31 Mar). Fees change only through invoices; every payment needs your approval.`, `<button class="btn btn--primary" data-newinv>${icon("plus")} Issue invoice</button>`)}
      <div class="stats">${stat("Billed", money(billed), `${inv.length} invoices`, "", "receipt")}${stat("Collected", money(coll), `${pct(coll, billed)}% of billed`, "ok", "check")}${stat("Awaiting approval", money(pend.reduce((a, i) => a + i.total, 0)), `${pend.length} payments`, "info", "shield")}${stat("Outstanding", money(unpaid.reduce((a, i) => a + i.total, 0)), `${unpaid.length} invoices`, "warn", "wallet")}${stat("Overdue", money(over.reduce((a, i) => a + i.total, 0)), `${over.length} invoices · ${new Set(over.map(i => i.studentId)).size} families`, over.length ? "bad" : "ok", "alert")}</div>
      ${tabs([["overview", "Overview"], ["all", "All invoices", inv.length], ["unpaid", "Unpaid", unpaid.length], ["pending", "Awaiting approval", pend.length], ["paid", "Paid", paid.length]], tab)}
      ${tab === "overview" ? `<div class="grid g2">${card("Collections by month", columns(byMonth, { fmt: v => v >= 1000 ? "₹" + Math.round(v / 1000) + "k" : "₹" + v }))}${card("By payment mode", hbars(Object.entries(byMode).map(([k, v]) => ({ label: k, value: v, max: coll, note: money(v) }))))}</div>
        ${card(`${icon("alert")} Overdue families`, table([{ l: "Student", r: r => `<b>${esc(r.s.name)}</b><br><small class="muted">${esc(D.batch(r.s.batchId).short)}</small>` }, { l: "Parent", r: r => `${esc(D.parent(r.s.parentId)?.name)}<br><small class="muted">${esc(D.parent(r.s.parentId)?.phone)}</small>` }, { l: "Invoices", cls: "r", r: r => r.l.length }, { l: "Amount", cls: "r", r: r => `<b>${money(r.l.reduce((a, i) => a + i.total, 0))}</b>` }, { l: "Oldest due", r: r => fmtDate(r.l.map(i => i.due).sort()[0]) }, { l: "", r: r => `<button class="btn btn--ghost btn--sm" data-remind="${r.s.id}">${icon("bell")} Remind</button>` }], Object.values(over.reduce((a, i) => { (a[i.studentId] ||= { s: D.student(i.studentId), l: [] }).l.push(i); return a; }, {})), { empty: "No overdue invoices." }))}` :
      card("", table([
        { l: "Invoice", r: i => `<b class="mono">${esc(i.no)}</b><br><small class="muted">${esc(i.title)}</small>` }, { l: "Student", r: i => `${esc(D.student(i.studentId)?.name)}<br><small class="muted">${esc(D.batch(D.student(i.studentId)?.batchId)?.short)}</small>` },
        { l: "Issued", r: i => fmtDate(i.issued, { noYear: true }) }, { l: "Due", r: i => fmtDate(i.due, { noYear: true }) }, { l: "Amount", cls: "r", r: i => money(i.total) }, { l: "Status", r: i => status(invStatus(i)) },
        { l: "Payment", r: i => i.payment ? `<small>${esc(i.payment.mode)} · ${esc(i.payment.ref)}<br>${fmtDate(i.payment.date, { noYear: true })}</small>` : "—" },
        { l: "", r: i => `<div class="btns" style="justify-content:flex-end"><button class="btn btn--ghost btn--sm" data-inv="${i.id}" aria-label="Invoice">${icon("file")}</button><button class="icon-btn" data-ei="${i.id}" aria-label="Edit invoice">${icon("edit")}</button>${i.status === "paid" ? `<button class="btn btn--ghost btn--sm" data-rc="${i.id}" aria-label="Receipt">${icon("receipt")}</button>` : ""}${i.status === "unpaid" ? `<button class="btn btn--soft btn--sm" data-pay="${i.id}">Record</button><button class="icon-btn" data-void="${i.id}" aria-label="Cancel invoice">${icon("x")}</button>` : ""}</div>` }
      ], list, { searchable: true, csv: `invoices-${tab}` }))}`;
      $$("[data-tab]", el).forEach(x => x.onclick = () => { tab = x.dataset.tab; render(); });
      $("[data-newinv]", el).onclick = () => invoiceModal(active(), render);
      $$("[data-ei]", el).forEach(b => b.onclick = () => editRecord("invoices", b.dataset.ei, render));
      $$("[data-inv]", el).forEach(b => b.onclick = () => invoiceDoc(D.db.invoices.find(i => i.id === b.dataset.inv)));
      $$("[data-rc]", el).forEach(b => b.onclick = () => receiptDoc(D.db.invoices.find(i => i.id === b.dataset.rc)));
      $$("[data-pay]", el).forEach(b => b.onclick = () => paymentModal(D.db.invoices.find(i => i.id === b.dataset.pay), render));
      $$("[data-void]", el).forEach(b => b.onclick = async () => { const i = D.db.invoices.find(x => x.id === b.dataset.void); if (await confirm2({ title: "Cancel invoice", summary: `<p>Cancel <b>${esc(i.no)}</b> for ${esc(D.student(i.studentId).name)} (${money(i.total)})?</p>`, check: "I understand the parent will no longer see this invoice.", okLabel: "Cancel invoice", danger: true })) { D.updateRecord("invoices", i.id, { status: "void" }); toast("Invoice cancelled."); render(); } });
      $$("[data-remind]", el).forEach(b => b.onclick = () => { const s = D.student(b.dataset.remind); D.nudge({ role: "parent", ref: s.parentId }, `Fee reminder: ${s.name.split(" ")[0]}'s tuition instalment is overdue. Please pay at the office or contact us.`); toast("Reminder sent to the parent."); });
      wireTables(el);
    };
    render();
  },

  notices(el) {
    const render = () => {
      el.innerHTML = `${head("Notices", `Post to all classes or selected classes. An urgent notice opens full screen for ${D.urgentSecs()} seconds, then stays in red on their home page until they confirm it.`, `<button class="btn btn--primary" data-new>${icon("plus")} New notice</button>`)}${siteCard()}${card("In the portal", noticeList(D.noticesForMe(), { canDelete: true }))}`;
      wireSite(el, render);
      $("[data-new]", el).onclick = () => noticeModal(D.db.batches.map(b => b.id), render, true);
      $$("[data-en]", el).forEach(b => b.onclick = () => noticeModal(D.db.batches.map(x => x.id), render, true, D.db.notices.find(n => n.id === b.dataset.en)));
      $$("[data-dn]", el).forEach(b => b.onclick = async () => { if (await confirm1("Remove notice?", "It disappears for everyone.", "Remove", true)) { D.deleteNotice(b.dataset.dn); render(); } });
    };
    render();
  },

  feedback(el, params) {
    let tab = params.tab || "class";
    const render = () => {
      if (tab === "class") { feedbackReport(el, D.db.feedback, "Feedback & complaints", "Anonymous class feedback from students, parent reviews of teachers, and complaints."); }
      else el.innerHTML = head("Feedback & complaints", "Anonymous class feedback from students, parent reviews of teachers, and complaints.");
      el.insertAdjacentHTML("beforeend", "");
      const T = tabs([["class", "Class feedback"], ["reviews", "Parent reviews", D.db.reviews.length], ["complaints", "Complaints", D.db.complaints.filter(c => c.status !== "resolved").length]], tab);
      $(".ph", el).insertAdjacentHTML("afterend", T);
      if (tab === "reviews") el.insertAdjacentHTML("beforeend", card("", table([{ l: "Teacher", r: r => `<b>${esc(D.staff(r.staffId)?.name)}</b>` }, { l: "Month", r: r => fmtMonth(r.month + "-01") }, { l: "Overall", r: r => stars(r.rating) }, { l: "Going well", r: r => esc(r.good || "—") }, { l: "Could improve", r: r => esc(r.better || "—") }, { l: "Parent", r: r => esc(D.parent(r.parentId)?.name) }], D.db.reviews.slice().reverse(), { empty: "No parent reviews yet this year." })));
      if (tab === "complaints") el.insertAdjacentHTML("beforeend", card("", D.db.complaints.length ? `<ul class="list">${D.db.complaints.map(c => `<li style="align-items:flex-start"><div class="list__main"><b>${esc(c.category)} ${c.priority === "high" ? pill("High", "bad") : ""} · ${esc(D.parent(c.parentId)?.name)}</b><small>${esc(c.text)}</small><small>${fmtStamp(c.at)} · about ${esc(D.student(c.studentId)?.name)}</small>${c.response ? `<div class="note" style="margin-top:6px"><b>Response:</b> ${esc(c.response)}</div>` : ""}</div><div class="list__end">${status(c.status)}${c.status !== "resolved" ? `<button class="btn btn--soft btn--sm" data-resp="${c.id}">Respond</button>` : ""}<button class="icon-btn" data-ec="${c.id}" aria-label="Edit complaint">${icon("edit")}</button></div></li>`).join("")}</ul>` : empty("No complaints.")));
      $$("[data-tab]", el).forEach(x => x.onclick = () => { tab = x.dataset.tab; render(); });
      $$("[data-ec]", el).forEach(b => b.onclick = () => editRecord("complaints", b.dataset.ec, render));
      $$("[data-resp]", el).forEach(b => b.onclick = () => formModal({ title: "Respond to complaint", submitLabel: "Send", fields: `${field("Response to parent", `<textarea name="r" required></textarea>`)}${field("Status", sel("st", [["in-progress", "In progress"], ["resolved", "Resolved"]]))}`, submit(d) { D.respondComplaint(b.dataset.resp, d.r, d.st); toast("Response sent."); render(); } }));
    };
    render();
  },

  logins(el, params) {
    let role = params.role || "all";
    const render = () => {
      const on = D.online();
      const L = D.db.logins.filter(l => role === "all" || l.role === role);
      const t = today();
      const staffRows = D.db.staff.map(s => { const log = D.db.staffLog.find(l => l.staffId === s.id && l.date === t); const cls = D.sessions({ staffId: s.id }, t, t).filter(x => !x.cancelled); const first = cls[0]; const late = log && first && log.in > first.start; const week = D.db.staffLog.filter(l => l.staffId === s.id && l.date >= addDays(t, -30)); return { s, log, cls, late, week, on: on.some(o => o.role === "staff" && o.ref === s.id) }; });
      el.innerHTML = `${head("Logins & online", "Who is online now, staff check-in times and every sign-in for students, parents and staff")}
      <div class="stats">${["staff", "parent", "student", "admin"].map(r => stat(`${ROLE[r]}s online`, on.filter(o => o.role === r).length, on.filter(o => o.role === r).map(o => esc(o.name.split(" ")[0])).join(", ") || "—", on.some(o => o.role === r) ? "ok" : "", r === "staff" ? "briefcase" : r === "admin" ? "shield" : "user")).join("")}${stat("Failed sign-ins (24 h)", D.db.logins.filter(l => !l.ok && Date.now() - l.at < 864e5).length, "Locks after 5 tries", "", "lock")}</div>
      ${card(`Staff check-ins · ${fmtDate(t, { day: true, long: true })}`, table([{ l: "Staff", r: r => `<div class="person">${avatarImg(r.s, 32)}<div><b>${esc(r.s.name)}</b><small>${esc(r.s.subjects.join(", "))}</small></div></div>` }, { l: "Now", r: r => r.on ? pill("Online", "ok") : pill("Offline") }, { l: "Classes today", cls: "r", r: r => r.cls.length }, { l: "First class", r: r => r.cls[0] ? fmtTime(r.cls[0].start) : "—" }, { l: "Checked in", r: r => r.log ? `${fmtTime(r.log.in)} ${r.late ? pill("Late", "warn") : ""}` : r.cls.length ? pill("Not yet", "bad") : "—" }, { l: "Checked out", r: r => r.log?.out ? fmtTime(r.log.out) : "—" }, { l: "Days present (30 d)", cls: "r", r: r => r.week.length }], staffRows, { csv: "staff-checkins" }))}
      ${card("Sign-in history", `<div class="filters" style="margin-bottom:12px">${sel("role", [["all", "Everyone"], ["staff", "Staff"], ["parent", "Parents"], ["student", "Students"], ["admin", "Admin"], ["unknown", "Unknown users"]], role, 'id="lr" aria-label="Role"')}</div>` + table([{ l: "When", r: l => fmtStamp(l.at) }, { l: "Who", r: l => l.ref ? `<b>${esc(D.nameOf({ role: l.role, ref: l.ref }))}</b>` : `<span class="muted">${esc(l.user || "unknown")}</span>` }, { l: "Role", r: l => esc(ROLE[l.role] || l.role) }, { l: "Device", r: l => esc(l.device) }, { l: "Result", r: l => l.ok ? pill("Signed in", "ok") : pill("Wrong password", "bad") }], L.slice(0, 200), { searchable: true, csv: "logins", dense: true }))}`;
      $("#lr", el).onchange = e => { role = e.target.value; render(); };
      wireTables(el);
    };
    render();
  },

  audit(el, params) {
    let who = params.who || "staff", q = "";
    const render = () => {
      const list = D.db.audit.filter(a => who === "all" || a.actor.role === who);
      el.innerHTML = `${head("Activity log", "Time-stamped record of every change made in the portal — who did what, and when. Nobody can edit it, so you can always trust it.")}
      <div class="filters">${sel("who", [["staff", "Changes by staff"], ["admin", "Changes by admin"], ["parent", "Parents"], ["student", "Students"], ["all", "Everyone"]], who, 'id="aw" aria-label="Who"')}</div>
      ${card("", table([{ l: "Time", r: a => `<span class="nowrap">${fmtStamp(a.at)}</span>` }, { l: "Who", r: a => `<div class="person">${avatarImg(D.personOf(a.actor) || { name: D.nameOf(a.actor) }, 28)}<div><b>${esc(D.nameOf(a.actor))}</b><small>${esc(ROLE[a.actor.role])}</small></div></div>` }, { l: "Action", r: a => `<b>${esc(a.action)}</b>` }, { l: "Details", r: a => esc(a.detail) }], list, { searchable: true, csv: "activity-log", dense: true }))}`;
      $("#aw", el).onchange = e => { who = e.target.value; render(); };
      wireTables(el);
    };
    render();
  },

  health(el, params, ctx) {
    const render = () => {
      const checks = runChecks(), score = healthScore(checks);
      const inc = D.db.incidents;
      const bad = checks.filter(c => c.level === "bad"), warn = checks.filter(c => c.level === "warn");
      const summary = bad.length || warn.length
        ? `I checked ${checks.length} areas. ${bad.length ? `<b>${bad.length} need attention now</b>: ${bad.map(c => esc(c.title.toLowerCase())).join("; ")}. ` : ""}${warn.length ? `${warn.length} warning${warn.length > 1 ? "s" : ""}: ${warn.map(c => esc(c.title.toLowerCase())).join("; ")}.` : ""} Use “Send reminder” to nudge the responsible teacher, or open the page to fix it.`
        : `I checked ${checks.length} areas and everything looks healthy. I'll keep watching and report any error from any device here.`;
      el.innerHTML = `${head("System health", "The AI operations agent watches the portal around the clock: it catches errors on every device, checks data and operations, and tells you what to do.", `<button class="btn btn--primary" data-run>${icon("refresh")} Run checks now</button>`)}
      <div class="grid g-main">
        <div class="card card--hl"><div class="card__b" style="display:flex;gap:20px;align-items:center;flex-wrap:wrap">${ring(score, "health score", score >= 85 ? "ok" : score >= 60 ? "warn" : "bad", 120)}<div style="flex:1;min-width:240px"><div class="kicker">${icon("sparkles")} Agent summary · ${fmtStamp(Date.now())}</div><p style="margin-top:8px">${summary}</p></div></div></div>
        ${card("Error reports", `<div class="stats" style="grid-template-columns:1fr 1fr">${stat("Open", inc.filter(i => i.status === "open").length, "", inc.some(i => i.status === "open") ? "bad" : "ok", "alert")}${stat("Resolved", inc.filter(i => i.status === "resolved").length, "", "", "check")}</div>`)}
      </div>
      ${card("Checks", checks.map(c => `<div class="health"><span class="hdot ${c.level === "info" ? "ok" : c.level}"></span><div><b>${esc(c.title)}</b> <small class="muted">· ${esc(c.area)}</small>${c.detail ? `<div class="muted small">${esc(c.detail)}</div>` : ""}</div><div class="btns">${c.nudge ? `<button class="btn btn--ghost btn--sm" data-nudge="${c.id}">${icon("bell")} Send reminder</button>` : ""}${c.go ? `<a class="btn btn--soft btn--sm" href="#/${c.go}">Open</a>` : ""}</div></div>`).join(""))}
      ${card("Error & incident log", table([{ l: "When", r: i => fmtStamp(i.at) }, { l: "Level", r: i => pill(i.level, i.level === "critical" ? "bad" : "warn") }, { l: "What happened", r: i => `<b>${esc(i.message)}</b>${i.count > 1 ? ` <small class="muted">×${i.count}</small>` : ""}${i.who ? `<br><small class="muted">${esc(i.who)} · ${esc(i.page || "")}</small>` : ""}${i.fix ? `<br><small style="color:var(--ok)">Fix: ${esc(i.fix)}</small>` : ""}` }, { l: "Status", r: i => status(i.status) }, { l: "", r: i => i.status === "open" ? `<button class="btn btn--soft btn--sm" data-res="${i.id}">Mark fixed</button>` : "" }], inc, { empty: "No incidents recorded." }))}`;
      $("[data-run]", el).onclick = () => { render(); toast("Checks complete."); };
      $$("[data-nudge]", el).forEach(b => b.onclick = () => { const c = checks.find(x => x.id === b.dataset.nudge); D.nudge(c.nudge.to, c.nudge.text); toast(`Reminder sent to ${D.nameOf(c.nudge.to)}.`); });
      $$("[data-res]", el).forEach(b => b.onclick = () => formModal({ title: "Mark as fixed", submitLabel: "Save", fields: field("What was done?", `<input name="fix" maxlength="160">`), submit(d) { D.resolveIncident(b.dataset.res, d.fix); render(); } }));
    };
    render();
  },

  year(el, params, ctx) {
    const render = () => {
      const y = D.db.settings.year;
      const sp = D.db.students.filter(s => s.status === "active").length;
      el.innerHTML = `${head("Academic year", "Student and parent data is kept for one academic year (1 April – 31 March). You decide when access ends and when the year is archived.")}
      <div class="grid g2">
        ${card(`${icon("calendar")} ${esc(y.label)} <button class="icon-btn" data-ey aria-label="Edit academic year">${icon("edit")}</button>`, `<dl class="kv"><dt>Starts</dt><dd>${fmtDate(y.start, { day: true })}</dd><dt>Ends</dt><dd>${fmtDate(y.end, { day: true })}</dd><dt>Students</dt><dd>${sp} active</dd><dt>Records</dt><dd>${D.db.invoices.length} invoices · ${D.db.exams.length} exams · ${Object.values(D.db.attendance).reduce((a, b) => a + Object.keys(b).length, 0)} class registers</dd></dl>
          <form class="form" id="yf" style="margin-top:16px"><div class="row">${field("Student & parent access until", `<input type="date" name="accessUntil" value="${y.accessUntil}" min="${today()}">`, "After this date students and parents can't sign in.")}${field("Schedule year-end on", `<input type="date" name="purgeOn" value="${y.purgeOn || ""}" min="${today()}">`, "You'll be reminded on this date to archive the year.")}</div><div class="btns"><button class="btn btn--primary">Save schedule</button></div></form>`)}
        <div class="card card--urgent"><div class="card__h"><h3 style="color:var(--bad)">${icon("archive")} End academic year</h3></div><div class="card__b"><p>Archives every student and parent record for <b>${esc(y.label)}</b> (attendance, marks, fees, feedback), downloads a backup, removes them from the live portal and closes student/parent access. Staff, classes and the timetable stay.</p><p class="muted small" style="margin-top:8px">Two clicks: review, then confirm.</p><button class="btn btn--danger" style="margin-top:14px" data-end>${icon("archive")} End ${esc(y.label)}…</button></div></div>
      </div>
      ${card("Archives", D.db.archives.length ? table([{ l: "Year", r: a => `<b>${esc(a.label)}</b>` }, { l: "Archived", r: a => fmtStamp(a.at) }, { l: "Size", cls: "r", r: a => Math.round(a.size / 1024) + " KB" }, { l: "", r: a => `<button class="btn btn--ghost btn--sm" data-dl="${esc(a.label)}">${icon("sheet")} Excel</button> <button class="btn btn--ghost btn--sm" data-dlj="${esc(a.label)}">${icon("download")} JSON</button>` }], D.db.archives) : empty("No archived years yet.", "archive"))}
      ${card("Demo tools", `<p class="muted small">Reset all demo data to the original sample (all tabs update).</p><div class="btns" style="margin-top:10px"><button class="btn btn--primary" data-export>${icon("sheet")} Download everything (Excel)</button><button class="btn btn--ghost" data-export-json>${icon("download")} Backup file (JSON)</button><button class="btn btn--ghost" data-reset>${icon("refresh")} Reset demo data</button></div>`)}`;
      $("[data-ey]", el).onclick = () => editYear(render);
      $("#yf", el).onsubmit = e => { e.preventDefault(); const f = e.target; D.setYear({ accessUntil: f.accessUntil.value, purgeOn: f.purgeOn.value }); toast("Schedule saved."); render(); };
      $("[data-end]", el).onclick = async () => {
        const ok = await confirm2({ title: `End academic year ${y.label}`, danger: true, kicker: "Click 1 of 2", summary: `<p>This will archive and remove from the live portal:</p><ul style="padding-left:18px;margin-top:8px"><li>${sp} students and their parents (access closed)</li><li>All attendance, exams, marks and answer-script requests</li><li>All invoices, payments and receipts</li><li>Feedback, notices and help requests</li></ul><p style="margin-top:8px">A backup file downloads automatically.</p>`, step2: "<b>Click 2 of 2 — this cannot be undone in the live portal.</b>", okLabel: "Archive & remove now" });
        if (!ok) return;
        const snap = D.endYear();
        download(`smartup-archive-${y.label.replace(/[^0-9A-Za-z]+/g, "-")}.xlsx`, workbook(JSON.parse(snap), `Smart Up archive ${y.label}`));
        toast(`Academic year ${y.label} archived. Student & parent access closed.`, "ok", 7000); render();
      };
      $$("[data-dl]", el).forEach(b => b.onclick = () => { const s = localStorage.getItem("su-portal-archive-" + b.dataset.dl); s ? download(`smartup-archive-${b.dataset.dl.replace(/[^0-9A-Za-z]+/g, "-")}.xlsx`, workbook(JSON.parse(s), `Smart Up archive ${b.dataset.dl}`)) : toast("Archive file not found on this device.", "err"); });
      $$("[data-dlj]", el).forEach(b => b.onclick = () => { const s = localStorage.getItem("su-portal-archive-" + b.dataset.dlj); s ? download(`smartup-archive-${b.dataset.dlj.replace(/[^0-9A-Za-z]+/g, "-")}.json`, s, "application/json") : toast("Archive file not found on this device.", "err"); });
      $("[data-export]", el).onclick = () => download(`smartup-portal-${today()}.xlsx`, workbook(JSON.parse(D.exportData()), "Smart Up portal export"));
      $("[data-export-json]", el).onclick = () => download(`smartup-portal-${today()}.json`, D.exportData(), "application/json");
      $("[data-reset]", el).onclick = async () => { if (await confirm1("Reset demo data?", "Everything returns to the original sample data. You'll be signed out.", "Reset", true)) { await D.reseed(); await clearFiles(); Object.keys(localStorage).filter(k => k.startsWith("su-portal-archive")).forEach(k => localStorage.removeItem(k)); D.logout(); location.hash = ""; location.reload(); } };
    };
    render();
  },

  enquiries(el, params, ctx) { leadsView(el, params, ctx); },
  tickets(el, params, ctx) { ticketsView(el, params, ctx); },
  payroll(el, params, ctx) { payrollApprovals(el, params, ctx); },
  pl(el) { plView(el, { title: "Profit & loss", actions: `<a class="btn btn--ghost" href="#/edit?k=expenses">${icon("edit")} Edit entries</a><a class="btn btn--ghost" href="#/payroll">${icon("briefcase")} Payslip approvals</a>` }); },

  profile(el) { profileView(el); }
};

/* ---------------- staff departments & access ---------------- */
function accessSummary(s) {
  if ((s.dept || "teaching") !== "teaching") return `${pill(D.DEPTS[s.dept], "info")} <small class="muted">No access to student records</small>`;
  const b = D.staffBatchIds(s);
  return `${(s.access?.subjects || s.subjects).map(x => pill(x, "brand")).join(" ")}<p class="muted small" style="margin-top:8px">${b.length ? b.map(id => esc(D.batch(id)?.short)).join(" · ") : "No classes assigned"} · ${D.db.students.filter(x => b.includes(x.batchId) && x.status === "active").length} students visible</p>`;
}
/** Department + (for teachers) which classes and subjects they may see. */
function accessFields(s = {}) {
  const dept = s.dept || "teaching";
  const subs = s.access?.subjects || s.subjects || [];
  const bats = s.access?.batchIds || [];
  return `${field("Department", `<div class="seg seg--4" role="radiogroup">${Object.entries(D.DEPTS).map(([k, v]) => `<label class="chk"><input type="radio" name="dept" value="${k}" ${dept === k ? "checked" : ""}> ${v}</label>`).join("")}</div>`, "Marketing, Finance and IT staff get their own tools and never see student records.")}
    <div data-teach>
      ${field("Subjects this teacher handles", `<div class="chips">${subjectsAll().map(x => `<label class="chip"><input type="checkbox" name="sub" value="${esc(x)}" ${subs.includes(x) ? "checked" : ""}><span>${esc(x)}</span></label>`).join("")}</div>`)}
      ${field("Classes they can access", `<div class="chips" data-bats>${D.db.batches.map(b => `<label class="chip" data-b="${b.id}"><input type="checkbox" name="bat" value="${b.id}" ${bats.includes(b.id) ? "checked" : ""}><span>${esc(b.name)}</span></label>`).join("")}</div>`, "Only classes that include one of the chosen subjects are offered — e.g. a Physics teacher is never given a Commerce class. Students of other classes stay hidden.")}
      <p class="note" data-preview></p>
    </div>`;
}
function wireAccess(m, isNew) {
  const f = $("#mf", m);
  const sync = (auto) => {
    const dept = $("[name=dept]:checked", f).value;
    $("[data-teach]", f).hidden = dept !== "teaching";
    const subs = $$("[name=sub]:checked", f).map(x => x.value);
    $$("[data-b]", f).forEach(l => {
      const b = D.batch(l.dataset.b), ok = Object.keys(b.subjects).some(x => subs.includes(x));
      l.hidden = !ok; const c = $("input", l);
      if (!ok) c.checked = false; else if (auto && isNew) c.checked = true;
    });
    const bats = $$("[name=bat]:checked", f).map(x => x.value);
    const n = D.db.students.filter(x => bats.includes(x.batchId) && x.status === "active").length;
    $("[data-preview]", f).innerHTML = dept === "teaching" ? (subs.length ? `Will see <b>${n} students</b> in ${bats.length} class${bats.length === 1 ? "" : "es"}: ${bats.map(id => esc(D.batch(id).short)).join(", ") || "—"}.` : "Choose the subjects first — matching classes appear below.") : "";
  };
  $$("[name=dept]", f).forEach(r => r.onchange = () => sync(false));
  $$("[name=sub]", f).forEach(c => c.onchange = () => sync(true));
  $$("[name=bat]", f).forEach(c => c.onchange = () => sync(false));
  sync(false);
}
const readAccess = f => ({ dept: $("[name=dept]:checked", f).value, subjects: $$("[name=sub]:checked", f).map(x => x.value), batchIds: $$("[name=bat]:checked", f).map(x => x.value) });
export function newStaffModal(after) {
  formModal({
    title: "Add a staff member", submitLabel: "Create account", wide: true,
    fields: `<div class="row">${field("Full name", `<input name="name" required>`)}${field("Designation", `<input name="designation" placeholder="e.g. Faculty / Accountant / Counsellor">`)}${field("Joined", `<input type="date" name="joined" value="${today()}">`)}</div>
      ${accessFields({ dept: "teaching" })}
      <div class="row">${field("Qualification", `<input name="qual">`)}${field("Phone", `<input name="phone" type="tel">`)}${field("Email", `<input type="email" name="email">`)}</div>
      <div class="row">${field("Basic pay (₹/month)", `<input type="number" name="base" min="0">`)}${field("Allowance (₹/month)", `<input type="number" name="allowance" min="0">`)}</div>`,
    onMount(m) { wireAccess(m, true); },
    async submit(d, el, f) {
      const a = readAccess(f);
      const r = await D.createStaff({ ...d, dept: a.dept, accessSubjects: a.subjects, accessBatches: a.batchIds });
      modal({ title: "Staff account created", kicker: D.DEPTS[a.dept], body: `<dl class="kv"><dt>Username</dt><dd><code>${esc(r.u)}</code></dd><dt>Temporary password</dt><dd><code>${esc(r.p)}</code></dd></dl><p class="note note--warn" style="margin-top:12px">Shown only once. They must change it at first sign-in.</p>`, foot: `<button class="btn btn--primary" data-close>Done</button>` });
      after();
    }
  });
}
function accessModal(s, after) {
  formModal({
    title: `Department & access · ${s.name}`, kicker: s.designation, submitLabel: "Save access", wide: true,
    note: "Changes apply immediately — the staff member's portal updates live.",
    fields: `${field("Designation", `<input name="designation" value="${esc(s.designation)}">`)}${accessFields(s)}`,
    onMount(m) { wireAccess(m, false); },
    submit(d, el, f) { D.setStaffAccess(s.id, { ...readAccess(f), designation: d.designation }); toast("Access updated."); after(); }
  });
}

/* ---------------- profiles ---------------- */
/** Small bar chart for a KPI tile. */
/** Search anyone and open their portal. */
export function findAccount() {
  const people = [...D.db.staff.map(p => ({ role: "staff", ref: p.id, name: p.name, sub: (p.dept || "teaching") === "teaching" ? (p.subjects.join(", ") || "Teacher") : D.DEPTS[p.dept] })), ...D.db.students.filter(x => x.status === "active").map(p => ({ role: "student", ref: p.id, name: p.name, sub: "Student · " + D.batch(p.batchId).short })), ...D.db.parents.filter(x => x.status === "active").map(p => ({ role: "parent", ref: p.id, name: p.name, sub: "Parent of " + p.studentIds.map(id => D.student(id)?.name.split(" ")[0]).join(", ") }))].filter(p => D.userOf(p.role, p.ref)?.status === "active");
  modal({
    title: "Open any account", kicker: "No password needed · recorded in the activity log",
    body: `<input class="input" id="faQ" placeholder="Search a name, class or subject…" autocomplete="off" style="width:100%"><div class="chips" style="margin:10px 0">${["All", "Staff", "Students", "Parents"].map((x, i) => `<button class="chip ${i ? "" : "is-on"}" data-fr="${["", "staff", "student", "parent"][i]}">${x}</button>`).join("")}</div><ul class="list fa" id="faL"></ul>`,
    onMount(m) {
      let role = "";
      const draw = () => { const q = $("#faQ", m).value.trim().toLowerCase(); const l = people.filter(p => (!role || p.role === role) && (!q || (p.name + " " + p.sub).toLowerCase().includes(q))).slice(0, 30); $("#faL", m).innerHTML = l.map(p => `<li>${avatarImg(D.personOf(p), 34)}<div class="list__main"><b>${esc(p.name)}</b><small>${esc(p.sub)}</small></div><button class="btn btn--primary btn--sm" data-oa="${p.role}|${p.ref}">${icon("enter")} Open</button></li>`).join("") || `<li class="muted">No match.</li>`; $$("[data-oa]", m).forEach(b => b.onclick = () => { const [ro, re] = b.dataset.oa.split("|"); openAs(ro, re); }); };
      $("#faQ", m).oninput = draw; $$("[data-fr]", m).forEach(b => b.onclick = () => { role = b.dataset.fr; $$("[data-fr]", m).forEach(x => x.classList.toggle("is-on", x === b)); draw(); });
      draw(); setTimeout(() => $("#faQ", m).focus(), 50);
    }
  });
}
/** Admin opens anyone's portal without their password (audited, banner on every page). */
export function openAs(role, ref) { D.viewAs(role, ref).then(() => { history.replaceState(null, "", location.pathname); location.reload(); }, e => toast(e.message, "err")); }
function accountActions(role, ref, after) {
  const u = D.userOf(role, ref);
  return `<div class="btns" style="margin-top:14px">${u && u.status === "active" ? `<button class="btn btn--primary btn--sm" data-va>${icon("enter")} Open their portal</button>` : ""}${u ? `${u.status === "active" ? `<button class="btn btn--ghost btn--sm" data-dis>${icon("lock")} Disable sign-in</button>` : `<button class="btn btn--ghost btn--sm" data-ena>${icon("check")} Enable sign-in</button>`}<button class="btn btn--ghost btn--sm" data-rpw>${icon("refresh")} Reset password</button>` : ""}<button class="btn btn--ghost btn--sm" data-edt>${icon("edit")} Edit</button><button class="btn btn--danger btn--sm" data-rm>${icon("trash")} Delete</button></div>`;
}
function wireAccount(m, close, role, ref, coll, rec, after) {
  $("[data-va]", m) && ($("[data-va]", m).onclick = () => openAs(role, ref));
  $("[data-dis]", m) && ($("[data-dis]", m).onclick = () => { D.setUserStatus(role, ref, "disabled"); toast("Sign-in disabled."); close(); after(); });
  $("[data-ena]", m) && ($("[data-ena]", m).onclick = () => { D.setUserStatus(role, ref, "active"); toast("Sign-in enabled."); close(); after(); });
  $("[data-rpw]", m) && ($("[data-rpw]", m).onclick = async () => { const r = await D.resetPassword(role, ref); modal({ title: "Temporary password", body: `<dl class="kv"><dt>Username</dt><dd><code>${esc(r.u)}</code></dd><dt>Password</dt><dd><code>${esc(r.p)}</code></dd></dl><p class="note note--warn" style="margin-top:10px">Shown once. Share it privately; they must change it at sign-in.</p>`, foot: `<button class="btn btn--primary" data-close>Done</button>` }); });
  $("[data-edt]", m).onclick = () => { close(); editRecord(coll, ref, after); };
  $("[data-rm]", m).onclick = async () => { const ok = await confirm2({ title: `Delete ${rec.name}?`, danger: true, summary: `<p>This removes ${esc(rec.name)} from the portal${role === "student" ? " (attendance and marks stay in the year archive)" : ""}.</p>`, check: "I understand this cannot be undone.", okLabel: "Delete" }); if (ok) { D.setUserStatus(role, ref, "disabled"); D.deleteRecord(coll, ref); toast("Deleted."); close(); after(); } };
}
function parentProfile(p, after) {
  modal({
    title: p.name, kicker: "Parent", body: `<dl class="kv"><dt>Phone</dt><dd>${esc(p.phone)}</dd><dt>Email</dt><dd>${esc(p.email)}</dd><dt>Children</dt><dd>${p.studentIds.map(id => esc(D.student(id)?.name) + " · " + esc(D.batch(D.student(id)?.batchId)?.short)).join("<br>")}</dd><dt>Username</dt><dd><code>${esc(D.userOf("parent", p.id)?.u || "—")}</code></dd></dl>${accountActions("parent", p.id, after)}`,
    onMount(m, close) { wireAccount(m, close, "parent", p.id, "parents", p, after); }
  });
}
function staffProfile(s, after) {
  const tt = D.db.timetable.filter(t => t.staffId === s.id);
  const classes = [...new Set(tt.map(t => t.batchId))];
  const log = D.db.staffLog.filter(l => l.staffId === s.id && l.date >= addDays(today(), -30));
  const fb = D.db.feedback.filter(f => f.staffId === s.id);
  const avg = fb.length ? fb.reduce((a, f) => a + f.ratings.overall, 0) / fb.length : 0;
  const slips = D.db.payslips.filter(p => p.staffId === s.id && p.status === "paid");
  const acts = D.db.audit.filter(a => a.actor.role === "staff" && a.actor.ref === s.id).slice(0, 8);
  const marked = Object.values(D.db.attMeta).filter(m => m.by === s.id).length;
  modal({
    title: s.name, kicker: `${s.designation} · joined ${fmtDate(s.joined)}`, wide: true,
    body: `<div class="prof">${avatarImg(s, 76)}<div><h3>${esc(s.name)} ${pill(D.DEPTS[s.dept || "teaching"], "info")}</h3><div style="margin-top:6px">${accessSummary(s)}</div><button class="btn btn--ghost btn--sm" data-access style="margin-top:8px">${icon("lock")} Department & access</button><p class="muted small" style="margin-top:6px">${esc(s.qual)} · ${esc(s.phone)} · ${esc(s.email)}</p></div></div>
    <div class="stats" style="margin-top:16px">${stat("Classes / week", tt.length, classes.map(b => D.batch(b).short).join(", "), "", "calendar")}${stat("Days present (30 d)", log.length, `${log.filter(l => l.in > "15:45" && l.in < "16:30").length} late check-ins`, "", "checks")}${stat("Class rating", avg ? avg.toFixed(2) : "—", `${fb.length} anonymous ratings`, avg >= 4 ? "ok" : "warn", "star")}${stat("Registers marked", marked, "class days this year", "info", "clipboard")}</div>
    <div class="grid g2" style="margin-top:16px">${card("Designated classes & subjects", `<ul class="list">${classes.map(b => `<li><div class="list__main"><b>${esc(D.batch(b).name)}</b><small>${[...new Set(tt.filter(t => t.batchId === b).map(t => t.subject))].join(", ")} · ${tt.filter(t => t.batchId === b).length} slots/week</small></div></li>`).join("")}</ul>`)}${card("Recent activity", acts.length ? `<ul class="list">${acts.map(a => `<li><div class="list__main"><b>${esc(a.action)}</b><small>${fmtStamp(a.at)} — ${esc(a.detail.slice(0, 80))}</small></div></li>`).join("")}</ul>` : empty("No changes yet."))}</div>
    <div class="grid g2" style="margin-top:16px">${card("Check-ins (last 30 days)", table([{ l: "Date", r: l => fmtDate(l.date, { day: true, noYear: true }) }, { l: "In", r: l => fmtTime(l.in) }, { l: "Out", r: l => l.out ? fmtTime(l.out) : "—" }], log.slice().reverse().slice(0, 10), { dense: true }))}${card("Salary", `<dl class="kv"><dt>Basic</dt><dd>${money(s.base)}</dd><dt>Allowance</dt><dd>${money(s.allowance)}</dd><dt>Paid this year</dt><dd>${money(slips.reduce((a, p) => a + p.net, 0))} (${slips.length} months)</dd></dl><div class="btns" style="margin-top:10px">${slips.slice(-3).reverse().map(p => `<button class="btn btn--ghost btn--sm" data-slip="${p.id}">${fmtMonth(p.month + "-01").slice(0, 3)} payslip</button>`).join("")}</div>`)}</div>
    ${accountActions("staff", s.id, after)}`,
    onMount(m, close) {
      $$("[data-slip]", m).forEach(b => b.onclick = () => payslipDoc(slips.find(p => p.id === b.dataset.slip)));
      $("[data-access]", m).onclick = () => { close(); accessModal(D.staff(s.id), after); };
      wireAccount(m, close, "staff", s.id, "staff", s, after);
    }
  });
}
export function slotModal(t, after, batchId) {
  const b = t ? t.batchId : batchId;
  formModal({
    title: t ? `Edit weekly slot · ${t.subject}` : "Add weekly slot", kicker: D.batch(b).name, submitLabel: "Save & notify",
    fields: `<div class="row">${field("Day", sel("dow", [[1, "Monday"], [2, "Tuesday"], [3, "Wednesday"], [4, "Thursday"], [5, "Friday"], [6, "Saturday"], [0, "Sunday"]], t?.dow ?? 1))}${field("Subject", sel("subject", Object.keys(D.batch(b).subjects), t?.subject))}${field("Teacher", sel("staffId", teaching().map(s => [s.id, `${s.name} (${s.subjects.join(", ")})`]), t?.staffId), "Assigning a teacher also gives them access to this class.")}</div>
      <div class="row">${field("Starts", `<input type="time" name="start" value="${t?.start || "16:00"}" required>`)}${field("Ends", `<input type="time" name="end" value="${t?.end || "17:30"}" required>`)}${field("Mode", sel("mode", [["offline", "Offline"], ["online", "Online"]], t?.mode || "offline"))}</div>
      <div class="row">${field("Meeting link (online)", `<input name="link" type="url" value="${esc(t?.link || "")}" placeholder="https://meet.google.com/…">`)}${field("Room (offline)", `<input name="room" value="${esc(t?.room || D.batch(b).room)}">`)}</div>
      ${t ? `<label class="chk"><input type="checkbox" name="del"><span style="color:var(--bad)">Remove this slot from the timetable</span></label>` : ""}`,
    submit(d) {
      if (t && d.del) { D.deleteTimetable(t.id); toast("Slot removed — class notified."); after(); return; }
      const rec = { batchId: b, dow: +d.dow, subject: d.subject, staffId: d.staffId, start: d.start, end: d.end, mode: d.mode, link: d.link, room: d.room };
      if (t) {
        const c = D.clashes(rec, t.id); if (c.length) throw new Error(`Clash with ${c.map(x => `${x.subject} (${D.batch(x.batchId).short}) ${x.start}–${x.end}`).join("; ")}.`);
        if (d.mode === "online" && !/^https:\/\//.test(d.link)) throw new Error("Online classes need a meeting link starting with https://");
        D.updateRecurring(t.id, { dow: +d.dow, subject: d.subject, staffId: d.staffId, start: d.start, end: d.end, mode: d.mode, link: d.mode === "online" ? d.link : "", room: d.mode === "offline" ? d.room : "" });
      } else D.addTimetable(rec);
      toast("Timetable saved — students and parents notified."); after();
    }
  });
}
