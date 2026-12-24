/* Staff (teacher) portal. Teachers work only with the classes they teach. */
import { papersView } from "./papers.js";
import * as D from "../db.js";
import { heroize as _hero } from "../ui.js";
import { $, $$, esc, fmtDate, fmtTime, fmtMonth, today, addDays, monthStart, addMonths, ago, money, pct, grade, fmtStamp, monthKey, dow, toMin, isURL } from "../util.js";
import { icon, card, empty, pill, status, stat, tabs, table, wireTables, modal, formModal, field, sel, toast, avatarImg, confirm1, attDot, attBar, attLegend, hbars, columns, line, pickAndStore, openFile, printDoc, ATT_LABEL } from "../ui.js";
import { head, sessRow, daysList, materialsView, messagesView, noticeList, profileView, stars, showPaper } from "./shared.js";
import { chaptersOf, countChapters, library } from "../materials.js";

import { dayBoard, boardDay, wireBoard } from "../board.js";
import { calendarView } from "./calendar.js";
import { broadcastView } from "./broadcast.js";
import { student360 } from "./student360.js";

export const home = "home";
const T = () => D.staff(D.me.ref);
const myB = () => D.myBatchIds();
const mySubjects = batchId => [...new Set(D.db.timetable.filter(t => t.staffId === D.me.ref && t.batchId === batchId).map(t => t.subject))];
const myExams = () => D.db.exams.filter(e => myB().includes(e.batchId) && (e.by === D.me.ref || mySubjects(e.batchId).includes(e.subject)));
const unmarked = () => {
  const out = [];
  for (let d = addDays(today(), -6); d <= today(); d = addDays(d, 1)) {
    const ss = D.sessions({ staffId: D.me.ref }, d, d).filter(s => !s.cancelled && (d < today() || D.sessionStatus(s) !== "upcoming"));
    [...new Set(ss.map(s => s.batchId))].forEach(b => { if (!D.db.attendance[b]?.[d]) out.push({ batchId: b, date: d }); });
  }
  return out;
};
const pendingReq = () => D.db.paperReq.filter(r => r.status === "pending" && myExams().some(e => e.id === r.examId));
const openAssist = () => D.db.assist.filter(a => a.staffId === D.me.ref && a.status === "open");
const marksDue = () => myExams().filter(e => e.status === "completed" || (e.status === "upcoming" && e.date < today()));

export const nav = [
  { items: [
    { id: "home", label: "Today", icon: "home" },
    { id: "attendance", label: "Attendance", icon: "checks", badge: () => unmarked().length, urgent: () => unmarked().some(u => u.date < today()) },
    { id: "calendar", label: "Calendar", icon: "calendar" },
    { id: "schedule", label: "Classes and timing", icon: "clock" },
    { id: "students", label: "My students", icon: "users" },
    { id: "exams", label: "Exams & marks", icon: "clipboard", badge: () => marksDue().length + pendingReq().length }
  ] },
  { group: "Teaching", items: [
    { id: "send", label: "Send a message", icon: "send" },
    { id: "materials", label: "Upload materials", icon: "upload" },
    { id: "papers", label: "Question bank", icon: "file" },
    { id: "notices", label: "Notices", icon: "bell" },
    { id: "feedback", label: "Class feedback", icon: "star" },
    { id: "help", label: "Student questions", icon: "help", badge: () => openAssist().length },
    { id: "plans", label: "Plans & resources", icon: "layers" }
  ] },
  { group: "Office", items: [
    { id: "fees", label: "Fees (invoices)", icon: "wallet" },
    { id: "messages", label: "Messages", icon: "chat", badge: () => D.myNotifications().filter(n => !n.read && n.link === "messages").length },
    { id: "salary", label: "My salary", icon: "briefcase" }
  ] }
];

export function urgent() {
  const out = [];
  D.myNotifications().filter(n => !n.read && n.level === "urgent" && !D.isUrgentNote(n)).slice(0, 2).forEach(n => out.push({ title: n.text, go: n.link }));
  const late = unmarked().filter(u => u.date < today());
  if (late.length) out.push({ title: `Attendance not marked for ${late.length} past class day${late.length > 1 ? "s" : ""}`, text: late.map(u => `${D.batch(u.batchId).short} · ${fmtDate(u.date, { noYear: true })}`).join(", "), go: "attendance" });
  return out;
}

/* ---------------- class change modal (shared with admin) ---------------- */
export function editSession(s, after) {
  const t = D.db.timetable.find(x => x.id === s.ttId);
  formModal({
    title: `${s.subject} · ${D.batch(s.batchId).short}`, kicker: fmtDate(s.date, { day: true, long: true }), submitLabel: "Save & notify",
    note: "Students and parents of this class are notified immediately. Changes to today's class are highlighted on their home screen.",
    fields: `<div class="row">${field("Starts", `<input type="time" name="start" value="${s.start}" required>`)}${field("Ends", `<input type="time" name="end" value="${s.end}" required>`, "Change this to extend or shorten the class.")}</div>
      ${field("Mode", `<div class="seg" role="radiogroup"><label class="chk" style="padding:5px 10px"><input type="radio" name="mode" value="offline" ${s.mode === "offline" ? "checked" : ""}> Offline (at centre)</label><label class="chk" style="padding:5px 10px"><input type="radio" name="mode" value="online" ${s.mode === "online" ? "checked" : ""}> Online</label></div>`)}
      <div data-on>${field("Meeting link", `<input name="link" type="url" placeholder="https://meet.google.com/…" value="${esc(s.link || "")}">`, "Required for online classes — students join from this link.")}</div>
      <div data-off>${field("Room", `<input name="room" value="${esc(s.room || D.batch(s.batchId).room)}">`)}</div>
      ${field("Note for students & parents (optional)", `<input name="note" maxlength="160" value="${esc(s.note || "")}" placeholder="e.g. Extended for revision">`)}
      ${s.extra ? "" : field("Apply to", sel("scope", [["day", `Only ${fmtDate(s.date, { day: true, noYear: true })}`], ["week", `Every ${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][dow(s.date)]} (weekly timetable)`]]))}
      <label class="chk"><input type="checkbox" name="cancel" ${s.cancelled && !s.holiday ? "checked" : ""}><span>Cancel this class</span></label>`,
    onMount(m) {
      const sync = () => { const on = $("[name=mode]:checked", m).value === "online"; $("[data-on]", m).hidden = !on; $("[data-off]", m).hidden = on; $("[name=link]", m).required = on; };
      $$("[name=mode]", m).forEach(r => r.onchange = sync); sync();
    },
    submit(d) {
      if (d.mode === "online" && !isURL(d.link)) throw new Error("Online classes need a meeting link that starts with https://");
      if (toMin(d.end) <= toMin(d.start)) throw new Error("End time must be after the start time.");
      if (d.scope === "week") { D.updateRecurring(t.id, { start: d.start, end: d.end, mode: d.mode, link: d.mode === "online" ? d.link : "", room: d.mode === "offline" ? d.room : "" }); toast("Weekly timetable updated and class notified."); }
      else {
        const patch = { start: d.start, end: d.end, mode: d.mode, link: d.mode === "online" ? d.link : "", room: d.mode === "offline" ? d.room : "", note: d.note, cancelled: !!d.cancel };
        const msg = D.updateSession(s, patch); toast("Saved. " + msg);
      }
      after?.();
    }
  });
}
export function extraClass(batchIds, after, staffChoice = false) {
  formModal({
    title: "Add an extra class", submitLabel: "Add & notify",
    fields: `<div class="row">${field("Class", sel("batchId", batchIds.map(b => [b, D.batch(b).name])))}${field("Subject", `<select name="subject"></select>`)}</div>
      ${staffChoice ? field("Teacher", sel("staffId", D.db.staff.map(s => [s.id, s.name]))) : ""}
      <div class="row">${field("Date", `<input type="date" name="date" min="${today()}" value="${addDays(today(), 1)}" required>`)}${field("Starts", `<input type="time" name="start" value="16:00" required>`)}${field("Ends", `<input type="time" name="end" value="17:30" required>`)}</div>
      ${field("Mode", sel("mode", [["offline", "Offline (at centre)"], ["online", "Online"]]))}
      <div data-on hidden>${field("Meeting link", `<input name="link" type="url" placeholder="https://meet.google.com/…">`, "Mandatory for online classes.")}</div>
      <div data-off>${field("Room", `<input name="room" placeholder="Room">`)}</div>`,
    onMount(m) {
      const b = $("[name=batchId]", m), su = $("[name=subject]", m), mo = $("[name=mode]", m);
      const fill = () => { const subs = staffChoice ? Object.keys(D.batch(b.value).subjects) : mySubjects(b.value); su.innerHTML = subs.map(x => `<option>${esc(x)}</option>`).join(""); $("[name=room]", m).value = D.batch(b.value).room; };
      b.onchange = fill; fill();
      mo.onchange = () => { $("[data-on]", m).hidden = mo.value !== "online"; $("[data-off]", m).hidden = mo.value === "online"; };
    },
    submit(d) { D.addExtraSession({ ...d }); toast("Extra class added — students and parents notified."); after?.(); }
  });
}

/* ---------------- admission (shared with admin) ---------------- */
export function admissionModal(batchIds, after) {
  formModal({
    title: "New admission", kicker: "Creates student & parent dashboards", wide: true, submitLabel: D.me.role === "admin" ? "Create & activate" : "Create & send for approval",
    note: D.me.role === "admin" ? "As admin, the accounts go live immediately." : "The new dashboards go live as soon as the administrator approves them. You'll be notified.",
    fields: `<h4>Student</h4><div class="row">${field("Full name", `<input name="name" required maxlength="80">`)}${field("Date of birth", `<input type="date" name="dob">`)}${field("School", `<input name="school" maxlength="80">`)}</div>
      <div class="row">${field("Class & syllabus", sel("batchId", batchIds.map(b => [b, D.batch(b).name])))}${field("Joining date", `<input type="date" name="joined" value="${today()}" required>`, "Attendance before this date shows as 'Not joined' (grey).")}</div>
      <div class="note" id="autoMat"></div>
      <h4>Parent / guardian</h4><div class="row">${field("Name", `<input name="parentName" required maxlength="80">`)}${field("Mobile number", `<input name="parentPhone" inputmode="tel" required placeholder="+91 9XXXXXXXXX">`, "Used as the parent's username.")}${field("Email (optional)", `<input type="email" name="parentEmail">`)}</div>`,
    onMount(m) {
      const b = $("[name=batchId]", m);
      const sync = () => { const B = D.batch(b.value); const lib = library(B); $("#autoMat", m).innerHTML = `${icon("book")} <b>Study materials are added automatically:</b> ${lib.length} subjects · ${countChapters(B)} chapters from the ${B.board === "kerala" ? "SCERT Kerala" : "NCERT/CBSE"} textbooks, official textbook links and ${D.db.materials.filter(x => x.batchId === B.id).length} class notes — all downloadable from day one.`; };
      b.onchange = sync; sync();
    },
    async submit(d) {
      if (!/^\+?[\d\s-]{10,15}$/.test(d.parentPhone.trim())) throw new Error("Enter a valid mobile number.");
      const r = await D.createAdmission(d);
      modal({
        title: r.pending ? "Sent for approval" : "Accounts created", kicker: d.name,
        body: `<p>${r.pending ? "The administrator has been notified. Share these sign-in details with the family <b>after</b> approval:" : "The accounts are live. Share these sign-in details with the family:"}</p>
          <dl class="kv" style="margin-top:12px"><dt>Student username</dt><dd><code>${esc(r.student.u)}</code></dd><dt>Temporary password</dt><dd><code>${esc(r.student.p)}</code></dd><dt>Parent username</dt><dd><code>${esc(r.parent.u)}</code></dd><dt>Temporary password</dt><dd><code>${esc(r.parent.p)}</code></dd></dl>
          <p class="note note--warn" style="margin-top:12px">These passwords are shown only once. Both must be changed at first sign-in.</p>`,
        foot: `<button class="btn btn--primary" data-close>Done</button>`
      });
      after?.();
    }
  });
}

/* ---------------- marks entry, ranking, scripts (shared with admin) ---------------- */
export function marksModal(e, after) {
  const studs = D.db.students.filter(s => s.batchId === e.batchId && s.status === "active" && s.joined <= e.date).sort((a, b) => a.name.localeCompare(b.name));
  modal({
    title: `${e.subject} · ${e.title}`, kicker: `${D.batch(e.batchId).name} · ${fmtDate(e.date)} · out of ${e.max}`, wide: true,
    body: `<form id="mk" class="form">${table([
      { l: "Student", r: s => `<div class="person">${avatarImg({ name: s.name }, 28)}<b>${esc(s.name)}</b></div>` },
      { l: `Marks (/${e.max})`, cls: "r", r: s => `<input type="number" name="${s.id}" min="0" max="${e.max}" step="0.5" value="${e.marks[s.id] ?? ""}" style="width:110px;text-align:right" inputmode="decimal" aria-label="Marks for ${esc(s.name)}">` }
    ], studs, { dense: true })}
    <label class="chk"><input type="checkbox" name="publish" ${e.status === "published" ? "checked disabled" : ""}><span>Publish results to students and parents now</span></label><p class="form__err" hidden></p></form>`,
    foot: `<button class="btn btn--ghost" data-close>Cancel</button><button class="btn btn--primary" id="mkSave">Save marks</button>`,
    onMount(m, close) {
      $("#mkSave", m).onclick = () => {
        const f = $("#mk", m), marks = {};
        studs.forEach(s => { marks[s.id] = f[s.id].value; });
        try { D.saveMarks(e.id, marks, f.publish.checked && !f.publish.disabled); toast(f.publish.checked ? "Marks saved and published." : "Marks saved (not yet published)."); close(); after?.(); }
        catch (ex) { const er = $(".form__err", f); er.textContent = ex.message; er.hidden = false; }
      };
    }
  });
}
export function rankModal(e) {
  const r = D.ranking(e);
  modal({
    title: `Ranking · ${e.subject} · ${e.title}`, kicker: `${D.batch(e.batchId).name} · ${r.length} students`, wide: true,
    body: r.length ? `<div class="stats" style="margin-bottom:14px">${stat("Class average", Math.round(r.reduce((a, x) => a + x.pct, 0) / r.length) + "%", "", "info", "chart")}${stat("Highest", r[0].marks + "/" + e.max, esc(r[0].student.name), "ok", "star")}${stat("Below 40%", r.filter(x => x.pct < 40).length, "students", r.some(x => x.pct < 40) ? "bad" : "", "alert")}</div>` +
      table([{ l: "Rank", r: x => `<span class="rank ${x.rank <= 3 ? "rank--" + x.rank : ""}">${x.rank}</span>` }, { l: "Student", r: x => `<b>${esc(x.student.name)}</b>` }, { l: "Marks", cls: "r", r: x => `${x.marks}/${e.max}` }, { l: "%", cls: "r", r: x => x.pct + "%" }, { l: "Grade", r: x => pill(grade(x.pct), x.pct >= 75 ? "ok" : x.pct < 40 ? "bad" : "") }], r, { dense: true, csv: `ranking-${e.subject}-${e.title}` }) : empty("No marks entered yet."),
    onMount: m => wireTables(m)
  });
}
export function scriptsModal(e, after) {
  const studs = D.db.students.filter(s => s.batchId === e.batchId && s.status === "active" && s.joined <= e.date);
  const reqs = D.db.paperReq.filter(r => r.examId === e.id);
  const m = modal({
    title: `Answer papers & reviews · ${e.subject} · ${e.title}`, kicker: "Upload the answer paper and write a review — the child and parent see it with your suggestions", wide: true,
    body: `${reqs.length ? card("Requests", `<ul class="list">${reqs.map(r => `<li><div class="list__main"><b>${esc(D.student(r.studentId).name)}</b><small>${esc(D.nameOf(r.by))} (${r.by.role}) · ${ago(r.at)}</small></div>${r.status === "pending" ? `<div class="btns"><button class="btn btn--ok btn--sm" data-ok="${r.id}">Share</button><button class="btn btn--ghost btn--sm" data-no="${r.id}">Decline</button></div>` : status(r.status)}</li>`).join("")}</ul>`) + "<div style='height:12px'></div>" : ""}
      ${table([{ l: "Student", r: s => `<b>${esc(s.name)}</b>` }, { l: "Marks", cls: "r", r: s => e.marks[s.id] !== undefined ? `${e.marks[s.id]}/${e.max}` : "—" }, { l: "Script", r: s => D.db.papers[`${e.id}|${s.id}`] ? `${pill("Uploaded", "ok")} <button class="link small" data-view="${s.id}">View</button>` : pill("Not uploaded") }, { l: "Upload scan / photo", r: s => `<label class="btn btn--ghost btn--sm">${icon("upload")} Choose<input type="file" accept="application/pdf,image/*" capture="environment" data-up="${s.id}" hidden></label>` }, { l: "Review for the child", r: s => { const rv = D.reviewOf(e.id, s.id); return `<button class="btn btn--${rv ? "soft" : "primary"} btn--sm" data-rv="${s.id}">${icon(rv ? "check" : "chat")} ${rv ? "Edit review" : "Write review"}</button>`; } }], studs, { dense: true })}`,
    onMount(el, close) {
      $$("[data-up]", el).forEach(i => i.onchange = async () => { try { const f = await pickAndStore(i); D.attachPaper(e.id, i.dataset.up, f.id); toast("Answer script uploaded."); close(); scriptsModal(e, after); } catch (ex) { toast(ex.message, "err"); } });
      $$("[data-view]", el).forEach(b => b.onclick = () => showPaper(e, D.student(b.dataset.view)));
      $$("[data-rv]", el).forEach(b => b.onclick = () => { close(); reviewModal(e, D.student(b.dataset.rv), () => scriptsModal(e, after)); });
      $$("[data-ok]", el).forEach(b => b.onclick = () => { try { D.decidePaper(b.dataset.ok, true); toast("Shared with the family."); close(); scriptsModal(e, after); } catch (ex) { toast(ex.message, "err"); } });
      $$("[data-no]", el).forEach(b => b.onclick = () => { D.decidePaper(b.dataset.no, false); toast("Request declined."); close(); scriptsModal(e, after); });
    }
  });
  return m;
}
/** Teacher writes a review of one child's exam paper: what went well, what to improve, suggestions. */
export function reviewModal(e, s, after) {
  const rv = D.reviewOf(e.id, s.id) || {};
  const m = e.marks[s.id], p = m != null ? Math.round((m / e.max) * 100) : null;
  const hasPaper = !!D.db.papers[`${e.id}|${s.id}`];
  const tip = p == null ? "" : p >= 80 ? "Strong paper — praise the method and suggest stretch questions." : p >= 60 ? "Good effort — point out where marks were lost and one habit to fix." : "Be encouraging — pick the two most important gaps and give a simple plan.";
  formModal({
    title: `Review · ${s.name}`, kicker: `${e.subject} · ${e.title}${p != null ? ` · ${m}/${e.max} (${p}%)` : ""}`, submitLabel: rv.at ? "Update review" : "Send to child & parent", wide: true,
    note: "The student and parent are notified. Keep it kind and specific.",
    fields: `${tip ? `<p class="aisug aisug--academic" style="margin:0 0 12px"><span class="aisug__i">${icon("spark")}</span><span class="aisug__t"><b>Smart Up AI tip</b><small>${esc(tip)}</small></span></p>` : ""}
      ${field("Overall remark", `<input name="remarks" maxlength="200" value="${esc(rv.remarks || "")}" placeholder="e.g. Good improvement since the last test">`)}
      <div class="row">${field("What went well", `<textarea name="strengths" maxlength="800" placeholder="e.g. Clear diagrams, correct method">${esc(rv.strengths || "")}</textarea>`)}${field("To improve", `<textarea name="improve" maxlength="800" placeholder="e.g. Units missing in final answers">${esc(rv.improve || "")}</textarea>`)}</div>
      ${field("Suggestions (what to do next)", `<textarea name="suggestions" maxlength="800" placeholder="e.g. Redo exercise 3.2 and time yourself">${esc(rv.suggestions || "")}</textarea>`)}
      <label class="chk"><input type="checkbox" name="share" ${rv.share !== false ? "checked" : ""} ${hasPaper ? "" : "disabled"}> Share the answer paper with the child and parent${hasPaper ? "" : " (upload the paper first)"}</label>`,
    submit(d) { D.saveReview(e.id, s.id, { ...d, share: !!d.share }); toast(`Review sent to ${s.name.split(" ")[0]} and the parent.`); after?.(); }
  });
}
export function examModal(batchIds, after, subjectsOf = mySubjects) {
  formModal({
    title: "Schedule an exam", submitLabel: "Schedule & notify",
    fields: `<div class="row">${field("Class", sel("batchId", batchIds.map(b => [b, D.batch(b).name])))}${field("Subject", `<select name="subject"></select>`)}</div>
    <div class="row">${field("Title", `<input name="title" required placeholder="e.g. Unit Test 9">`)}${field("Type", sel("type", [["unit", "Unit test"], ["term", "Term exam"], ["weekly", "Weekly test"], ["model", "Model exam"]]))}</div>
    <div class="row">${field("Date", `<input type="date" name="date" value="${addDays(today(), 7)}" required>`)}${field("Start time", `<input type="time" name="start" value="16:00">`)}${field("Maximum marks", `<input type="number" name="max" value="50" min="1" max="200" required>`)}</div>`,
    onMount(m) { const b = $("[name=batchId]", m), s = $("[name=subject]", m); const fill = () => { s.innerHTML = subjectsOf(b.value).map(x => `<option>${esc(x)}</option>`).join(""); }; b.onchange = fill; fill(); },
    submit(d) { if (!d.title.trim()) throw new Error("Add a title."); D.createExam({ ...d, max: +d.max }); toast("Exam scheduled — students and parents notified."); after?.(); }
  });
}

/* ---------------- payment / invoice (staff side) ---------------- */
export function paymentModal(inv, after) {
  const s = D.student(inv.studentId);
  formModal({
    title: "Record a payment", kicker: `${inv.no} · ${s.name}`, submitLabel: "Send to Finance for approval",
    note: `Fees can be updated <b>only against an invoice</b>. This payment is marked <b>Awaiting approval</b> until the administrator verifies it (second confirmation). The receipt is issued after approval.`,
    fields: `<dl class="kv"><dt>Invoice</dt><dd class="mono">${esc(inv.no)}</dd><dt>For</dt><dd>${esc(inv.title)}</dd><dt>Amount</dt><dd>${money(inv.total)}</dd><dt>Due</dt><dd>${fmtDate(inv.due)}</dd></dl>
      <div class="row">${field("Payment mode", sel("mode", ["UPI", "Cash", "Card", "Bank transfer", "Cheque"]))}${field("Date received", `<input type="date" name="date" value="${today()}" max="${today()}" required>`)}</div>
      ${field("Receipt no. / transaction reference", `<input name="ref" required minlength="4" maxlength="40" placeholder="e.g. UPI 412345678901">`)}
      <label class="chk"><input type="checkbox" name="ok" required><span>I have received ${money(inv.total)} and checked the reference.</span></label>`,
    submit(d) { if (!d.ok) throw new Error("Please confirm you received the amount."); D.recordPayment(inv.id, d); toast("Payment recorded — sent to Finance for approval."); after?.(); }
  });
}
export function invoiceModal(studentList, after) {
  formModal({
    title: "Create an invoice", submitLabel: D.me.role === "admin" ? "Issue invoice" : "Send to Finance for approval", wide: true,
    note: D.me.role === "admin" ? "The invoice is issued to the parent immediately." : "Invoices created by staff are issued after the administrator approves them.",
    fields: `<div class="row">${field("Student", sel("studentId", studentList.map(s => [s.id, `${s.name} · ${D.batch(s.batchId).short}`])))}${field("Title", `<input name="title" value="Tuition fee" required>`)}${field("Due date", `<input type="date" name="due" value="${addDays(today(), 14)}" required>`)}</div>
      ${[1, 2, 3].map(i => `<div class="row">${field(`Item ${i}`, `<input name="d${i}" ${i === 1 ? 'required value="Monthly tuition"' : 'placeholder="Optional — e.g. Study material kit"'}>`)}${field("Amount (₹)", `<input type="number" name="a${i}" min="0" step="1" ${i === 1 ? "required" : ""}>`)}</div>`).join("")}`,
    onMount(m) { const st = $("[name=studentId]", m), a1 = $("[name=a1]", m); const f = () => { const b = D.batch(D.student(st.value).batchId); a1.value = Math.round(b.fee / 10); }; st.onchange = f; f(); },
    submit(d) {
      const items = [1, 2, 3].map(i => ({ d: d["d" + i], amt: +d["a" + i] })).filter(x => x.d && x.amt > 0);
      const r = D.createInvoice({ studentId: d.studentId, title: d.title, items, due: d.due });
      toast(D.me.role === "admin" ? `Invoice ${r.no} issued.` : `Invoice ${r.no} sent for approval.`); after?.();
    }
  });
}
const invStatus = i => (i.status === "unpaid" && i.due < today() ? "overdue" : i.status);
export { invStatus };

/* =============================== views =============================== */
export const views = {
  papers(el, params, ctx) { papersView(el, params, ctx); },
  home(el, params, ctx) {
    const t = T();
    const todays = D.sessions({ staffId: t.id }, today(), today());
    const week = D.sessions({ staffId: t.id }, addDays(today(), 1), addDays(today(), 6)).filter(s => !s.cancelled);
    const um = unmarked(), md = marksDue(), pr = pendingReq(), oa = openAssist();
    const log = D.db.staffLog.find(l => l.staffId === t.id && l.date === today());
    const mine = D.db.approvals.filter(a => a.by.role === "staff" && a.by.ref === t.id).slice(-6).reverse();
    const fb = D.db.feedback.filter(f => f.staffId === t.id && f.date >= addDays(today(), -30));
    const avg = fb.length ? fb.reduce((a, f) => a + f.ratings.overall, 0) / fb.length : 0;
    const adminThreads = D.threadsForMe().filter(x => x.kind === "staff-admin" && x.status !== "resolved");
    el.innerHTML = `
    <div class="hero"><div><h2>Welcome, ${esc(t.name.split(" ")[0])}</h2><p>${esc(t.designation)}, ${esc(t.subjects.join(", "))}, ${log ? `checked in at ${fmtTime(log.in)}` : "not checked in"}</p></div>
      <div class="btns"><button class="btn btn--primary" data-go="attendance">${icon("checks")} Mark attendance</button><button class="btn btn--ghost" data-extra>${icon("plus")} Extra class</button><button class="btn btn--ghost" data-admin>${icon("flag")} Contact admin</button></div></div>
    ${dayBoard(boardDay({ staffId: t.id }), { by: "me", who: "batch", marks: true, title: todays.length ? "Your classes today" : "Your next classes", action: `<a class="link small" href="#/schedule">Classes and timing</a>` })}
    <div class="stats">
      ${stat("Classes today", todays.filter(s => !s.cancelled).length, todays[0] ? `First at ${fmtTime(todays[0].start)}` : "Free day", "", "calendar")}
      ${stat("Attendance to mark", um.length, um.length ? um.map(u => D.batch(u.batchId).short).slice(0, 2).join(", ") : "All done", um.some(u => u.date < today()) ? "bad" : um.length ? "warn" : "ok", "checks", "attendance")}
      ${stat("Marks to enter", md.length, md[0] ? `${esc(md[0].subject)} · ${esc(md[0].title)}` : "Up to date", md.length ? "warn" : "ok", "clipboard", "exams")}
      ${stat("Requests", pr.length + oa.length, `${pr.length} script · ${oa.length} questions`, pr.length + oa.length ? "info" : "", "inbox")}
      ${stat("Class rating (30 days)", avg ? avg.toFixed(1) + " / 5" : "—", `${fb.length} anonymous ratings`, avg >= 4 ? "ok" : avg ? "warn" : "", "star", "feedback")}
    </div>
    <div class="grid g-main">
      <div class="grid" style="align-content:start">
        ${card("Next classes this week", week.length ? daysList(week, { showBatch: true, showTeacher: false, edit: true }) : empty("No more classes this week."))}
      </div>
      <div class="grid" style="align-content:start">
        ${um.length ? card(`${icon("alert")} Attendance pending`, `<ul class="list">${um.map(u => `<li><div class="list__main"><b>${esc(D.batch(u.batchId).name)}</b><small>${fmtDate(u.date, { day: true, long: true })}</small></div><a class="btn btn--soft btn--sm" href="#/attendance?b=${u.batchId}&d=${u.date}">Mark</a></li>`).join("")}</ul>`, { cls: um.some(u => u.date < today()) ? "card--urgent" : "" }) : ""}
        ${pr.length || oa.length ? card("Requests from students & parents", `<ul class="list">${pr.map(r => { const e = D.db.exams.find(x => x.id === r.examId); return `<li><span class="stat__i">${icon("file")}</span><div class="list__main"><b>Answer script · ${esc(D.student(r.studentId).name)}</b><small>${esc(e.subject)} ${esc(e.title)} · ${ago(r.at)}</small></div><button class="btn btn--soft btn--sm" data-scripts="${e.id}">Review</button></li>`; }).join("")}${oa.map(a => `<li><span class="stat__i">${icon("help")}</span><div class="list__main"><b>${esc(D.student(a.studentId).name)} · ${esc(a.subject)}</b><small>${esc(a.text.slice(0, 80))}</small></div><a class="btn btn--soft btn--sm" href="#/help">Reply</a></li>`).join("")}</ul>`) : ""}
        ${card("My requests to admin", adminThreads.length || mine.length ? `<ul class="list">${adminThreads.map(x => `<li><div class="list__main"><b>${esc(x.subject)}</b><small>${ago(x.msgs.at(-1).at)} · ${x.msgs.length} message${x.msgs.length > 1 ? "s" : ""}</small></div>${x.priority === "urgent" ? pill("Urgent", "urgent") : pill("Normal")}</li>`).join("")}${mine.map(a => `<li><div class="list__main"><b>${{ payment: "Payment approval", invoice: "Invoice approval", account: "New admission" }[a.type]}</b><small>${esc(apLabel(a))} · ${ago(a.at)}</small></div>${status(a.status)}</li>`).join("")}</ul>` : empty("Nothing pending."))}
        ${card(`${icon("bell")} Notices`, noticeList(D.noticesForMe().slice(0, 3)))}
      </div>
    </div>`;
    $$("[data-edit]", el).forEach(b => b.onclick = () => editSession(D.sessions({ staffId: t.id }, b.dataset.edit.split("|")[1], b.dataset.edit.split("|")[1]).find(s => s.key === b.dataset.edit), ctx.refresh));
    $$("[data-go]", el).forEach(b => b.onclick = () => ctx.go(b.dataset.go));
    wireBoard(el, ctx, { staffId: t.id });
    $("[data-extra]", el).onclick = () => extraClass(myB(), ctx.refresh);
    $("[data-admin]", el).onclick = () => contactAdmin(ctx);
    $$("[data-scripts]", el).forEach(b => b.onclick = () => scriptsModal(D.db.exams.find(e => e.id === b.dataset.scripts), ctx.refresh));
  },

  calendar(el, params, ctx) { calendarView(el, params, ctx); },
  send(el, params, ctx) { return broadcastView(el, params, ctx); },
  student(el, params, ctx) { student360(el, D.myStudents().find(s => s.id === params.id), ctx); },

  attendance(el, params, ctx) {
    const batches = myB();
    let batchId = batches.includes(params.b) ? params.b : batches[0];
    let date = params.d && params.d <= today() ? params.d : today();
    let tab = params.tab || "mark";
    const render = () => {
      const b = D.batch(batchId);
      const studs = D.db.students.filter(s => s.batchId === batchId && s.status === "active").sort((a, c) => a.name.localeCompare(c.name));
      const cur = D.db.attendance[batchId]?.[date] || {};
      const meta = D.db.attMeta[`${batchId}|${date}`];
      const ses = D.sessions({ batchIds: [batchId] }, date, date);
      const isClassDay = D.classDays(batchId, date, date).length > 0;
      let body;
      if (tab === "mark") {
        body = `<div class="card"><div class="card__h"><div><h3>${esc(b.name)} · ${fmtDate(date, { day: true, long: true })}</h3><p class="card__sub">${ses.length ? ses.map(s => `${esc(s.subject)} ${fmtTime(s.start)}–${fmtTime(s.end)}${s.cancelled ? " (cancelled)" : ""}`).join(" · ") : D.db.settings.holidays[date] ? "Holiday — " + esc(D.db.settings.holidays[date]) : "No class scheduled this day"}${meta ? ` · last saved by ${esc(D.staff(meta.by)?.name || "Admin")} ${ago(meta.at)}` : ""}</p></div>
          <div class="btns"><button class="btn btn--ghost btn--sm" data-all="P">${icon("check")} Everyone present</button><button class="btn btn--ghost btn--sm" data-nj>${icon("user")} Late joiner…</button></div></div>
          <div class="card__b">${!isClassDay ? `<p class="note note--warn" style="margin-bottom:12px">This isn't a regular class day for ${esc(b.short)}. Save only if a class actually took place.</p>` : ""}
          <form id="attF" data-keep>${table([
            { l: "Student", r: s => `<div class="person">${avatarImg({ name: s.name }, 30)}<div><b>${esc(s.name)}</b><small>Joined ${fmtDate(s.joined, { noYear: true })}</small></div></div>` },
            { l: "Status", r: s => { const v = s.joined > date ? "NJ" : cur[s.id] || ""; return `<div class="mark" role="radiogroup" aria-label="${esc(s.name)}" data-sid="${s.id}">${["P", "L", "A", "NJ"].map(k => `<button type="button" data-v="${k}" class="${v === k ? "on" : ""}" title="${ATT_LABEL[k]}" ${s.joined > date && k !== "NJ" ? "disabled" : ""}>${k}</button>`).join("")}</div>`; } },
            { l: "This year", r: s => { const st = D.attStats(D.attendanceOf(s.id, D.db.settings.year.start, today())); return `<div style="display:flex;gap:8px;align-items:center">${attBar(st)}<small class="muted">${st.rate}%</small></div>`; } }
          ], studs, { dense: true })}
          <div class="btns" style="margin-top:14px;justify-content:space-between">${attLegend()}<span class="btns"><span class="muted small" id="attCount"></span><button class="btn btn--primary" id="attSave">${icon("check")} Save attendance</button></span></div></form></div></div>`;
      } else {
        const month = params.m || monthStart(date);
        const days = D.classDays(batchId, month, addDays(addMonths(month, 1), -1)).filter(d => d <= today());
        body = card(`${esc(b.name)} · ${fmtMonth(month)}`, days.length ? `<div class="tbl-wrap"><table class="tbl tbl--dense"><thead><tr><th>Student</th>${days.map(d => `<th style="text-align:center">${+d.slice(8)}<br><small>${["S", "M", "T", "W", "T", "F", "S"][dow(d)]}</small></th>`).join("")}<th class="r">%</th></tr></thead><tbody>${studs.map(s => { const r = D.attendanceOf(s.id, month, addDays(addMonths(month, 1), -1)).filter(x => x.date <= today()); const st = D.attStats(r); return `<tr><td class="nowrap"><b>${esc(s.name)}</b></td>${days.map(d => `<td style="text-align:center">${attDot(r.find(x => x.date === d)?.status ?? "")}</td>`).join("")}<td class="r"><b>${st.counted ? st.rate + "%" : "—"}</b></td></tr>`; }).join("")}</tbody></table></div>${attLegend()}` : empty("No class days yet this month."), { action: `<div class="btns"><input type="month" value="${month.slice(0, 7)}" max="${today().slice(0, 7)}" id="repM" style="min-height:34px"></div>` });
      }
      el.innerHTML = `${head("Attendance", "Mark daily attendance: P present (green) · L late (yellow) · A absent (red) · NJ not joined yet (grey). Parents are notified of absences.")}
        <div class="filters"><label class="fld"><span class="fld__l">Class</span>${sel("b", batches.map(x => [x, D.batch(x).name]), batchId, 'id="fB"')}</label>${tab === "mark" ? `<label class="fld"><span class="fld__l">Date</span><input type="date" id="fD" value="${date}" max="${today()}" min="${D.db.settings.year.start}"></label>` : ""}</div>
        ${tabs([["mark", "Mark attendance"], ["report", "Daily report"]], tab)}${body}`;
      $("#fB", el).onchange = e => { batchId = e.target.value; render(); };
      $("#fD", el) && ($("#fD", el).onchange = e => { date = e.target.value; render(); });
      $$("[data-tab]", el).forEach(x => x.onclick = () => { tab = x.dataset.tab; render(); });
      $("#repM", el) && ($("#repM", el).onchange = e => { params.m = e.target.value + "-01"; render(); });
      const count = () => { const c = { P: 0, L: 0, A: 0, NJ: 0 }; let un = 0; $$(".mark", el).forEach(g => { const on = $("button.on", g); on ? c[on.dataset.v]++ : un++; }); const ac = $("#attCount", el); if (ac) ac.textContent = `${c.P} P · ${c.L} L · ${c.A} A · ${c.NJ} NJ${un ? ` · ${un} not marked` : ""}`; };
      $$(".mark button", el).forEach(x => x.onclick = () => { $$("button", x.parentElement).forEach(y => y.classList.remove("on")); x.classList.add("on"); ctx.setDirty(true); count(); });
      $("[data-all]", el) && ($("[data-all]", el).onclick = () => { $$(".mark", el).forEach(g => { if ($("button[data-v=NJ]", g).classList.contains("on") && D.student(g.dataset.sid).joined > date) return; if ($("button.on", g)) return; $$("button", g).forEach(y => y.classList.toggle("on", y.dataset.v === "P")); }); ctx.setDirty(true); count(); });
      count();
      $("#attSave", el) && ($("#attSave", el).onclick = e => {
        e.preventDefault();
        const row = {}; let missing = 0;
        $$(".mark", el).forEach(g => { const on = $("button.on", g); if (on) row[g.dataset.sid] = on.dataset.v; else missing++; });
        if (missing) { toast(`${missing} student${missing > 1 ? "s are" : " is"} not marked yet.`, "err"); return; }
        try { D.saveAttendance(batchId, date, row); ctx.setDirty(false); toast(`Attendance saved for ${D.batch(batchId).short} · ${fmtDate(date, { noYear: true })}. Parents notified of absences.`); render(); } catch (ex) { toast(ex.message, "err"); }
      });
      $("[data-nj]", el) && ($("[data-nj]", el).onclick = () => formModal({
        title: "Mark a late joiner", kicker: "Not joined → grey", submitLabel: "Mark as not joined",
        note: "Use this for students who joined after classes started. The class days before they joined are shown in grey and don't count against their attendance.",
        fields: `${field("Student", sel("sid", studs.map(s => [s.id, s.name])))}<div class="row">${field("From", `<input type="date" name="from" value="${D.db.settings.year.start}" required>`)}${field("To (day before joining)", `<input type="date" name="to" value="${addDays(today(), -1)}" max="${today()}" required>`)}</div>`,
        submit(d) { if (d.to < d.from) throw new Error("'To' must be after 'From'."); D.markNotJoined(d.sid, d.from, d.to); toast("Marked as not joined."); render(); }
      }));
    };
    render();
  },

  schedule(el, params, ctx) {
    let tab = params.tab || "list";
    const render = () => {
      const list = D.sessions({ staffId: D.me.ref }, today(), addDays(today(), 30));
      const tt = D.db.timetable.filter(t => t.staffId === D.me.ref);
      el.innerHTML = `${head("Classes & timing", "Change a class's time, end time, room or online link. Online classes must have a meeting link.", `<button class="btn btn--primary" data-extra>${icon("plus")} Add extra class</button>`)}
      ${tabs([["list", "Next 30 days"], ["week", "Weekly timetable"]], tab)}
      ${tab === "list" ? card("", daysList(list, { showBatch: true, showTeacher: false, edit: true })) : `<div class="card"><div class="card__b" style="overflow-x:auto"><div class="tt"><div></div>${[1, 2, 3, 4, 5, 6].map(d => `<div class="tt__h">${["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d]}</div>`).join("")}<div class="tt__h">Classes</div>${[1, 2, 3, 4, 5, 6].map(d => `<div class="tt__c">${tt.filter(t => t.dow === d).sort((a, b) => a.start.localeCompare(b.start)).map(t => `<div class="tt__s ${t.mode === "online" ? "on" : ""}" data-tt="${t.id}" tabindex="0"><b>${esc(t.subject)}</b>${esc(D.batch(t.batchId).short)}<br>${fmtTime(t.start)}–${fmtTime(t.end)}<br><small>${t.mode === "online" ? "Online" : esc(t.room)}</small></div>`).join("") || `<span class="muted small">—</span>`}</div>`).join("")}</div><p class="muted small" style="margin-top:12px">Click a class to change it for every week. Blue = online.</p></div></div>`}`;
      $$("[data-tab]", el).forEach(x => x.onclick = () => { tab = x.dataset.tab; render(); });
      $$("[data-edit]", el).forEach(b => b.onclick = () => { const [, d] = b.dataset.edit.split("|"); editSession(D.sessions({ staffId: D.me.ref }, d, d).find(s => s.key === b.dataset.edit), render); });
      $$("[data-tt]", el).forEach(b => b.onclick = () => { const t = tt.find(x => x.id === b.dataset.tt); let d = today(); while (dow(d) !== t.dow) d = addDays(d, 1); const s = D.sessions({ staffId: D.me.ref }, d, d).find(x => x.ttId === t.id); s && editSession(s, render); });
      $("[data-extra]", el).onclick = () => extraClass(myB(), render);
    };
    render();
  },

  students(el, params, ctx) {
    const render = () => {
      const list = D.db.students.filter(s => myB().includes(s.batchId) && s.status === "active");
      const pending = D.db.students.filter(s => s.status === "pending" && s.createdBy === D.me.ref);
      el.innerHTML = `${head("My students", `${list.length} students across ${myB().length} classes`, `<button class="btn btn--primary" data-adm>${icon("plus")} New admission</button>`)}
      ${pending.length ? card(`${icon("clock")} Waiting for admin approval`, `<ul class="list">${pending.map(s => `<li><div class="list__main"><b>${esc(s.name)}</b><small>${esc(D.batch(s.batchId).name)} · created ${ago(s.createdAt)}</small></div>${status("pending")}</li>`).join("")}</ul>`, { cls: "card--hl" }) : ""}
      ${card("", table([
        { l: "Student", r: s => `<div class="person">${avatarImg({ name: s.name }, 32)}<div><b>${esc(s.name)}</b><small>${esc(s.admNo)}</small></div></div>` },
        { l: "Class", r: s => esc(D.batch(s.batchId).short) },
        { l: "Attendance", r: s => { const st = D.attStats(D.attendanceOf(s.id, D.db.settings.year.start, today())); return `<div style="display:flex;gap:8px;align-items:center">${attBar(st)}<b>${st.rate}%</b></div>`; } },
        { l: "Avg. marks", cls: "r", r: s => { const ex = D.db.exams.filter(e => e.batchId === s.batchId && e.status === "published" && e.marks[s.id] !== undefined); return ex.length ? Math.round(ex.reduce((a, e) => a + (e.marks[s.id] / e.max) * 100, 0) / ex.length) + "%" : "—"; } },
        { l: "Joined", r: s => fmtDate(s.joined) },
        { l: "Parent", r: s => esc(D.parent(s.parentId)?.name) }
      ], list, { searchable: true, csv: "my-students", onRow: true }))}`;
      $("[data-adm]", el).onclick = () => admissionModal(myB(), render);
      $$("tr[data-row]", el).forEach(tr => tr.onclick = () => ctx.go("student", { id: list[+tr.dataset.row].id }));
      wireTables(el);
    };
    render();
  },

  exams(el, params, ctx) {
    let bf = params.b || "all", tab = params.tab || "open";
    const render = () => {
      const all = myExams().filter(e => bf === "all" || e.batchId === bf);
      const open = all.filter(e => e.status !== "published").sort((a, b) => a.date.localeCompare(b.date));
      const pub = all.filter(e => e.status === "published").sort((a, b) => b.date.localeCompare(a.date));
      const reqs = pendingReq();
      const list = tab === "open" ? open : pub;
      el.innerHTML = `${head("Exams & marks", "Schedule exams, enter marks, publish results, see the ranking and share answer scripts on request.", `<button class="btn btn--primary" data-new>${icon("plus")} Schedule exam</button>`)}
      ${reqs.length ? card(`${icon("file")} Answer script requests`, `<ul class="list">${reqs.map(r => { const e = D.db.exams.find(x => x.id === r.examId); return `<li><div class="list__main"><b>${esc(D.student(r.studentId).name)} · ${esc(e.subject)} ${esc(e.title)}</b><small>Requested by ${esc(D.nameOf(r.by))} ${ago(r.at)}</small></div><button class="btn btn--soft btn--sm" data-scripts="${e.id}">Review</button></li>`; }).join("")}</ul>`, { cls: "card--hl" }) : ""}
      <div class="filters"><label class="fld"><span class="fld__l">Class</span>${sel("b", [["all", "All my classes"], ...myB().map(b => [b, D.batch(b).name])], bf, 'id="fb"')}</label></div>
      ${tabs([["open", "Upcoming & marks pending", open.length], ["pub", "Published", pub.length]], tab)}
      ${card("", table([
        { l: "Exam", r: e => `<b>${esc(e.subject)} · ${esc(e.title)}</b><br><small class="muted">${esc(D.batch(e.batchId).short)} · ${e.max} marks</small>` },
        { l: "Date", r: e => `${fmtDate(e.date, { day: true, noYear: true })}<br><small class="muted">${fmtTime(e.start)}</small>` },
        { l: "Status", r: e => status(e.status === "upcoming" && e.date < today() ? "completed" : e.status) },
        { l: "Entered", cls: "r", r: e => `${Object.keys(e.marks).length}/${D.db.students.filter(s => s.batchId === e.batchId && s.status === "active" && s.joined <= e.date).length}` },
        { l: "", r: e => `<div class="btns" style="justify-content:flex-end">${e.date <= today() ? `<button class="btn btn--soft btn--sm" data-marks="${e.id}">${icon("edit")} Marks</button>` : `<button class="btn btn--ghost btn--sm" data-resched="${e.id}">${icon("calendar")} Reschedule</button>`}${Object.keys(e.marks).length ? `<button class="btn btn--ghost btn--sm" data-rank="${e.id}">${icon("trend")} Ranking</button><button class="btn btn--ghost btn--sm" data-scripts="${e.id}">${icon("chat")} Papers &amp; reviews</button>` : ""}</div>` }
      ], list, { searchable: true, empty: tab === "open" ? "No pending exams." : "Nothing published yet." }))}`;
      $("#fb", el).onchange = e => { bf = e.target.value; render(); };
      $$("[data-tab]", el).forEach(x => x.onclick = () => { tab = x.dataset.tab; render(); });
      $("[data-new]", el).onclick = () => examModal(myB(), render);
      const ex = id => D.db.exams.find(e => e.id === id);
      $$("[data-marks]", el).forEach(b => b.onclick = () => marksModal(ex(b.dataset.marks), render));
      $$("[data-rank]", el).forEach(b => b.onclick = () => rankModal(ex(b.dataset.rank)));
      $$("[data-scripts]", el).forEach(b => b.onclick = () => scriptsModal(ex(b.dataset.scripts), render));
      $$("[data-resched]", el).forEach(b => b.onclick = () => { const e = ex(b.dataset.resched); formModal({ title: `Reschedule ${e.subject} ${e.title}`, submitLabel: "Save & notify", fields: `<div class="row">${field("Date", `<input type="date" name="date" value="${e.date}" required>`)}${field("Start", `<input type="time" name="start" value="${e.start}">`)}</div>`, submit(d) { D.updateExam(e.id, d); toast("Exam updated — class notified."); render(); } }); });
      wireTables(el);
    };
    render();
  },

  materials(el, params, ctx) {
    let b = myB().includes(params.b) ? params.b : myB()[0];
    const render = () => {
      materialsView(el, D.batch(b), {
        title: "Upload materials", canUpload: true,
        switcher: `<label class="fld" style="min-width:200px">${sel("b", myB().map(x => [x, D.batch(x).name]), b, 'id="mb" aria-label="Class"')}</label>`,
        onUpload: (batch, sub) => uploadModal(batch, sub, render)
      });
      $("#mb", el).onchange = e => { b = e.target.value; render(); };
    };
    render();
  },

  notices(el, params, ctx) {
    const render = () => {
      const list = D.noticesForMe();
      el.innerHTML = `${head("Notices", "Post updates to your classes. Urgent notices are highlighted in red at the top of every student's and parent's screen.", `<button class="btn btn--primary" data-new>${icon("plus")} New notice</button>`)}${card("", noticeList(list, { canDelete: true }))}`;
      $("[data-new]", el).onclick = () => noticeModal(myB(), render);
      $$("[data-dn]", el).forEach(b => b.onclick = async () => { if (await confirm1("Remove notice?", "It will disappear for everyone.", "Remove", true)) { try { D.deleteNotice(b.dataset.dn); render(); } catch (e) { toast(e.message, "err"); } } });
    };
    render();
  },

  feedback(el) {
    const fb = D.db.feedback.filter(f => f.staffId === D.me.ref);
    feedbackReport(el, fb, "Class feedback", "Anonymous ratings students give after each of your classes.");
  },

  help(el) {
    const render = () => {
      const list = D.db.assist.filter(a => a.staffId === D.me.ref);
      el.innerHTML = `${head("Student questions", "Questions students asked you. Replies appear on the student's portal immediately.")}
      ${list.length ? list.map(a => `<div class="card ${a.status === "open" ? "card--hl" : ""}"><div class="card__h"><div><h3>${esc(D.student(a.studentId).name)} · ${esc(a.subject)} ${status(a.status)}</h3><p class="card__sub">${esc(D.batch(D.student(a.studentId).batchId).short)} · ${fmtStamp(a.at)}</p></div></div><div class="card__b"><div class="msgs" style="max-height:none;background:none;padding:0"><div class="msg">${esc(a.text)}<small>${esc(D.student(a.studentId).name)} · ${ago(a.at)}</small></div>${a.replies.map(r => `<div class="msg ${r.from === "staff" ? "mine" : ""}">${esc(r.text)}<small>${r.from === "staff" ? "You" : esc(D.student(a.studentId).name)} · ${ago(r.at)}</small></div>`).join("")}</div>
        ${a.status !== "closed" ? `<form class="compose" style="padding:12px 0 0;border:0" data-rep="${a.id}"><textarea name="t" placeholder="Write your answer…" data-keep></textarea><button class="btn btn--primary" aria-label="Send">${icon("send")}</button></form>` : ""}</div></div>`).join("") : card("", empty("No questions yet.", "help"))}`;
      $$("form[data-rep]", el).forEach(f => f.onsubmit = e => { e.preventDefault(); if (!f.t.value.trim()) return; D.replyAssist(f.dataset.rep, f.t.value.trim()); toast("Reply sent."); render(); });
    };
    render();
  },

  plans(el, params) {
    let tab = params.tab || "plans";
    const render = () => {
      const plans = D.db.plans.filter(p => p.staffId === D.me.ref).sort((a, b) => b.week.localeCompare(a.week));
      el.innerHTML = `${head("Plans & resources", "Your weekly lesson plans and the staff resource library", tab === "plans" ? `<button class="btn btn--primary" data-new>${icon("plus")} Add plan</button>` : "")}
      ${tabs([["plans", "Lesson plans", plans.length], ["res", "Staff resources", D.db.resources.length]], tab)}
      ${tab === "plans" ? card("", table([
        { l: "Week of", r: p => fmtDate(p.week, { day: true }) },
        { l: "Class", r: p => esc(D.batch(p.batchId)?.short) },
        { l: "Subject / chapter", r: p => `<b>${esc(p.subject)}</b><br><small class="muted">${esc(p.chapter || "—")}</small>` },
        { l: "Objectives", r: p => esc(p.objectives) },
        { l: "Status", r: p => status(p.status) },
        { l: "", r: p => `<button class="btn btn--ghost btn--sm" data-ed="${p.id}">${icon("edit")}</button>` }
      ], plans, { empty: "No plans yet." })) : `<div class="grid g3">${D.db.resources.map(r => `<div class="card"><div class="card__b"><span class="stat__i">${icon(r.kind === "link" ? "link" : "file")}</span><h3 style="margin:12px 0 6px;font-size:1rem">${esc(r.title)}</h3>${r.kind === "link" ? `<a class="link small" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Open official site</a>` : `<p class="muted small">${esc(r.body)}</p>`}</div></div>`).join("")}</div>`}`;
      $$("[data-tab]", el).forEach(x => x.onclick = () => { tab = x.dataset.tab; render(); });
      const edit = p => formModal({
        title: p ? "Edit lesson plan" : "New lesson plan", submitLabel: "Save",
        fields: `<div class="row">${field("Class", sel("batchId", myB().map(b => [b, D.batch(b).short]), p?.batchId))}${field("Subject", `<select name="subject"></select>`)}${field("Week starting", `<input type="date" name="week" value="${p?.week || addDays(today(), (8 - dow(today())) % 7 || 7)}" required>`)}</div>
          ${field("Chapter", `<select name="chapter"></select>`)}${field("Objectives & activities", `<textarea name="objectives" required>${esc(p?.objectives || "")}</textarea>`)}${field("Status", sel("status", [["planned", "Planned"], ["in-progress", "In progress"], ["done", "Done"]], p?.status || "planned"))}`,
        onMount(m) {
          const b = $("[name=batchId]", m), s = $("[name=subject]", m), c = $("[name=chapter]", m);
          const fc = () => { const ch = chaptersOf(D.batch(b.value), s.value); c.innerHTML = `<option value="">— General / revision —</option>` + ch.map(x => `<option ${x.name === p?.chapter ? "selected" : ""}>${esc(x.name)}</option>`).join(""); };
          const fs = () => { s.innerHTML = mySubjects(b.value).map(x => `<option ${x === p?.subject ? "selected" : ""}>${esc(x)}</option>`).join(""); fc(); };
          b.onchange = fs; s.onchange = fc; fs();
        },
        submit(d) { D.savePlan({ ...(p ? { id: p.id } : {}), ...d }); toast("Plan saved."); render(); }
      });
      $("[data-new]", el) && ($("[data-new]", el).onclick = () => edit());
      $$("[data-ed]", el).forEach(b => b.onclick = () => edit(plans.find(p => p.id === b.dataset.ed)));
    };
    render();
  },

  fees(el, params, ctx) {
    let f = params.f || "unpaid";
    const render = () => {
      const studs = D.db.students.filter(s => myB().includes(s.batchId) && s.status === "active");
      const inv = D.invoicesFor(studs.map(s => s.id));
      const groups = { unpaid: inv.filter(i => i.status === "unpaid"), pending: inv.filter(i => i.status === "pending" || i.status === "draft"), paid: inv.filter(i => i.status === "paid") };
      el.innerHTML = `${head("Fees (invoices)", "Fees are updated only through invoices. Every payment you record needs the administrator's approval before it counts as paid.", `<button class="btn btn--primary" data-newinv>${icon("plus")} Create invoice</button>`)}
      <div class="stats">${stat("Unpaid", groups.unpaid.length, money(groups.unpaid.reduce((a, i) => a + i.total, 0)), groups.unpaid.some(i => i.due < today()) ? "bad" : "warn", "wallet")}${stat("Awaiting Finance approval", groups.pending.length, money(groups.pending.reduce((a, i) => a + i.total, 0)), "info", "clock")}${stat("Paid (verified)", groups.paid.length, money(groups.paid.reduce((a, i) => a + i.total, 0)), "ok", "check")}</div>
      ${tabs([["unpaid", "Unpaid", groups.unpaid.length], ["pending", "Awaiting approval", groups.pending.length], ["paid", "Paid", groups.paid.length]], f)}
      ${card("", table([
        { l: "Invoice", r: i => `<b class="mono">${esc(i.no)}</b><br><small class="muted">${esc(i.title)}</small>` },
        { l: "Student", r: i => `${esc(D.student(i.studentId).name)}<br><small class="muted">${esc(D.batch(D.student(i.studentId).batchId).short)}</small>` },
        { l: "Due", r: i => fmtDate(i.due, { noYear: true }) },
        { l: "Amount", cls: "r", r: i => money(i.total) },
        { l: "Status", r: i => status(invStatus(i)) + (i.rejected ? `<br><small style="color:var(--bad)">Rejected: ${esc(i.rejected.note || "see admin")}</small>` : "") },
        { l: "", r: i => i.status === "unpaid" ? `<button class="btn btn--soft btn--sm" data-pay="${i.id}">${icon("receipt")} Record payment</button>` : i.payment ? `<small class="muted">${esc(i.payment.mode)} · ${esc(i.payment.ref)}</small>` : "" }
      ], groups[f], { searchable: true, csv: "invoices-" + f }))}`;
      $$("[data-tab]", el).forEach(x => x.onclick = () => { f = x.dataset.tab; render(); });
      $$("[data-pay]", el).forEach(b => b.onclick = () => paymentModal(D.db.invoices.find(i => i.id === b.dataset.pay), render));
      $("[data-newinv]", el).onclick = () => invoiceModal(studs, render);
      wireTables(el);
    };
    render();
  },

  messages(el, params) {
    messagesView(el, {
      contacts: [{ role: "admin", ref: "a1", label: "Admin — Thomas Kurian" }, ...D.db.students.filter(s => myB().includes(s.batchId) && s.status === "active").map(s => ({ role: "parent", ref: s.parentId, label: `Parent of ${s.name} (${D.batch(s.batchId).short})` }))],
      title: "Messages", sub: D.deptOf() === "teaching" ? "Talk to the admin (normal or urgent) and to parents of your students. Report a technical problem as urgent — the admin sends it to IT support." : "Talk to the admin team (normal or urgent). Report a technical problem as urgent — the admin sends it to IT support.", allowPriority: true, params
    });
  },

  salary(el) {
    const t = T();
    const slips = D.db.payslips.filter(p => p.staffId === t.id && p.status === "paid").sort((a, b) => b.month.localeCompare(a.month));
    const ytd = slips.reduce((a, p) => a + p.net, 0);
    const cur = D.db.payslips.find(p => p.staffId === t.id && p.month === monthKey(today()));
    const curText = !cur ? "Finance prepares it at month end" : cur.status === "paid" ? `Paid ${fmtDate(cur.paidOn, { noYear: true })}` : cur.status === "submitted" ? "Prepared — waiting for admin approval" : "Being prepared by finance";
    el.innerHTML = `${head("My salary", `Academic year ${esc(D.db.settings.year.label)} · paid on the 1st of the following month`)}
    <div class="stats">${stat("Monthly gross", money(t.base + t.allowance), `Basic ${money(t.base)} + allowance ${money(t.allowance)}`, "", "briefcase")}${stat("Paid this year", money(ytd), `${slips.length} months`, "ok", "check")}${stat("Current month", fmtMonth(today()), curText, cur?.status === "paid" ? "ok" : "info", "clock")}</div>
    <div class="grid g-main">${card("Payslips", table([
      { l: "Month", r: p => `<b>${fmtMonth(p.month + "-01")}</b>` },
      { l: "Gross", cls: "r", r: p => money(p.basic + p.allowance + p.bonus) },
      { l: "Deductions", cls: "r", r: p => money(p.pf + p.pt + p.lop) },
      { l: "Net pay", cls: "r", r: p => `<b>${money(p.net)}</b>` },
      { l: "Paid on", r: p => fmtDate(p.paidOn, { noYear: true }) },
      { l: "", r: p => `<button class="btn btn--ghost btn--sm" data-slip="${p.id}">${icon("download")} Payslip</button>` }
    ], slips, { csv: "salary" }))}
    ${card("Net pay by month", columns(slips.slice().reverse().map(p => ({ label: fmtMonth(p.month + "-01").slice(0, 3), value: p.net })), { fmt: v => "₹" + Math.round(v / 1000) + "k" }))}</div>`;
    $$("[data-slip]", el).forEach(b => b.onclick = () => payslipDoc(slips.find(p => p.id === b.dataset.slip)));
    wireTables(el);
  },

  profile(el) {
    const t = T();
    const log = D.db.staffLog.filter(l => l.staffId === t.id).slice(-10).reverse();
    profileView(el, `<h4 style="margin-top:16px">My check-ins</h4>${table([{ l: "Date", r: l => fmtDate(l.date, { day: true, noYear: true }) }, { l: "In", r: l => fmtTime(l.in) }, { l: "Out", r: l => l.out ? fmtTime(l.out) : "—" }], log, { dense: true })}`);
  }
};

/* ---------------- helpers ---------------- */
function apLabel(a) {
  if (a.type === "account") return D.student(a.ref)?.name || "";
  const i = D.db.invoices.find(x => x.id === a.ref); return i ? `${i.no} · ${D.student(i.studentId).name}` : "";
}
export function contactAdmin(ctx) {
  formModal({
    title: "Contact admin", submitLabel: "Send",
    fields: `${field("Priority", `<div class="seg"><label class="chk" style="padding:5px 10px"><input type="radio" name="priority" value="normal" checked> Normal</label><label class="chk" style="padding:5px 10px;color:var(--bad)"><input type="radio" name="priority" value="urgent"> Urgent</label></div>`, "Urgent requests are highlighted in red on the admin's home screen.")}${field("Subject", `<input name="subject" required maxlength="120">`)}${field("Message", `<textarea name="text" required></textarea>`)}`,
    submit(d) { if (!d.subject.trim()) throw new Error("Add a subject."); D.newThread({ role: "admin", ref: "a1" }, d.subject, d.text, d.priority); toast(d.priority === "urgent" ? "Urgent request sent to admin." : "Message sent to admin."); ctx?.refresh?.(); }
  });
}
export function noticeModal(batchIds, after, all = false, n = null) {
  const on = (list, x, d) => (n ? list.includes(x) : d) ? "checked" : "", every = n?.batchIds.includes("all");
  formModal({
    title: n ? "Edit notice" : "New notice", submitLabel: n ? "Save changes" : "Publish",
    fields: `${field("Title", `<input name="title" required maxlength="120" value="${esc(n?.title || "")}">`)}${field("Details", `<textarea name="body" maxlength="1500" rows="5">${esc(n?.body || "")}</textarea>`)}
      <div class="row">${field("Importance", sel("level", [["info", "Normal"], ["urgent", all ? "Urgent, opens full screen" : "Urgent, highlighted in red"]], n?.level || "info"))}${field("Show until", `<input type="date" name="until" value="${n ? n.until || "" : addDays(today(), 7)}" ${n ? "" : `min="${today()}"`}>`)}</div>
      ${all ? `<div class="uhint" data-uh hidden>${icon("flag")}<p>Opens over everything for ${D.urgentSecs()} seconds. Then it stays in red on their home page until they confirm they have read it.</p><button type="button" class="btn btn--ghost btn--sm" data-pv>Preview</button></div>` : ""}
      ${field("Classes", `<div class="btns">${all ? `<label class="chk"><input type="checkbox" name="b_all" ${every || !n ? "checked" : ""}> All classes</label>` : ""}${batchIds.map(b => `<label class="chk"><input type="checkbox" name="b_${b}" ${on(n?.batchIds || [], b, !all)}> ${esc(D.batch(b).short)}</label>`).join("")}</div>`)}
      ${field("Who should see it", `<div class="btns"><label class="chk"><input type="checkbox" name="r_student" ${on(n?.roles || [], "student", true)}> Students</label><label class="chk"><input type="checkbox" name="r_parent" ${on(n?.roles || [], "parent", true)}> Parents</label>${all ? `<label class="chk"><input type="checkbox" name="r_staff" ${on(n?.roles || [], "staff", false)}> Staff</label>` : ""}</div>`)}
      ${n ? `<label class="chk"><input type="checkbox" name="again"><span>Send it again to everyone as new</span></label>` : ""}`,
    onMount(m) {
      const f = $("#mf", m), box = $("[data-uh]", m); if (!all) return;
      const sync = () => { box.hidden = f.level.value !== "urgent"; }; f.level.onchange = sync; sync();
      const each = $$("[name^=b_]:not([name=b_all])", f), al = f.b_all, tie = () => each.forEach(c => { c.disabled = al.checked; if (al.checked) c.checked = false; }); al.onchange = tie; tie();
      $("[data-pv]", m).onclick = async () => (await import("../urgent.js")).previewUrgent({ title: f.title.value, text: f.body.value });
      if (n) $(".mdl__foot", m).insertAdjacentHTML("afterbegin", `<button type="button" class="btn btn--ghost btn--lefty" style="color:var(--bad)" data-del>${icon("trash")} Remove</button>`);
      $("[data-del]", m) && ($("[data-del]", m).onclick = () => { D.deleteNotice(n.id); toast("Notice removed."); $("[data-close]", m).click(); after?.(); });
    },
    submit(d) {
      const ids = d.b_all ? ["all"] : batchIds.filter(b => d["b_" + b]);
      const roles = ["student", "parent", "staff"].filter(r => d["r_" + r]);
      if (!ids.length) throw new Error("Choose at least one class."); if (!roles.length) throw new Error("Choose who should see it.");
      const v = { title: d.title.trim(), body: d.body.trim(), level: d.level, until: d.until, batchIds: ids, roles };
      if (n) D.updateNotice(n.id, v, !!d.again); else D.createNotice(v);
      toast(n ? "Notice changed." : "Notice published."); after?.();
    }
  });
}
export function uploadModal(batch, subject, after, batchChoices) {
  formModal({
    title: "Upload study material", kicker: batch.name, submitLabel: "Upload & notify",
    note: "PDF or photo (JPG/PNG/WEBP), up to 15 MB. On a phone you can take a live picture of the board. Students and parents can view and download it straight away.",
    fields: `<div class="row">${field("Subject", sel("subject", Object.keys(batch.subjects), subject))}${field("Chapter", `<select name="chapter"></select>`)}</div>
      ${field("Title", `<input name="title" required maxlength="120" placeholder="e.g. Board notes — 12 Dec">`)}
      ${field("Type", sel("kind", [["notes", "Class notes"], ["worksheet", "Worksheet"], ["photo", "Board photo"], ["qp", "Question paper"], ["solution", "Solutions"]]))}
      <div class="drop">${icon("upload")}<span>Choose a PDF or image, or take a photo</span><input type="file" name="file" accept="application/pdf,image/png,image/jpeg,image/webp" required></div>`,
    onMount(m) { const s = $("[name=subject]", m), c = $("[name=chapter]", m); const f = () => { c.innerHTML = `<option value="">— General —</option>` + chaptersOf(batch, s.value).map(x => `<option>${esc(x.name)}</option>`).join(""); }; s.onchange = f; f(); },
    async submit(d, m) {
      if (!d.title.trim()) throw new Error("Add a title.");
      const file = await pickAndStore($("[name=file]", m));
      D.addMaterial({ batchId: batch.id, subject: d.subject, chapter: d.chapter, title: d.title.trim(), kind: d.kind, file });
      toast("Uploaded — students and parents notified."); after?.();
    }
  });
}
export function studentCard(s, ctx) {
  const att = D.attStats(D.attendanceOf(s.id, D.db.settings.year.start, today()));
  const ex = D.db.exams.filter(e => e.batchId === s.batchId && e.status === "published" && e.marks[s.id] !== undefined);
  const subs = Object.keys(D.batch(s.batchId).subjects).map(sub => { const l = ex.filter(e => e.subject === sub); return { label: sub, value: l.length ? l.reduce((a, e) => a + (e.marks[s.id] / e.max) * 100, 0) / l.length : 0, n: l.length }; }).filter(x => x.n);
  const p = D.parent(s.parentId);
  modal({
    title: s.name, kicker: `${D.batch(s.batchId).name} · ${s.admNo}`, wide: true,
    body: `<div class="stats">${stat("Attendance", att.rate + "%", `${att.A} absent · ${att.L} late`, att.rate >= 85 ? "ok" : "warn", "checks")}${stat("Average", subs.length ? Math.round(subs.reduce((a, x) => a + x.value, 0) / subs.length) + "%" : "—", `${ex.length} exams`, "info", "chart")}${stat("Joined", fmtDate(s.joined), esc(s.school || ""), "", "user")}</div>
      <div class="grid g2" style="margin-top:16px">${card("By subject", hbars(subs.map(x => ({ ...x, tone: x.value >= 75 ? "ok" : x.value >= 50 ? "brand" : "bad" }))))}${card("Parent", `<dl class="kv"><dt>Name</dt><dd>${esc(p?.name)}</dd><dt>Phone</dt><dd>${esc(p?.phone)}</dd><dt>Email</dt><dd>${esc(p?.email)}</dd></dl>`)}</div>`
  });
}
export function payslipDoc(p) {
  const t = D.staff(p.staffId);
  printDoc(`Payslip · ${fmtMonth(p.month + "-01")}`, `<div class="grid"><div><b>${esc(t.name)}</b><div class="muted">${esc(t.designation)} · ${esc(t.subjects.join(", ") || D.DEPTS[t.dept || "teaching"])}<br>Employee ID SU-${esc(t.id.toUpperCase())}</div></div><div class="muted">Pay period ${fmtMonth(p.month + "-01")}<br>Paid on ${fmtDate(p.paidOn)}${p.approvedBy ? `<br>Approved by ${esc(D.admin(p.approvedBy)?.name || "admin")}` : ""}</div></div>
  <table><tr><th>Earnings</th><th class="r">₹</th><th>Deductions</th><th class="r">₹</th></tr><tr><td>Basic</td><td class="r">${money(p.basic)}</td><td>Provident fund</td><td class="r">${money(p.pf)}</td></tr><tr><td>Allowance</td><td class="r">${money(p.allowance)}</td><td>Professional tax</td><td class="r">${money(p.pt)}</td></tr><tr><td>Bonus</td><td class="r">${money(p.bonus)}</td><td>Loss of pay</td><td class="r">${money(p.lop)}</td></tr>
  <tr class="tot"><td>Gross</td><td class="r">${money(p.basic + p.allowance + p.bonus)}</td><td>Net pay</td><td class="r">${money(p.net)}</td></tr></table>`);
}
export function feedbackReport(el, fb, title, sub) {
  const groups = {};
  fb.forEach(f => { const k = `${f.batchId}|${f.subject}|${f.staffId}`; (groups[k] ||= []).push(f); });
  const avg = (l, k) => l.reduce((a, f) => a + f.ratings[k], 0) / l.length;
  const rows = Object.entries(groups).map(([k, l]) => { const [b, s, t] = k.split("|"); return { b, s, t, n: l.length, o: avg(l, "overall"), c: avg(l, "clarity"), p: avg(l, "pace") }; }).sort((a, b) => b.o - a.o);
  const weeks = [];
  for (let i = 5; i >= 0; i--) { const from = addDays(today(), -7 * (i + 1)), to = addDays(today(), -7 * i); const l = fb.filter(f => f.date > from && f.date <= to); weeks.push({ label: fmtDate(to, { noYear: true }), y: l.length ? (avg(l, "overall") / 5) * 100 : 0 }); }
  const comments = fb.filter(f => f.comment).slice(-12).reverse();
  el.innerHTML = `${head(title, sub)}
  <div class="stats">${stat("Average rating", fb.length ? avg(fb, "overall").toFixed(2) + " / 5" : "—", `${fb.length} anonymous ratings`, "", "star")}${stat("Clarity", fb.length ? avg(fb, "clarity").toFixed(1) : "—", "", "info", "eye")}${stat("Pace", fb.length ? avg(fb, "pace").toFixed(1) : "—", "", "", "clock")}</div>
  <div class="grid g2">${card("By class & subject", table([{ l: "Class · subject", r: r => `<b>${esc(r.s)}</b><br><small class="muted">${esc(D.batch(r.b)?.short)}${D.me.role === "admin" ? " · " + esc(D.staff(r.t)?.name) : ""}</small>` }, { l: "Overall", r: r => `${stars(r.o)} <small>${r.o.toFixed(1)}</small>` }, { l: "Clarity", cls: "r", r: r => r.c.toFixed(1) }, { l: "Pace", cls: "r", r: r => r.p.toFixed(1) }, { l: "Ratings", cls: "r", r: r => r.n }], rows, { dense: true }))}
  ${card("Weekly trend (overall, %)", line([{ name: "Overall", points: weeks }]))}</div>
  ${card("Recent comments (anonymous)", comments.length ? `<ul class="list">${comments.map(f => `<li><span class="stat__i">${icon("chat")}</span><div class="list__main"><b>“${esc(f.comment)}”</b><small>${esc(f.subject)} · ${esc(D.batch(f.batchId)?.short)} · ${fmtDate(f.date, { noYear: true })}</small></div>${stars(f.ratings.overall)}</li>`).join("")}</ul>` : empty("No comments yet."))}`;
  wireTables(el);
}

{ const h = views.home; views.home = (el, params, ctx) => {
  h(el, params, ctx);
  if (D.me.role !== "staff") return;
  const me = D.me.ref, t = today();
  const cls = D.sessions({ staffId: me }, t, t).filter(x => !x.cancelled).length;
  const qs = D.db.assist.filter(a => a.staffId === me && a.status === "open").length;
  const recent = D.db.exams.filter(e => e.by === me && e.status === "published" && Date.now() - (e.publishedAt || 0) < 30 * 864e5);
  const noRev = recent.reduce((a, e) => a + Object.keys(e.marks).filter(sid => !D.db.examReviews?.[`${e.id}|${sid}`]).length, 0);
  const mine = D.db.tickets.filter(x => x.reporter.role === "staff" && x.reporter.ref === me && x.status !== "done");
  _hero(el, `You have <b>${cls} class${cls === 1 ? "" : "es"}</b> today${qs ? `, <b>${qs}</b> student question${qs === 1 ? "" : "s"} waiting` : ""}${noRev ? ` and <b>${noRev}</b> recent paper${noRev === 1 ? "" : "s"} to review (Exams → Answer papers & reviews)` : ""}.${mine.length ? ` Your ${mine.length === 1 ? "request is" : mine.length + " requests are"} with ${[...new Set(mine.map(x => D.REQ_DEPTS[D.tdept(x)]))].join(" & ")}.` : ""} Need something? Ask Smart Up AI in plain words — it sends it to the right team.`);
}; }
