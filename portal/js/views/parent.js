/* Parent portal — sees only their own child's records. */
import { papersView } from "./papers.js";
import * as D from "../db.js";
import { $, $$, esc, fmtDate, fmtTime, today, addDays, monthStart, ago, money, pct, grade, fmtStamp, monthKey } from "../util.js";
import { icon, card, empty, pill, status, stat, tabs, table, wireTables, ring, modal, formModal, field, sel, toast, avatarImg, printDoc, confirm1 } from "../ui.js";
import { progressView, reviewsView, addStrip } from "./progress.js";
import { heroize } from "../ui.js";
import { head, child, childSwitch, wireKids, sessRow, scheduleView, attendanceView, resultsView, materialsView, messagesView, newMessage, noticeList, profileView, teachersOf, myRank, stars } from "./shared.js";

import { dayBoard, boardDay, wireBoard } from "../board.js";
import { calendarView } from "./calendar.js";

export const home = "home";
const kidIds = () => D.myStudents().map(s => s.id);
const myBatches = () => D.myBatchIds();
const invStatus = i => (i.status === "unpaid" && i.due < today() ? "overdue" : i.status);

export const nav = [
  { items: [
    { id: "home", label: "Overview", icon: "home" },
    { id: "attendance", label: "Attendance", icon: "checks" },
    { id: "calendar", label: "Calendar", icon: "calendar" },
    { id: "schedule", label: "Class schedule", icon: "clock", badge: () => D.sessions({ batchIds: myBatches() }, today(), addDays(today(), 7)).filter(s => s.changed && D.sessionStatus(s) !== "done").length },
    { id: "progress", label: "Progress report (AI)", icon: "trend" },
    { id: "reviews", label: "Teacher reviews", icon: "chat", badge: () => D.myStudents().reduce((a, k) => a + D.reviewsFor(k.id).filter(r => !r.seen).length, 0) },
    { id: "results", label: "Exams & results", icon: "chart" },
    { id: "materials", label: "Study materials", icon: "book" },
    { id: "papers", label: "Question bank", icon: "file" }
  ] },
  { group: "Fees & contact", items: [
    { id: "fees", label: "Fees & receipts", icon: "wallet", badge: () => D.invoicesFor(kidIds()).filter(i => invStatus(i) === "overdue").length, urgent: () => true },
    { id: "messages", label: "Message teachers", icon: "chat", badge: () => D.myNotifications().filter(n => !n.read && n.link === "messages").length },
    { id: "notices", label: "Notices", icon: "bell" },
    { id: "feedback", label: "Reviews & complaints", icon: "star" }
  ] }
];

export function urgent() {
  const out = D.noticesForMe().filter(n => n.level === "urgent" && n.by.role !== "admin").map(n => ({ title: n.title, text: n.body, go: "notices" }));
  D.myNotifications().filter(n => !n.read && n.level === "urgent" && !D.isUrgentNote(n)).slice(0, 2).forEach(n => out.push({ title: n.text, go: n.link }));
  return out;
}

function contacts() {
  return [...teachersOf(myBatches()).map(t => ({ role: "staff", ref: t.id, label: `${t.name} — ${t.teaches.join(", ")}` })), { role: "admin", ref: "a1", label: "Smart Up office (admin)" }];
}

export const views = {
  papers(el, params, ctx) { papersView(el, params, ctx); },
  home(el, params, ctx) {
    const s = child(params);
    if (!s) { el.innerHTML = card("", empty("No active student is linked to this account. Please contact the office.")); return; }
    const b = D.batch(s.batchId);
    const todays = D.sessions({ batchIds: [s.batchId] }, today(), today());
    const next = D.sessions({ batchIds: [s.batchId] }, addDays(today(), 1), addDays(today(), 7)).filter(x => !x.cancelled).slice(0, 3);
    const mAtt = D.attStats(D.attendanceOf(s.id, monthStart(today()), today()));
    const yAtt = D.attStats(D.attendanceOf(s.id, D.db.settings.year.start, today()));
    const inv = D.invoicesFor([s.id]);
    const due = inv.filter(i => ["unpaid"].includes(i.status)).sort((a, c) => a.due.localeCompare(c.due));
    const overdue = due.filter(i => i.due < today());
    const pendingPay = inv.filter(i => i.status === "pending");
    const pub = D.examsFor([s.batchId]).filter(e => e.status === "published" && e.marks[s.id] !== undefined).sort((a, c) => (c.publishedAt || 0) - (a.publishedAt || 0)).slice(0, 4);
    const ups = D.examsFor([s.batchId]).filter(e => e.status === "upcoming" && e.date >= today()).slice(0, 4);
    const changes = todays.filter(x => x.changed);
    const hr = new Date().getHours();
    el.innerHTML = `
    <div class="hero"><div><h2>Good ${hr < 12 ? "morning" : hr < 17 ? "afternoon" : "evening"}, ${esc(D.personOf(D.me).name.replace(/^(Mr|Mrs|Ms)\.\s*/, "").split(" ")[0])}</h2><p>${esc(s.name)}, ${esc(b.name)}, admission no. ${esc(s.admNo)}</p></div>
      <div class="btns">${childSwitch(s, "home")}<button class="btn btn--ghost" data-ask>${icon("sparkles")} Ask about ${esc(s.name.split(" ")[0])}</button><a class="btn btn--primary" href="#/messages">${icon("chat")} Message a teacher</a></div></div>
    ${changes.length ? `<div class="card card--hl"><div class="card__b" style="display:flex;gap:14px;align-items:center"><span class="stat__i">${icon("clock")}</span><div><b>Class time changed today</b><div class="muted">${changes.map(c => c.cancelled ? `${esc(c.subject)} is cancelled` : `${esc(c.subject)} now runs ${fmtTime(c.start)} – <b style="color:var(--text)">${fmtTime(c.end)}</b>${c.mode === "online" ? " (online)" : ""}${c.note ? ` — ${esc(c.note)}` : ""}`).join("<br>")}</div></div></div></div>` : ""}
    ${dayBoard(boardDay({ batchIds: [s.batchId] }), { by: "me", who: "teacher", title: todays.length ? `${s.name.split(" ")[0]}'s classes today` : `${s.name.split(" ")[0]}'s next classes`, action: `<a class="link small" href="#/schedule">Full schedule</a>` })}
    <div class="stats">
      ${stat("Attendance this month", mAtt.counted ? mAtt.rate + "%" : "—", `${yAtt.rate}% for the year`, mAtt.rate >= 90 ? "ok" : mAtt.rate >= 75 ? "warn" : "bad", "checks", "attendance")}
      ${stat("Fees due", due.length ? money(due.reduce((a, i) => a + i.total, 0)) : "Nil", overdue.length ? `${overdue.length} overdue` : due[0] ? `Next due ${fmtDate(due[0].due, { noYear: true })}` : "All paid", overdue.length ? "bad" : due.length ? "warn" : "ok", "wallet", "fees")}
      ${stat("Latest result", pub[0] ? pct(pub[0].marks[s.id], pub[0].max) + "%" : "—", pub[0] ? `${esc(pub[0].subject)} · ${esc(pub[0].title)}` : "No results yet", "info", "chart", "results")}
      ${stat("Next exam", ups[0] ? fmtDate(ups[0].date, { noYear: true }) : "—", ups[0] ? `${esc(ups[0].subject)} · ${esc(ups[0].title)}` : "None scheduled", "", "calendar", "calendar")}
    </div>
    <div class="grid g-main">
      <div class="grid" style="align-content:start">
        ${card("Coming up this week", next.length ? next.map((x, i) => `${next[i - 1]?.date === x.date ? "" : `<div class="dayhead"><span>${fmtDate(x.date, { day: true, noYear: true })}</span></div>`}${sessRow(x)}`).join("") : empty("Nothing scheduled."))}
        ${card(`${icon("chart")} Recent results`, pub.length ? `<ul class="list">${pub.map(e => { const k = myRank(e, s.id); return `<li><div class="list__main"><b>${esc(e.subject)} · ${esc(e.title)}</b><small>${e.marks[s.id]}/${e.max} · class average ${k.avg}% · published ${ago(e.publishedAt)}</small></div><div class="list__end">${pill(grade(k.pct), k.pct >= 75 ? "ok" : k.pct >= 40 ? "" : "bad")}<span class="rank ${k.rank <= 3 ? "rank--" + k.rank : ""}" title="Class rank">${k.rank}</span></div></li>`; }).join("")}</ul>` : empty("No results yet."), { action: `<a class="link small" href="#/results">All results</a>` })}
      </div>
      <div class="grid" style="align-content:start">
        ${card("Attendance", `<div style="display:flex;gap:18px;align-items:center">${ring(mAtt.counted ? mAtt.rate : 0, "this month", mAtt.rate >= 90 ? "ok" : mAtt.rate >= 75 ? "warn" : "bad")}<div class="small"><div>${pill(mAtt.P + " present", "ok")}</div><div style="margin-top:6px">${pill(mAtt.L + " late", "warn")}</div><div style="margin-top:6px">${pill(mAtt.A + " absent", mAtt.A ? "bad" : "")}</div></div></div>`, { action: `<a class="link small" href="#/attendance">Calendar</a>` })}
        ${card(`${icon("wallet")} Fees`, due.length || pendingPay.length ? `<ul class="list">${pendingPay.map(i => `<li><div class="list__main"><b>${esc(i.no)}</b><small>Payment received — being verified by the office</small></div>${status("pending")}</li>`).join("")}${due.slice(0, 3).map(i => `<li><div class="list__main"><b>${money(i.total)}</b><small>${esc(i.title)} · due ${fmtDate(i.due, { noYear: true })}</small></div>${status(invStatus(i))}</li>`).join("")}</ul>` : `<p class="muted">All invoices are paid. Thank you!</p>`, { action: `<a class="link small" href="#/fees">Fees</a>` })}
        ${card(`${icon("bell")} Notices`, noticeList(D.noticesForMe().slice(0, 3)), { action: `<a class="link small" href="#/notices">All</a>` })}
        ${card("Teachers", `<ul class="list">${teachersOf([s.batchId]).map(t => `<li>${avatarImg(t, 34)}<div class="list__main"><b>${esc(t.name)}</b><small>${esc(t.teaches.join(", "))}</small></div><button class="btn btn--ghost btn--sm" data-msg="${t.id}">${icon("chat")}</button></li>`).join("")}</ul>`)}
      </div>
    </div>`;
    wireKids(el, ctx, "home");
    $("[data-ask]", el).onclick = () => document.dispatchEvent(new CustomEvent("su-ask", { detail: `How is ${s.name.split(" ")[0]} doing?` }));
    wireBoard(el, ctx, { batchIds: [s.batchId] });
    $$("[data-msg]", el).forEach(b => b.onclick = () => newMessage(contacts(), false, () => ctx.go("messages"), { to: `staff|${b.dataset.msg}`, subject: `${s.name.split(" ")[0]} — ` }));
  },

  attendance(el, params, ctx) { const s = child(params); attendanceView(el, s, { ctx, route: "attendance", switcher: childSwitch(s, "attendance") }); },
  schedule(el, params, ctx) { const s = child(params); scheduleView(el, [s.batchId], { title: `Class schedule — ${esc(s.name.split(" ")[0])}`, ctx }); },
  progress(el, params, ctx) { const s = child(params); progressView(el, s, { who: "child", switcher: childSwitch(s, "progress") }); wireKids(el, ctx, "progress"); },
  reviews(el, params, ctx) { const s = child(params); reviewsView(el, s, { who: "child", switcher: childSwitch(s, "reviews") }); wireKids(el, ctx, "reviews"); },
  results(el, params, ctx) { const s = child(params); resultsView(el, s, { ctx, route: "results", switcher: childSwitch(s, "results") }); },
  materials(el, params, ctx) { const s = child(params); materialsView(el, D.batch(s.batchId), { ctx, switcher: childSwitch(s, "materials") }); },
  calendar(el, params, ctx) { calendarView(el, params, ctx); },
  messages(el, params) { messagesView(el, { contacts: contacts(), title: "Message teachers", sub: "Private conversations with your child's teachers and the office", params }); },
  notices(el) {
    el.innerHTML = `${head("Notices", "Announcements for your child's class")}${card("", noticeList(D.noticesForMe()))}`;
  },

  fees(el, params, ctx) {
    const kids = D.myStudents();
    const Y = D.db.settings.year;
    let yr = params.y || Y.label;
    const render = () => {
      const inv = D.invoicesFor(kids.map(k => k.id)).filter(i => i.status !== "draft" && i.status !== "void");
      const paid = inv.filter(i => i.status === "paid"), unpaid = inv.filter(i => i.status === "unpaid"), pend = inv.filter(i => i.status === "pending");
      const over = unpaid.filter(i => i.due < today());
      const annual = kids.reduce((a, k) => a + D.batch(k.batchId).fee, 0);
      const years = [Y.label, ...D.db.archives.map(a => a.label)];
      el.innerHTML = `${head("Fees & receipts", `Academic year ${esc(yr)} · 1 April – 31 March · every payment is verified by the office before the receipt is issued`, `<label class="fld" style="min-width:160px">${sel("yr", years.map(y => [y, "AY " + y]), yr, 'aria-label="Academic year" id="yrSel"')}</label>`)}
      ${yr !== Y.label ? card("", empty(`Records for ${esc(yr)} have been archived by the office. Ask the office for a statement of that year.`, "archive")) : `
      ${over.length ? `<div class="card card--urgent"><div class="card__b" style="display:flex;gap:14px;align-items:center;flex-wrap:wrap"><span class="stat__i" style="background:var(--bad);color:#fff">${icon("alert")}</span><div style="flex:1"><b>${over.length} instalment${over.length > 1 ? "s" : ""} overdue — ${money(over.reduce((a, i) => a + i.total, 0))}</b><div class="muted small">Please pay at the office or by UPI and share the reference. Contact us if you need more time.</div></div><a class="btn btn--primary btn--sm" href="#/messages">Talk to the office</a></div></div>` : ""}
      <div class="stats">
        ${stat("Annual fee", money(annual), `${kids.length > 1 ? kids.length + " children · " : ""}10 monthly instalments`, "", "receipt")}
        ${stat("Paid this year", money(paid.reduce((a, i) => a + i.total, 0)), `${paid.length} receipts`, "ok", "check")}
        ${stat("Due now", money(unpaid.reduce((a, i) => a + i.total, 0)), unpaid[0] ? `Next due ${fmtDate(unpaid.sort((a, b) => a.due.localeCompare(b.due))[0].due, { noYear: true })}` : "Nothing due", over.length ? "bad" : unpaid.length ? "warn" : "ok", "wallet")}
        ${stat("Being verified", pend.length, pend.length ? money(pend.reduce((a, i) => a + i.total, 0)) : "—", "info", "clock")}
      </div>
      <div class="grid g-main">
        ${card("Invoices", table([
          { l: "Invoice", r: i => `<b class="mono">${esc(i.no)}</b><br><small class="muted">${esc(i.title)}</small>` },
          ...(kids.length > 1 ? [{ l: "Child", r: i => esc(D.student(i.studentId).name.split(" ")[0]) }] : []),
          { l: "Due", r: i => fmtDate(i.due, { noYear: true }) },
          { l: "Amount", cls: "r", r: i => money(i.total) },
          { l: "Status", r: i => status(invStatus(i)) },
          { l: "", r: i => `<div class="btns" style="justify-content:flex-end"><button class="btn btn--ghost btn--sm" data-inv="${i.id}">${icon("file")} Invoice</button>${i.status === "paid" ? `<button class="btn btn--soft btn--sm" data-rcpt="${i.id}">${icon("receipt")} Receipt</button>` : ""}</div>` }
        ], inv, { searchable: true, csv: `fees-${yr}`, empty: "No invoices yet." }), { cls: "card--flushx" })}
        <div class="grid" style="align-content:start">
          ${card(`${icon("help")} How to pay`, `<ol style="padding-left:18px;display:grid;gap:6px" class="small"><li>Pay at the Smart Up office (cash, card or UPI), or by UPI to the centre account shared on your invoice.</li><li>Keep the transaction reference. The office records the payment against your invoice.</li><li>The administrator verifies it — then your receipt appears here and you get a notification.</li></ol><p class="muted small" style="margin-top:10px">Smart Up staff will never ask for your card number, PIN or OTP.</p>`)}
          ${card("Payment history", paid.length ? `<ul class="list">${paid.slice().sort((a, b) => b.payment.date.localeCompare(a.payment.date)).slice(0, 8).map(i => `<li><div class="list__main"><b>${money(i.total)} · ${esc(i.payment.mode)}</b><small>${fmtDate(i.payment.date)} · ref ${esc(i.payment.ref)}</small></div>${pill("Verified", "ok")}</li>`).join("")}</ul>` : empty("No payments yet."))}
        </div>
      </div>`}`;
      $("#yrSel", el).onchange = e => { yr = e.target.value; render(); };
      $$("[data-inv]", el).forEach(b => b.onclick = () => invoiceDoc(D.db.invoices.find(i => i.id === b.dataset.inv)));
      $$("[data-rcpt]", el).forEach(b => b.onclick = () => receiptDoc(D.db.invoices.find(i => i.id === b.dataset.rcpt)));
      wireTables(el);
    };
    render();
  },

  feedback(el, params) {
    let tab = params.tab || "review";
    const s = D.myStudents()[0];
    const render = () => {
      const m = monthKey(today());
      const teachers = teachersOf(D.myBatchIds());
      const done = D.db.reviews.filter(r => r.parentId === D.me.ref && r.month === m).map(r => r.staffId);
      const mine = D.db.complaints.filter(c => c.parentId === D.me.ref);
      el.innerHTML = `${head("Reviews & complaints", "Rate teachers once a month and raise concerns privately with the office")}
      ${tabs([["review", "Rate teachers"], ["complaints", "Complaints", mine.filter(c => c.status !== "resolved").length || ""]], tab)}
      ${tab === "review" ? `<div class="grid g3">${teachers.map(t => `<div class="card"><div class="card__b"><div class="person">${avatarImg(t, 44)}<div><b>${esc(t.name)}</b><small>${esc(t.teaches.join(", "))}</small></div></div>
        ${done.includes(t.id) ? `<p style="margin-top:14px">${pill("Reviewed this month", "ok")}</p>` : `<button class="btn btn--soft btn--sm" style="margin-top:14px" data-rv="${t.id}">${icon("star")} Rate for ${new Date().toLocaleString("en-IN", { month: "long" })}</button>`}</div></div>`).join("")}</div>
      <p class="muted small">Your review is shared with the administrator. Teachers see only combined, anonymous scores.</p>` :
      `<div class="btns"><button class="btn btn--primary" data-nc>${icon("plus")} New complaint</button></div>${card("", mine.length ? `<ul class="list">${mine.map(c => `<li style="align-items:flex-start"><div class="list__main"><b>${esc(c.category)} ${c.priority === "high" ? pill("High priority", "bad") : ""}</b><small>${esc(c.text)}</small><small>Raised ${fmtStamp(c.at)}</small>${c.response ? `<div class="note" style="margin-top:8px"><b>Office:</b> ${esc(c.response)}</div>` : ""}</div>${status(c.status)}</li>`).join("")}</ul>` : empty("No complaints raised."))}`}`;
      $$("[data-tab]", el).forEach(b => b.onclick = () => { tab = b.dataset.tab; render(); });
      $$("[data-rv]", el).forEach(b => b.onclick = () => {
        const t = D.staff(b.dataset.rv);
        const r = { staffId: t.id, rating: 0, punctuality: 0 };
        formModal({
          title: `Rate ${t.name}`, kicker: new Date().toLocaleString("en-IN", { month: "long", year: "numeric" }), submitLabel: "Submit review",
          fields: `${["rating|Overall", "clarity|Explains clearly", "care|Cares about progress"].map(x => { const [k, l] = x.split("|"); return field(l, `<div class="rate" data-k="${k}">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-n="${n}">${n}</button>`).join("")}</div>`); }).join("")}
            ${field("What is going well?", `<textarea name="good" maxlength="500"></textarea>`)}${field("What could be better?", `<textarea name="better" maxlength="500"></textarea>`)}`,
          onMount(m) { $$(".rate", m).forEach(g => $$("button", g).forEach(bt => bt.onclick = () => { r[g.dataset.k] = +bt.dataset.n; $$("button", g).forEach(x => x.classList.toggle("on", +x.dataset.n <= +bt.dataset.n)); })); },
          submit(d) { if (!r.rating) throw new Error("Choose an overall rating."); D.submitReview({ ...r, good: d.good, better: d.better }); toast("Thank you — review submitted."); render(); }
        });
      });
      $("[data-nc]", el) && ($("[data-nc]", el).onclick = () => formModal({
        title: "Raise a complaint", submitLabel: "Submit",
        fields: `${field("About", sel("studentId", D.myStudents().map(k => [k.id, k.name])))}${field("Category", sel("category", ["Teaching", "Facilities", "Timing / schedule", "Fees", "Safety", "Other"]))}${field("Priority", sel("priority", [["normal", "Normal"], ["high", "High"]]))}${field("Details", `<textarea name="text" required maxlength="1500"></textarea>`)}`,
        submit(d) { if (!d.text.trim()) throw new Error("Describe the issue."); D.createComplaint(d); toast("Complaint sent to the office."); render(); }
      }));
    };
    render();
  },

  profile(el) { profileView(el); }
};

/* ---------------- invoice & receipt documents ---------------- */
export function invoiceDoc(i) {
  const s = D.student(i.studentId), p = D.parent(s.parentId);
  printDoc(`Invoice ${i.no}`, `<div class="grid"><div><div class="k">Billed to</div><b>${esc(p.name)}</b><div class="muted">For ${esc(s.name)} · ${esc(D.batch(s.batchId).name)}<br>Adm. no. ${esc(s.admNo)}</div></div><div><div class="k">Invoice</div><b class="mono">${esc(i.no)}</b><div class="muted">Issued ${fmtDate(i.issued)}<br>Due ${fmtDate(i.due)}</div></div></div>
  <table><tr><th>Description</th><th class="r">Amount</th></tr>${i.items.map(x => `<tr><td>${esc(x.d)}</td><td class="r">${money(x.amt)}</td></tr>`).join("")}<tr class="tot"><td>Total</td><td class="r">${money(i.total)}</td></tr></table>
  <p>Status: <b>${{ paid: "Paid", unpaid: i.due < today() ? "Overdue" : "Unpaid", pending: "Payment being verified" }[i.status] || i.status}</b></p>`);
}
export function receiptDoc(i) {
  const s = D.student(i.studentId), p = D.parent(s.parentId);
  printDoc(`Receipt for ${i.no}`, `<div class="grid"><div><div class="k">Received from</div><b>${esc(p.name)}</b><div class="muted">For ${esc(s.name)} · ${esc(D.batch(s.batchId).name)}</div></div><div><div class="k">Receipt</div><b class="mono">R-${esc(i.no.split("/").pop())}</b><div class="muted">Paid ${fmtDate(i.payment.date)} · ${esc(i.payment.mode)}<br>Ref ${esc(i.payment.ref)}</div></div></div>
  <table><tr><th>Description</th><th class="r">Amount</th></tr>${i.items.map(x => `<tr><td>${esc(x.d)}</td><td class="r">${money(x.amt)}</td></tr>`).join("")}<tr class="tot"><td>Amount received</td><td class="r">${money(i.total)}</td></tr></table>
  <p><span class="stamp">PAID · VERIFIED</span></p><p class="muted">Recorded by ${esc(D.staff(i.payment.by)?.name || D.admin(i.payment.by)?.name || "Office")} · verified by ${esc(D.admin(i.approval?.by)?.name || "Administrator")} on ${fmtStamp(i.approval?.at)}.</p>`);
}

{ const h = views.home; views.home = (el, params, ctx) => { h(el, params, ctx); const s = child(params); if (s) addStrip(el, s, { who: "child", q: D.myStudents().length > 1 ? `?child=${s.id}` : "" }); }; }

{ const h = views.home; views.home = (el, params, ctx) => { h(el, params, ctx); heroize(el, ""); }; }
