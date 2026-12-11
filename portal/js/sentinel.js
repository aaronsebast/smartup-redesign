/* Sentinel — the portal's operations agent.
   1. Catches runtime errors on any signed-in device and reports them to the admin.
   2. Runs integrity and operations checks (missing links, clashes, unmarked attendance,
      stuck approvals, data consistency, storage, security) and explains each finding. */
import * as D from "./db.js";
import { today, addDays, fmtDate, fmtTime, toMin } from "./util.js";

let reported = 0;
export function initSentinel() {
  const report = (message, detail) => {
    if (reported++ > 8) return; // avoid floods from one broken page
    try { D.reportIncident({ level: "critical", source: "Error monitor", message: String(message).slice(0, 200), detail: String(detail || "").slice(0, 600), who: D.me ? `${D.me.role} · ${D.me.name}` : "signed-out visitor", page: location.hash || "/" }); } catch { /* storage unavailable */ }
  };
  addEventListener("error", e => { if (e.message) report(e.message, `${e.filename || ""}:${e.lineno || ""}`); });
  addEventListener("unhandledrejection", e => report(e.reason?.message || e.reason || "Unhandled promise rejection", e.reason?.stack));
}

const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Returns findings: {id, level:'bad'|'warn'|'ok'|'info', area, title, detail, go?, nudge?:{to,text}} */
export function runChecks() {
  const db = D.db, out = [];
  const add = f => out.push(f);
  const t = today();

  // 1. online classes without a meeting link (next 7 days)
  const noLink = D.sessions({}, t, addDays(t, 7)).filter(s => s.mode === "online" && !s.cancelled && !s.link);
  if (noLink.length) add({ id: "link", level: "bad", area: "Classes", title: `${noLink.length} online class${noLink.length > 1 ? "es have" : " has"} no meeting link`, detail: noLink.slice(0, 4).map(s => `${s.subject} · ${D.batch(s.batchId).short} · ${fmtDate(s.date, { noYear: true })} ${fmtTime(s.start)}`).join("; "), go: "classes", nudge: { to: { role: "staff", ref: noLink[0].staffId }, text: `Please add the meeting link for your online ${noLink[0].subject} class on ${fmtDate(noLink[0].date, { noYear: true })}.` } });
  else add({ id: "link", level: "ok", area: "Classes", title: "Every online class has a meeting link" });

  // 2. timetable clashes
  const cl = [];
  db.timetable.forEach(a => D.clashes(a, a.id).forEach(b => { if (a.id < b.id) cl.push([a, b]); }));
  if (cl.length) add({ id: "clash", level: "bad", area: "Classes", title: `${cl.length} timetable clash${cl.length > 1 ? "es" : ""}`, detail: cl.slice(0, 3).map(([a, b]) => `${WEEK[a.dow]} ${a.start}: ${a.subject} (${D.batch(a.batchId).short}) overlaps ${b.subject} (${D.batch(b.batchId).short})`).join("; "), go: "classes" });
  else add({ id: "clash", level: "ok", area: "Classes", title: "No timetable clashes for teachers or rooms" });

  // 3. attendance not marked (past 7 days)
  const miss = [];
  for (let d = addDays(t, -7); d < t; d = addDays(d, 1)) db.batches.forEach(b => {
    const ss = D.sessions({ batchIds: [b.id] }, d, d).filter(s => !s.cancelled);
    if (ss.length && !db.attendance[b.id]?.[d]) miss.push({ b, d, staffId: ss[0].staffId });
  });
  if (miss.length) add({ id: "att", level: "warn", area: "Attendance", title: `Attendance missing for ${miss.length} class day${miss.length > 1 ? "s" : ""}`, detail: miss.slice(0, 4).map(m => `${m.b.short} · ${fmtDate(m.d, { noYear: true })} (${D.staff(m.staffId)?.name})`).join("; "), go: "attendance", nudge: { to: { role: "staff", ref: miss[0].staffId }, text: `Reminder: attendance for ${miss[0].b.short} on ${fmtDate(miss[0].d, { noYear: true })} is not marked yet.` } });
  else add({ id: "att", level: "ok", area: "Attendance", title: "Attendance is up to date for the last 7 days" });

  // 4. approvals waiting
  const old = db.approvals.filter(a => a.status === "pending" && Date.now() - a.at > 24 * 3600e3);
  const pend = db.approvals.filter(a => a.status === "pending");
  if (old.length) add({ id: "appr", level: "warn", area: "Finance & admissions", title: `${old.length} approval${old.length > 1 ? "s" : ""} waiting more than 24 hours`, detail: "Parents see these as 'being verified' until you decide.", go: "approvals" });
  else if (pend.length) add({ id: "appr", level: "info", area: "Finance & admissions", title: `${pend.length} approval${pend.length > 1 ? "s" : ""} waiting`, go: "approvals" });
  else add({ id: "appr", level: "ok", area: "Finance & admissions", title: "No approvals waiting" });

  // 5. marks not published
  const late = db.exams.filter(e => e.status !== "published" && e.date < addDays(t, -5));
  if (late.length) add({ id: "marks", level: "warn", area: "Exams", title: `${late.length} exam${late.length > 1 ? "s" : ""} finished 5+ days ago without published marks`, detail: late.slice(0, 4).map(e => `${e.subject} ${e.title} · ${D.batch(e.batchId).short}`).join("; "), go: "exams", nudge: { to: { role: "staff", ref: late[0].by }, text: `Please enter and publish marks for ${late[0].subject} ${late[0].title} (${D.batch(late[0].batchId).short}).` } });
  else add({ id: "marks", level: "ok", area: "Exams", title: "Results are published on time" });

  // 6. urgent staff requests
  const urg = D.threadsForMe().filter(x => x.priority === "urgent" && x.status !== "resolved");
  if (urg.length) add({ id: "urgent", level: "bad", area: "Staff requests", title: `${urg.length} urgent staff request${urg.length > 1 ? "s" : ""} open`, detail: urg.map(x => `${x.subject} — ${D.nameOf(x.a)}`).join("; "), go: "messages" });

  // 7. data consistency
  const bad = [];
  db.students.forEach(s => { if (!D.batch(s.batchId)) bad.push(`${s.name}: class missing`); if (!D.parent(s.parentId)) bad.push(`${s.name}: parent record missing`); });
  db.invoices.forEach(i => { if (!D.student(i.studentId)) bad.push(`${i.no}: student missing`); if (i.status === "paid" && !i.approval) bad.push(`${i.no}: paid without admin approval`); if (i.total !== i.items.reduce((a, x) => a + x.amt, 0)) bad.push(`${i.no}: total doesn't match items`); });
  db.timetable.forEach(x => { if (!D.staff(x.staffId)) bad.push(`${x.subject} (${x.batchId}): teacher missing`); });
  if (bad.length) add({ id: "data", level: "bad", area: "Data integrity", title: `${bad.length} data problem${bad.length > 1 ? "s" : ""} found`, detail: bad.slice(0, 5).join("; ") });
  else add({ id: "data", level: "ok", area: "Data integrity", title: "All records are consistent (students, parents, invoices, timetable)" });

  // 8. storage
  let used = 0; try { for (const k in localStorage) if (Object.hasOwn(localStorage, k)) used += (localStorage[k].length + k.length) * 2; } catch { /* ignore */ }
  const pct = Math.round((used / (5 * 1024 * 1024)) * 100);
  add({ id: "store", level: pct > 80 ? "bad" : pct > 60 ? "warn" : "ok", area: "System", title: `Demo storage ${pct}% used`, detail: pct > 60 ? "Archive the academic year or export data to free space." : "" });

  // 9. security: failed sign-ins
  const fails = db.logins.filter(l => !l.ok && Date.now() - l.at < 24 * 3600e3);
  const byUser = {}; fails.forEach(f => { const k = f.user || f.ref || "unknown"; byUser[k] = (byUser[k] || 0) + 1; });
  const hot = Object.entries(byUser).filter(([, n]) => n >= 3);
  if (hot.length) add({ id: "sec", level: "warn", area: "Security", title: `Repeated failed sign-ins for ${hot.map(([u, n]) => `${u} (${n})`).join(", ")}`, detail: "Accounts lock for 5 minutes after 5 wrong passwords. Reset the password if this wasn't the user.", go: "logins" });
  else add({ id: "sec", level: "ok", area: "Security", title: `No suspicious sign-in activity (${fails.length} failed in 24 h)` });

  // 10. academic year
  const y = db.settings.year;
  const daysLeft = Math.round((new Date(y.accessUntil) - new Date(t)) / 864e5);
  if (y.purgeOn && y.purgeOn <= t) add({ id: "year", level: "bad", area: "Academic year", title: "Scheduled year-end is due", detail: `Planned for ${fmtDate(y.purgeOn)}. Open Academic year to archive and close access.`, go: "year" });
  else add({ id: "year", level: daysLeft < 30 ? "warn" : "info", area: "Academic year", title: `Student & parent access ends ${fmtDate(y.accessUntil)} (${daysLeft} days)`, go: "year" });

  // 11. academic risk
  const low = db.students.filter(s => s.status === "active").filter(s => { const st = D.attStats(D.attendanceOf(s.id, y.start, t)); return st.counted > 10 && st.rate < 75; });
  if (low.length) add({ id: "risk", level: "info", area: "Students", title: `${low.length} student${low.length > 1 ? "s" : ""} below 75% attendance`, detail: low.slice(0, 5).map(s => s.name).join(", "), go: "attendance" });

  // 12. open incidents
  const inc = db.incidents.filter(i => i.status === "open");
  if (inc.length) add({ id: "inc", level: inc.some(i => i.level === "critical") ? "bad" : "warn", area: "Errors", title: `${inc.length} error report${inc.length > 1 ? "s" : ""} from devices`, detail: inc.slice(0, 2).map(i => i.message).join("; ") });
  else add({ id: "inc", level: "ok", area: "Errors", title: "No errors reported from any device" });

  // 13. enquiries pending 3+ days
  const odl = (db.leads || []).filter(D.leadOverdue);
  if (odl.length) add({ id: "leads", level: "warn", area: "Marketing", title: `${odl.length} enquir${odl.length > 1 ? "ies" : "y"} pending for 3+ days`, detail: odl.slice(0, 4).map(l => `${l.name} (${l.interest})`).join("; "), go: "enquiries?status=urgent" });
  else add({ id: "leads", level: "ok", area: "Marketing", title: "Every enquiry has been followed up within 3 days" });
  const unshared = (db.leads || []).filter(l => !l.shared && l.status !== "completed");
  if (unshared.length) add({ id: "leads2", level: "info", area: "Marketing", title: `${unshared.length} new enquir${unshared.length > 1 ? "ies" : "y"} not yet sent to the marketing team`, go: "enquiries?status=unshared" });

  // 14. IT tickets over 3 days
  const odt = (db.tickets || []).filter(D.ticketOverdue);
  if (odt.length) add({ id: "it", level: "warn", area: "Team requests", title: `${odt.length} team request${odt.length > 1 ? "s" : ""} not completed in 3 days`, detail: odt.map(x => x.title).join("; "), go: "tickets" });
  else add({ id: "it", level: "ok", area: "Team requests", title: "IT, Finance and Marketing requests are completed within 3 days" });

  // 15. payroll waiting for approval
  const ps = (db.payslips || []).filter(p => p.status === "submitted");
  if (ps.length) add({ id: "pay", level: "warn", area: "Finance", title: `${ps.length} payslip${ps.length > 1 ? "s" : ""} waiting for admin approval`, detail: "Staff can't see their salary until you approve.", go: "payroll" });

  // 16. access rules
  const acc = [];
  db.staff.forEach(s => { if ((s.dept || "teaching") === "teaching" && s.status !== "disabled" && !D.staffBatchIds(s).length) acc.push(`${s.name} has no classes assigned`); });
  db.timetable.forEach(x => { const s = D.staff(x.staffId); if (s && s.dept && s.dept !== "teaching") acc.push(`${x.subject} (${D.batch(x.batchId)?.short}) is assigned to ${s.name}, who is not teaching staff`); });
  if (acc.length) add({ id: "access", level: "warn", area: "Access", title: `${acc.length} staff access issue${acc.length > 1 ? "s" : ""}`, detail: acc.slice(0, 4).join("; "), go: "people?tab=staff" });
  else add({ id: "access", level: "ok", area: "Access", title: "Teachers see only their assigned classes; office staff see no student records" });

  const order = { bad: 0, warn: 1, info: 2, ok: 3 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}
export function healthScore(list = runChecks()) {
  const pen = list.reduce((a, f) => a + (f.level === "bad" ? 18 : f.level === "warn" ? 7 : f.level === "info" ? 1 : 0), 0);
  return Math.max(0, 100 - pen);
}
