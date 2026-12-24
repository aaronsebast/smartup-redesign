/* Office operations shared by admin and the office departments:
   enquiries (marketing), IT support tickets, payroll and profit & loss (finance). */
import * as D from "../db.js";
import { $, $$, esc, fmtDate, fmtTime, fmtMonth, today, addDays, monthStart, monthEnd, addMonths, ago, money, fmtStamp, monthKey, dow, download, iso } from "../util.js";
import { icon, card, empty, pill, stat, tabs, table, wireTables, modal, formModal, field, sel, toast, avatarImg, confirm1, hbars } from "../ui.js";
import { head } from "./shared.js";
import { payslipDoc } from "./staff.js";
const edit = async (k, id, after) => (await import("./editor.js")).editRecord(k, id, after);
import { xlsx } from "../xlsx.js";

const isAdmin = () => D.me.role === "admin";
const mine = r => r && r.role === D.me.role && r.ref === D.me.ref;
const who = r => !r || r.role === "system" ? "Smart Up system" : mine(r) ? "You" : D.nameOf(r);
const timeline = list => `<ol class="tl">${list.slice().reverse().map(h => `<li><span class="tl__d"></span><div><b>${esc(h.action)}${h.status ? ` · ${esc(D.LEAD_STATUS[h.status] || h.status)}` : ""}</b>${h.remark ? `<p>“${esc(h.remark)}”</p>` : ""}<small>${esc(who(h.by))} · ${fmtStamp(h.at)}</small></div></li>`).join("")}</ol>`;
const tel = p => String(p || "").replace(/[^\d+]/g, "");

/* =====================================================================
   ENQUIRIES (LEADS)
   ===================================================================== */
const LF = { period: "all", from: "", to: "", status: "open", cls: "", by: "", q: "", sel: new Set() };
const PERIODS = [["all", "All dates"], ["today", "Today"], ["yesterday", "Yesterday"], ["week", "This week"], ["7d", "Last 7 days"], ["month", "This month"], ["lastmonth", "Last month"], ["custom", "Custom range…"]];
function range() {
  const t = today();
  switch (LF.period) {
    case "today": return [t, t];
    case "yesterday": return [addDays(t, -1), addDays(t, -1)];
    case "week": return [addDays(t, -((dow(t) + 6) % 7)), t];
    case "7d": return [addDays(t, -6), t];
    case "month": return [monthStart(t), t];
    case "lastmonth": { const m = addMonths(t, -1); return [m, monthEnd(m)]; }
    case "custom": return [LF.from || "2000-01-01", LF.to || t];
    default: return ["2000-01-01", "2999-12-31"];
  }
}
const leadDay = l => iso(new Date(l.at));
const clsOf = l => (l.interest || "").split(" · ")[0] || "—";
export function leadPill(l) {
  if (D.leadOverdue(l)) return pill("Urgent · 3+ days", "urgent");
  return pill(D.LEAD_STATUS[l.status], l.status === "completed" ? "ok" : l.status === "review" ? "info" : "warn");
}
export function filteredLeads() {
  const [a, b] = range(), q = LF.q.trim().toLowerCase();
  return D.leadsForMe().filter(l => {
    const d = leadDay(l);
    if (d < a || d > b) return false;
    if (LF.status === "open" && l.status === "completed") return false;
    if (["pending", "review", "completed"].includes(LF.status) && l.status !== LF.status) return false;
    if (LF.status === "urgent" && !D.leadOverdue(l)) return false;
    if (LF.status === "new" && l.calls) return false;
    if (LF.status === "unshared" && l.shared) return false;
    if (LF.cls && clsOf(l) !== LF.cls) return false;
    if (LF.by === "none" && l.claimedBy) return false;
    if (LF.by === "me" && l.claimedBy !== D.me.ref) return false;
    if (LF.by && !["none", "me"].includes(LF.by) && l.claimedBy !== LF.by) return false;
    if (q && !`${l.name} ${l.phone} ${l.studentName} ${l.interest} ${l.email}`.toLowerCase().includes(q)) return false;
    return true;
  }).sort((x, y) => (D.leadOverdue(y) - D.leadOverdue(x)) || y.at - x.at);
}
const TEMP = { hot: ["🔥 Hot", "hot"], warm: ["Warm", "warm"], cold: ["Cold", "cold"], other: ["Not a lead?", "other"] };
export const tempChip = l => { const [t, c] = TEMP[l.ai?.temp] || ["", ""]; return t ? `<span class="temp temp--${c}" title="Smart Up AI score ${l.ai.score}/100${l.ai.why?.length ? " — " + esc(l.ai.why.join(", ")) : ""}">${t}</span>` : ""; };
export function leadRow(l) {
  const admin = isAdmin();
  const last = [...l.history].reverse().find(h => h.remark);
  const handler = l.claimedBy ? D.staff(l.claimedBy) : null;
  return `<li class="lead ${D.leadOverdue(l) ? "is-urgent" : ""}" data-lead="${l.id}">
    ${admin ? `<label class="lead__sel" title="Select"><input type="checkbox" data-pick="${l.id}" ${LF.sel.has(l.id) ? "checked" : ""} aria-label="Select ${esc(l.name)}"></label>` : ""}
    <div class="lead__main"><b>${esc(l.name)}${!l.calls && l.status === "pending" ? ` ${pill("New", "brand")}` : ""}${l.ai ? ` ${tempChip(l)}` : ""}${l.returned ? ` ${pill("Error reported", "urgent")}` : ""}</b>
      <small>${esc(l.interest || "—")}${l.studentName ? ` · student: ${esc(l.studentName)}` : ""}</small>
      <small class="muted">${esc(l.source)} · ${fmtStamp(l.at)}${last ? ` · “${esc(last.remark.slice(0, 70))}”` : ""}</small></div>
    <div class="lead__meta">${leadPill(l)}<small>${handler ? `${esc(handler.name.split(" ")[0])}${l.calls ? ` · ${l.calls} call${l.calls > 1 ? "s" : ""}` : ""}` : l.shared ? "Team pool" : admin ? "Not shared yet" : ""}</small></div>
    <div class="lead__act"><a class="btn btn--ghost btn--sm" href="tel:${esc(tel(l.phone))}" data-call="${l.id}">${icon("phone")}<span>${esc(l.phone)}</span></a><button class="btn btn--primary btn--sm" data-open="${l.id}">Open</button></div>
  </li>`;
}
export function leadsView(el, params, ctx) {
  const admin = isAdmin();
  if (params.status) LF.status = params.status;
  const all = D.leadsForMe();
  const list = filteredLeads();
  const mk = D.db.staff.filter(s => s.dept === "marketing");
  const classes = [...new Set(all.map(clsOf))].sort();
  const overdue = all.filter(D.leadOverdue);
  const [a, b] = range();
  el.innerHTML = `${head(admin ? "Enquiries" : "Enquiries to call", admin ? "Every enquiry from the website and the front desk. Send them to the marketing team, track each call and download the list as Excel." : "Enquiries shared by the admin team. Pick one, call, and record what happened. Anything pending for 3 days turns urgent for the admins.",
    `${admin ? `<button class="btn btn--ghost" data-xlsx>${icon("sheet")} Download Excel</button>` : ""}<button class="btn btn--primary" data-add>${icon("plus")} ${admin ? "Add enquiry" : "Add walk-in / call"}</button>`)}
  <div class="stats">
    ${stat("Pending", all.filter(l => l.status === "pending").length, `${all.filter(l => l.status === "pending" && !l.calls).length} not called yet`, "warn", "phone")}
    ${stat("Under review", all.filter(l => l.status === "review").length, "Demo booked, visiting, deciding", "info", "eye")}
    ${stat("Completed", all.filter(l => l.status === "completed").length, `${all.filter(l => l.status === "completed" && l.completedAt > Date.now() - 7 * 864e5).length} this week`, "ok", "check")}
    ${stat("Urgent (3+ days)", overdue.length, overdue.length ? "Pending with no action" : "Nothing overdue", overdue.length ? "bad" : "ok", "flag")}
    ${admin ? stat("Not shared yet", all.filter(l => !l.shared).length, "Waiting to go to marketing", "", "send") : stat("Mine", all.filter(l => l.claimedBy === D.me.ref && l.status !== "completed").length, "Open enquiries you're handling", "brand", "user")}
  </div>
  ${overdue.length ? `<div class="card card--urgent"><div class="card__h"><h3 style="color:var(--bad)">${icon("flag")} Pending for more than 3 days</h3>${pill(overdue.length + " urgent", "urgent")}</div><div class="card__b"><ul class="leads">${overdue.slice(0, 5).map(leadRow).join("")}</ul></div></div>` : ""}
  <section class="card"><div class="card__b">
    <div class="filters">
      <label class="fld"><span class="fld__l">Received</span>${sel("f_period", PERIODS, LF.period)}</label>
      ${LF.period === "custom" ? `<label class="fld"><span class="fld__l">From</span><input type="date" name="f_from" value="${LF.from}" max="${today()}"></label><label class="fld"><span class="fld__l">To</span><input type="date" name="f_to" value="${LF.to}" max="${today()}"></label>` : ""}
      <label class="fld"><span class="fld__l">Status</span>${sel("f_status", [["open", "Open (pending + review)"], ["all", "All"], ["pending", "Pending"], ["review", "Under review"], ["completed", "Completed"], ["urgent", "Urgent (3+ days)"], ["new", "Never called"], ...(admin ? [["unshared", "Not shared with marketing"]] : [])], LF.status)}</label>
      <label class="fld"><span class="fld__l">Class</span>${sel("f_cls", [["", "All classes"], ...classes], LF.cls)}</label>
      <label class="fld"><span class="fld__l">Handled by</span>${sel("f_by", [["", "Anyone"], ["none", "Nobody yet"], ...(admin ? [] : [["me", "Me"]]), ...mk.map(s => [s.id, s.name])], LF.by)}</label>
      <label class="fld fld--grow"><span class="fld__l">Search</span><input type="search" name="f_q" value="${esc(LF.q)}" placeholder="Name, phone, class…"></label>
    </div>
    <div class="leads__bar"><span class="muted small">${list.length} enquir${list.length === 1 ? "y" : "ies"}${LF.period !== "all" ? ` · ${fmtDate(a, { noYear: true })} – ${fmtDate(b, { noYear: true })}` : ""}</span>
      ${admin ? `<span class="btns"><button class="btn btn--ghost btn--sm" data-all>${icon("check")} Select all shown</button><button class="btn btn--primary btn--sm" data-share ${LF.sel.size ? "" : "disabled"}>${icon("send")} Send ${LF.sel.size || ""} to marketing</button></span>` : ""}</div>
    ${list.length ? `<ul class="leads">${list.map(leadRow).join("")}</ul>` : empty(all.length ? "No enquiries match these filters." : admin ? "No enquiries yet. They arrive here from the website form." : "No enquiries shared with the team yet.", "phone")}
  </div></section>`;
  const set = (k, v) => { LF[k] = v; leadsView(el, {}, ctx); };
  $("[name=f_period]", el).onchange = e => set("period", e.target.value);
  $("[name=f_from]", el) && ($("[name=f_from]", el).onchange = e => set("from", e.target.value));
  $("[name=f_to]", el) && ($("[name=f_to]", el).onchange = e => set("to", e.target.value));
  $("[name=f_status]", el).onchange = e => set("status", e.target.value);
  $("[name=f_cls]", el).onchange = e => set("cls", e.target.value);
  $("[name=f_by]", el).onchange = e => set("by", e.target.value);
  const q = $("[name=f_q]", el); let qt; q.oninput = () => { clearTimeout(qt); qt = setTimeout(() => { LF.q = q.value; leadsView(el, {}, ctx); const n = $("[name=f_q]", el); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
  $$("[data-open]", el).forEach(b => b.onclick = () => openLead(b.dataset.open, () => leadsView(el, {}, ctx)));
  $$("[data-call]", el).forEach(b => b.addEventListener("click", () => setTimeout(() => openLead(b.dataset.call, () => leadsView(el, {}, ctx), true), 400)));
  $("[data-add]", el).onclick = () => addLeadModal(() => leadsView(el, {}, ctx));
  if (admin) {
    $$("[data-pick]", el).forEach(c => c.onchange = () => { c.checked ? LF.sel.add(c.dataset.pick) : LF.sel.delete(c.dataset.pick); const s = $("[data-share]", el); s.disabled = !LF.sel.size; s.innerHTML = `${icon("send")} Send ${LF.sel.size || ""} to marketing`; });
    $("[data-all]", el).onclick = () => { list.filter(l => !l.shared).forEach(l => LF.sel.add(l.id)); if (!LF.sel.size) toast("All shown enquiries are already with marketing.", "info"); leadsView(el, {}, ctx); };
    $("[data-share]", el).onclick = () => { const n = D.shareLeads([...LF.sel]); LF.sel.clear(); toast(n ? `${n} enquir${n === 1 ? "y" : "ies"} sent to the marketing team.` : "Those were already shared.", n ? "ok" : "info"); leadsView(el, {}, ctx); };
    $("[data-xlsx]", el).onclick = () => exportLeads(list, a, b);
  }
}
/** Wire the buttons inside lead rows rendered with leadRow(). */
export function wireLeads(el, after) {
  $$("[data-open]", el).forEach(b => b.onclick = () => openLead(b.dataset.open, after));
  $$("[data-call]", el).forEach(b => b.addEventListener("click", () => setTimeout(() => openLead(b.dataset.call, after, true), 400)));
}
export function wireTickets(el, after) {
  $$("[data-tk]", el).forEach(b => b.onclick = () => openTicket(b.dataset.tk, after));
  $$("[data-pick]", el).forEach(b => b.onclick = () => { try { D.claimTicket(b.dataset.pick); toast("Picked up — it's yours."); after?.(); } catch (e) { toast(e.message, "err"); } });
  $$("[data-done]", el).forEach(b => b.onclick = () => completeModal(b.dataset.done, after));
}
export function exportLeads(list, a, b) {
  if (!list.length) { toast("Nothing to export for these filters.", "info"); return; }
  const rows = [["Name", "Contact number", "Class", "Board / stream", "Student name", "Email", "Source", "Received on", "Time", "Status", "Handled by", "Calls", "Last call", "Last remark"]];
  list.forEach(l => {
    const [c, ...rest] = (l.interest || "").split(" · ");
    const last = [...l.history].reverse().find(h => h.remark);
    rows.push([l.name, l.phone, c || "", rest.join(" · "), l.studentName || "", l.email || "", l.source, leadDay(l), fmtTime(new Date(l.at).toTimeString().slice(0, 5)), (D.leadOverdue(l) ? "URGENT — " : "") + D.LEAD_STATUS[l.status], l.claimedBy ? D.staff(l.claimedBy)?.name || "" : l.shared ? "Team pool" : "Not shared", l.calls || 0, l.lastCallAt ? fmtStamp(l.lastCallAt) : "", last?.remark || ""]);
  });
  const name = LF.period === "all" ? `smartup-enquiries-${today()}.xlsx` : `smartup-enquiries-${a}-to-${b}.xlsx`;
  download(name, xlsx(rows, "Enquiries", "Smart Up enquiries"));
  toast(`Downloaded ${list.length} enquiries as Excel.`);
}
export function addLeadModal(after) {
  formModal({
    title: isAdmin() ? "Add an enquiry" : "Add a walk-in or phone enquiry", submitLabel: "Save",
    fields: `<div class="row">${field("Parent / caller name", `<input name="name" required maxlength="80">`)}${field("Contact number", `<input name="phone" type="tel" inputmode="tel" required maxlength="16" placeholder="+91">`)}</div>
      <div class="row">${field("Class", sel("interest", ["Class 7 · Kerala State", "Class 7 · CBSE", "Class 8 · Kerala State", "Class 8 · CBSE", "Class 9 · Kerala State", "Class 9 · CBSE", "Class 10 · Kerala State", "Class 10 · CBSE", "Plus One · Kerala State · Science", "Plus One · Kerala State · Commerce", "Plus One · CBSE · Science", "Plus One · CBSE · Commerce", "Plus Two · Kerala State · Science", "Plus Two · Kerala State · Commerce", "Plus Two · CBSE · Science", "Plus Two · CBSE · Commerce", "Help me choose"]))}${field("Source", sel("source", ["Walk-in", "Phone call", "WhatsApp", "Instagram", "Referral", "School visit", "Website enquiry form"]))}</div>
      <div class="row">${field("Student name (optional)", `<input name="studentName" maxlength="80">`)}${field("Email (optional)", `<input name="email" type="email" maxlength="120">`)}</div>
      ${field("Notes (optional)", `<textarea name="question" maxlength="500"></textarea>`)}`,
    submit(d) { D.addLead(d); toast("Enquiry saved."); after?.(); }
  });
}
/* the yellow line at the top of the public website */
export function siteModal(after) {
  const s = D.db.site || {};
  formModal({
    title: "Website announcement", submitLabel: "Show on the website",
    note: "Everyone who opens the Smart Up website sees this line at the top, with a link to the enquiry form.",
    fields: `${field("Announcement", `<input name="text" maxlength="140" required value="${esc(s.text || "")}">`, "One sentence, up to 140 letters.")}<p class="muted">Or start from one of these</p><div class="sitec__s">${["Admissions for 2027–28 are open.", "The office is closed for the holidays and opens again on Monday."].map(t => `<button type="button" class="btn btn--sm btn--ghost" data-t="${esc(t)}">${esc(t)}</button>`).join("")}</div>`,
    onMount(m) { $$("[data-t]", m).forEach(b => b.onclick = () => { const i = $("[name=text]", m); i.value = b.dataset.t; i.focus(); }); },
    submit(d) { D.setSite({ text: d.text, on: true }); toast("The website now shows your announcement."); after?.(); }
  });
}
export function siteCard() {
  const s = D.db.site || {};
  return card("Website announcement", `<div class="sitec">${s.on ? `<p class="sitec__t">${esc(s.text)}</p><small>Showing since ${fmtStamp(s.at)}, by ${esc(who(s.by))}</small>` : `<p class="muted">Nothing is showing at the top of the website.</p>`}<div class="sitec__s"><button class="btn btn--sm btn--soft" data-site>${s.on ? "Change" : "Write one"}</button>${s.on ? `<button class="btn btn--sm btn--ghost" data-siteoff>Take it down</button>` : ""}<a class="btn btn--sm btn--ghost" href="../" target="_blank" rel="noopener noreferrer">Open the website</a></div></div>`);
}
export function wireSite(el, after) {
  $("[data-site]", el).onclick = () => siteModal(after);
  const off = $("[data-siteoff]", el);
  if (off) off.onclick = () => { D.setSite({ text: D.db.site.text, on: false }); toast("Taken down from the website."); after(); };
}
export function openLead(id, after, justCalled = false) {
  const l = D.db.leads.find(x => x.id === id);
  if (!l) return;
  const admin = isAdmin();
  const canWork = admin || (l.shared && (!l.claimedBy || l.claimedBy === D.me.ref));
  const handler = l.claimedBy ? D.staff(l.claimedBy) : null;
  const wa = tel(l.phone).replace(/^\+/, "");
  modal({
    title: l.name, kicker: `${l.source} · received ${fmtStamp(l.at)}`, wide: true,
    body: `${l.returned ? `<div class="errbox"><span class="errbox__i">${icon("flagx")}</span><div><b>${esc(D.staff(l.returned.by)?.name || "Marketing")} reported an error</b><p>“${esc(l.returned.reason)}”</p><small>${admin ? "Send it back to marketing if it is a real enquiry, or delete it." : "An admin will decide."}</small></div></div>` : ""}
    ${l.ai ? `<div class="aisug aisug--${l.ai.customer ? "marketing" : "admin"}" style="margin-bottom:12px"><span class="aisug__i">${icon("spark")}</span><span class="aisug__t"><b>Smart Up AI · ${l.ai.customer ? `${esc(TEMP[l.ai.temp][0])} lead, ${l.ai.score}/100` : "probably not an admission enquiry"}</b><small>${esc([...(l.ai.why || []), l.ai.tip].filter(Boolean).join(" · "))}</small></span></div>` : ""}
    <div class="lead__top">${leadPill(l)} ${l.shared ? pill(l.sharedBy === "ai" ? "Sent to marketing by AI" : "With marketing", "brand") : pill("Not shared yet", "")} ${handler ? `<span class="muted small">Handled by <b>${esc(handler.name)}</b>${l.calls ? ` · ${l.calls} call${l.calls > 1 ? "s" : ""}` : ""}</span>` : ""}</div>
    <div class="btns" style="margin:12px 0"><a class="btn btn--primary" href="tel:${esc(tel(l.phone))}">${icon("phone")} Call ${esc(l.phone)}</a><a class="btn btn--ghost" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener noreferrer">${icon("chat")} WhatsApp</a>
      ${!admin && l.shared && !l.claimedBy ? `<button class="btn btn--ghost" data-claim>${icon("user")} I'll handle this</button>` : ""}${!admin && l.claimedBy === D.me.ref && l.status !== "completed" ? `<button class="btn btn--ghost" data-release>Return to team pool</button>` : ""}
      ${admin && !l.shared ? `<button class="btn btn--ghost" data-share1>${icon("send")} Send to marketing</button>` : ""}${!admin && l.shared && l.status !== "completed" ? `<button class="btn btn--ghost" data-lerr>${icon("flagx")} Report an error</button>` : ""}</div>
    <div class="grid g2">
      <div>${card("Details", `<dl class="kv"><dt>Contact</dt><dd><b>${esc(l.phone)}</b></dd>${l.email ? `<dt>Email</dt><dd>${esc(l.email)}</dd>` : ""}<dt>Class</dt><dd>${esc(l.interest || "—")}</dd>${l.studentName ? `<dt>Student</dt><dd>${esc(l.studentName)}</dd>` : ""}${l.school ? `<dt>School</dt><dd>${esc(l.school)}</dd>` : ""}${l.question ? `<dt>Question</dt><dd>${esc(l.question)}</dd>` : ""}</dl>`)}
      ${canWork && l.status !== "completed" || admin ? card("Record the outcome", `<form class="form" id="lo">
        <div class="seg seg--3" role="radiogroup" aria-label="Status">${Object.entries(D.LEAD_STATUS).map(([k, v]) => `<label class="chk chk--${k}"><input type="radio" name="status" value="${k}" ${l.status === k ? "checked" : ""}> ${v}</label>`).join("")}</div>
        <label class="chk" style="margin-top:10px"><input type="checkbox" name="called" ${justCalled || !admin ? "checked" : ""}><span>I called this number now</span></label>
        <label class="fld"><span class="fld__l">Remarks <b class="req" data-req>* required for Pending</b></span><textarea name="remark" maxlength="500" placeholder="e.g. No answer — call back after 6 PM / Demo class booked for Saturday"></textarea></label>
        <p class="form__err" role="alert" hidden></p>
        <button class="btn btn--primary" style="width:100%">${icon("check")} Save outcome</button></form>`) : card("Outcome", `<p class="muted">${l.status === "completed" ? "This enquiry is completed." : `${esc(handler?.name || "Another team member")} is handling this enquiry.`}</p>`)}</div>
      <div>${card("History", timeline(l.history))}${admin ? `<button class="btn btn--ghost btn--sm" data-edl style="margin-top:10px">${icon("edit")} Edit details</button> <button class="btn btn--ghost btn--sm" data-del style="margin-top:10px;color:var(--bad)">${icon("trash")} Delete enquiry</button>` : ""}</div>
    </div>`,
    onMount(m, close) {
      const done = msg => { toast(msg); close(); after?.(); };
      const f = $("#lo", m);
      if (f) {
        const sync = () => { const p = $("[name=status]:checked", f)?.value === "pending"; $("[data-req]", f).hidden = !p; f.remark.required = p; };
        $$("[name=status]", f).forEach(r => r.onchange = sync); sync();
        f.onsubmit = e => {
          e.preventDefault();
          const err = $(".form__err", f);
          try { D.updateLead(l.id, { status: $("[name=status]:checked", f)?.value, remark: f.remark.value, called: f.called.checked }); done("Saved — the team and admins can see it now."); }
          catch (ex) { err.textContent = ex.message; err.hidden = false; f.remark.focus(); }
        };
      }
      $("[data-edl]", m) && ($("[data-edl]", m).onclick = () => { close(); edit("leads", l.id, after); });
      $("[data-claim]", m) && ($("[data-claim]", m).onclick = () => { try { D.claimLead(l.id); done("It's yours — call when ready."); } catch (ex) { toast(ex.message, "err"); } });
      $("[data-release]", m) && ($("[data-release]", m).onclick = () => { D.releaseLead(l.id); done("Returned to the team pool."); });
      $("[data-share1]", m) && ($("[data-share1]", m).onclick = () => { D.shareLeads([l.id]); done("Sent to the marketing team."); });
      $("[data-lerr]", m) && ($("[data-lerr]", m).onclick = () => { close(); formModal({ title: "Report an error", kicker: l.name, submitLabel: "Send back to admin", note: "Use this when an enquiry isn't a real admission lead or shouldn't be with marketing. An admin decides what happens next.", fields: field("What's wrong?", `<textarea name="reason" required maxlength="300" placeholder="e.g. This is a job application, not a parent"></textarea>`), submit(d) { D.reportLeadError(l.id, d.reason); toast("Sent back to the admins."); after?.(); } }); });
      $("[data-del]", m) && ($("[data-del]", m).onclick = async () => { if (await confirm1("Delete this enquiry?", `${esc(l.name)} · ${esc(l.phone)} will be removed.`, "Delete", true)) { D.deleteLead(l.id); done("Deleted."); } });
    }
  });
}

/* =====================================================================
   TEAM REQUESTS — IT support tickets, finance and marketing requests
   ===================================================================== */
const TEAM_ICON = { it: "tool", finance: "rupee", marketing: "megaphone" };
const myTeam = () => (D.REQ_DEPTS[D.deptOf()] ? D.deptOf() : null);
const canWork = t => !isAdmin() && myTeam() === D.tdept(t);
export function ticketPill(t) {
  if (t.status !== "done" && D.ticketOverdue(t)) return pill("Escalated · 3+ days", "urgent");
  return pill(D.TICKET_STATUS[t.status], t.status === "done" ? "ok" : t.status === "progress" ? "info" : "warn");
}
export function ticketRow(t) {
  const team = D.tdept(t), work = canWork(t);
  return `<li class="lead ${t.status !== "done" && D.ticketOverdue(t) ? "is-urgent" : ""}">
    <div class="lead__main"><b>${t.priority === "urgent" ? pill("Urgent", "urgent") + " " : ""}${isAdmin() ? `<span class="aichip aichip--${team}">${icon(TEAM_ICON[team])} ${esc(D.REQ_DEPTS[team])}</span> ` : ""}${esc(t.title)}</b><small>${esc(t.detail.slice(0, 120))}</small>
      <small class="muted">Reported by ${esc(who(t.reporter))} · sent ${ago(t.forwardedAt)}${t.claimedBy ? ` · ${esc(D.staff(t.claimedBy)?.name)}` : ""}</small></div>
    <div class="lead__meta">${ticketPill(t)}<small>${t.status === "done" ? (team === "it" ? "Fixed " : "Done ") + ago(t.doneAt) : t.claimedBy ? "Being worked on" : `Waiting for ${esc(D.REQ_DEPTS[team])}`}</small></div>
    <div class="lead__act">${work && t.status === "open" ? `<button class="btn btn--ghost btn--sm" data-pick="${t.id}">Pick up</button>` : ""}${work && t.status !== "done" ? `<button class="btn btn--primary btn--sm" data-done="${t.id}">${icon("check")} Complete</button>` : ""}<button class="btn btn--ghost btn--sm" data-tk="${t.id}">Open</button></div></li>`;
}
const VIEW_TEXT = {
  it: ["IT tickets", "Problems sent by the admin. Pick one up, fix it and mark it completed — tickets are either in progress or completed, never pending."],
  finance: ["Finance requests", "Payslip corrections, reimbursements, refunds and other money matters the admin sent you. Pick one up and complete it with a note."],
  marketing: ["Team requests", "Posters, campaigns, admission call-backs and other jobs the admin sent the marketing team. Pick one up and complete it with a note."]
};
export function ticketsView(el, params, ctx) {
  const admin = isAdmin();
  const team = admin ? (D.REQ_DEPTS[params.dept] ? params.dept : "") : myTeam();
  let tab = params.tab || "active";
  const all = D.ticketsForMe(team || undefined);
  const act = all.filter(t => t.status !== "done"), done = all.filter(t => t.status === "done");
  const esc8 = act.filter(D.ticketOverdue);
  const list = (tab === "active" ? act : done).slice().sort((a, b) => tab === "active" ? (D.ticketOverdue(b) - D.ticketOverdue(a)) || ((b.priority === "urgent") - (a.priority === "urgent")) || a.forwardedAt - b.forwardedAt : b.doneAt - a.doneAt);
  const [ttl, sub] = admin ? ["Team requests", "Everything you've sent to IT support, Finance and Marketing. Smart Up AI suggests the team for each staff request; anything not completed in 3 days comes back to you as urgent."] : VIEW_TEXT[team] || VIEW_TEXT.it;
  const count = d => D.ticketsForMe(d).filter(t => t.status !== "done").length;
  el.innerHTML = `${head(ttl, sub, admin ? `<button class="btn btn--primary" data-new>${icon("plus")} New request</button>` : "")}
  ${admin ? `<div class="chips" role="group" aria-label="Team">${[["", "All teams", D.ticketsForMe().filter(t => t.status !== "done").length], ...Object.entries(D.REQ_DEPTS).map(([k, v]) => [k, v, count(k)])].map(([k, v, n]) => `<button type="button" class="chip ${team === k ? "is-on" : ""}" data-team="${k}">${k ? icon(TEAM_ICON[k]) : ""} ${esc(v)} <b>${n}</b></button>`).join("")}</div>` : ""}
  <div class="stats">${stat("Open", act.filter(t => t.status === "open").length, "Not picked up yet", "warn", "inbox")}${stat("In progress", act.filter(t => t.status === "progress").length, "Being worked on", "info", team ? TEAM_ICON[team] : "tool")}${stat("Escalated", esc8.length, "Over 3 days — admin alerted", esc8.length ? "bad" : "ok", "flag")}${stat("Completed (30 days)", done.filter(t => t.doneAt > Date.now() - 30 * 864e5).length, done.length ? `avg ${Math.round(done.reduce((a, t) => a + (t.doneAt - t.forwardedAt), 0) / done.length / 3600e3)} h to finish` : "", "ok", "check")}</div>
  ${tabs([["active", "Active", act.length], ["done", "Completed", done.length]], tab)}
  ${card("", list.length ? `<ul class="leads">${list.map(ticketRow).join("")}</ul>` : empty(tab === "active" ? "Nothing open. All caught up." : "Nothing completed yet.", team ? TEAM_ICON[team] : "tool"))}`;
  const re = () => ticketsView(el, { tab, dept: team }, ctx);
  $$("[data-tab]", el).forEach(x => x.onclick = () => { tab = x.dataset.tab; re(); });
  $$("[data-team]", el).forEach(x => x.onclick = () => ticketsView(el, { tab, dept: x.dataset.team }, ctx));
  $$("[data-tk]", el).forEach(b => b.onclick = () => openTicket(b.dataset.tk, re));
  $$("[data-pick]", el).forEach(b => b.onclick = () => { try { D.claimTicket(b.dataset.pick); toast("Picked up — it's yours."); re(); } catch (e) { toast(e.message, "err"); } });
  $$("[data-done]", el).forEach(b => b.onclick = () => completeModal(b.dataset.done, re));
  $("[data-new]", el) && ($("[data-new]", el).onclick = () => forwardModal({ dept: team || "it" }, re));
}
/** Send a request to a team. pre: { dept, title, detail, priority, threadId, ai } */
export function forwardModal(pre, after) {
  const ai = pre.ai;
  formModal({
    title: "Send to a team", kicker: pre.threadId ? "From a staff request" : "New request", submitLabel: "Send",
    note: "Everyone in that team is notified. If it isn't completed within 3 days it comes back to the admins as urgent.",
    fields: `${ai && D.REQ_DEPTS[ai.dept] ? `<p class="aisug aisug--${ai.dept}" style="margin:0 0 12px"><span class="aisug__i">${icon("spark")}</span><span class="aisug__t"><b>Smart Up AI suggests ${esc(D.REQ_DEPTS[ai.dept])}</b><small>${esc(explainAi(ai))}</small></span></p>` : ""}
      <div class="fld"><span class="fld__l">Team</span><div class="seg seg--3" role="radiogroup" aria-label="Team">${Object.entries(D.REQ_DEPTS).map(([k, v]) => `<label class="chk"><input type="radio" name="dept" value="${k}" ${(pre.dept || ai?.dept || "it") === k ? "checked" : ""}> ${esc(v)}${ai?.dept === k ? " ✦" : ""}</label>`).join("")}</div></div>
      ${field("Title", `<input name="title" required maxlength="140" value="${esc(pre.title || "")}" placeholder="e.g. Projector in Room 2 not working">`)}${field("Details", `<textarea name="detail" maxlength="1500">${esc(pre.detail || "")}</textarea>`)}${field("Priority", sel("priority", [["normal", "Normal"], ["urgent", "Urgent"]], pre.priority || "normal"))}`,
    submit(d) { const t = D.forwardToDept({ ...d, threadId: pre.threadId || null, ai: ai || null }); toast(`Sent to ${D.REQ_DEPTS[t.dept]}.`); after?.(); }
  });
}
const explainAi = c => `${Math.round(c.confidence * 100)}% sure${c.reasons?.length ? ` — mentions ${c.reasons.slice(0, 3).join(", ")}` : ""}${c.urgent ? " · sounds urgent" : ""}`;
/** "Report an error": this request isn't for my team (AI or admin sent it to the wrong place) → back to the admins. */
export function errorModal(t, after) {
  formModal({
    title: "Report an error", kicker: t.title, submitLabel: "Send back to admin",
    note: "The request leaves your list and an admin decides where it should go. Smart Up AI learns from these reports.",
    fields: `<div class="chips" style="margin-bottom:10px">${["This belongs to another team", "Not a real request / duplicate", "Needs an admin decision"].map(x => `<button type="button" class="chip" data-q="${esc(x)}">${esc(x)}</button>`).join("")}</div>${field("What's wrong?", `<textarea name="reason" required maxlength="400" placeholder="e.g. This is a reimbursement — Finance should handle it"></textarea>`)}`,
    onMount(m) { $$("[data-q]", m).forEach(b => b.onclick = () => { const ta = $("[name=reason]", m); ta.value = b.dataset.q + (ta.value ? " — " + ta.value : ""); ta.focus(); }); },
    submit(d) { D.reportError(t.id, d.reason); toast("Sent back to the admins."); after?.(); }
  });
}
export function completeModal(id, after) {
  const t = D.db.tickets.find(x => x.id === id), it = D.tdept(t) === "it";
  formModal({
    title: "Mark as completed", kicker: t.title, submitLabel: "Complete",
    note: "The person who raised it and the admins are told it's done.",
    fields: field(it ? "What was done to fix it? *" : "What was done? *", `<textarea name="resolution" required maxlength="800" placeholder="${it ? "e.g. Replaced the HDMI cable and updated the display driver. Tested with the projector." : D.tdept(t) === "finance" ? "e.g. Loss of pay reversed — ₹1,400 added to the December payslip." : "e.g. Poster posted on Instagram and WhatsApp status; message sent to 42 old enquiries."}"></textarea>`),
    submit(d) { D.completeTicket(id, d.resolution); toast("Completed — reporter and admins notified."); after?.(); }
  });
}
export function openTicket(id, after) {
  const t = D.db.tickets.find(x => x.id === id);
  const work = canWork(t), team = D.REQ_DEPTS[D.tdept(t)];
  modal({
    title: t.title, kicker: `${team} · ${D.TICKET_STATUS[t.status]} · raised ${fmtStamp(t.at)}`, wide: true,
    body: `${t.status === "returned" ? `<div class="errbox"><span class="errbox__i">${icon("flagx")}</span><div><b>${esc(D.nameOf(t.returned.by))} reported an error</b><p>“${esc(t.returned.reason)}”</p>${isAdmin() ? `<small>Choose the right team, or complete it yourself.</small><div class="btns" style="margin-top:8px">${Object.entries(D.REQ_DEPTS).map(([k, v]) => `<button class="btn btn--${k === D.tdept(t) ? "ghost" : "primary"} btn--sm" data-rr="${k}">${icon(TEAM_ICON[k] || "send")} Send to ${esc(v)}</button>`).join("")}<button class="btn btn--ghost btn--sm" data-done>${icon("check")} Complete it myself</button></div>` : `<small>An admin will decide where it goes.</small>`}</div></div>` : ""}<div class="lead__top">${t.priority === "urgent" ? pill("Urgent", "urgent") : ""} ${ticketPill(t)} ${t.claimedBy ? `<span class="muted small">Assigned to <b>${esc(D.staff(t.claimedBy)?.name)}</b></span>` : ""}</div>
    <div class="grid g2" style="margin-top:12px"><div>${card("Request", `<p>${esc(t.detail || "—")}</p>${isAdmin() ? `<button class="btn btn--ghost btn--sm" data-edt style="margin-top:10px">${icon("edit")} Edit</button>` : ""}<dl class="kv" style="margin-top:10px"><dt>Raised by</dt><dd>${esc(who(t.reporter))}</dd><dt>Sent to ${esc(team)}</dt><dd>${fmtStamp(t.forwardedAt)} by ${t.forwardedBy === "ai" ? "Smart Up AI (automatic)" : esc(D.admin(t.forwardedBy)?.name || "admin")}</dd>${t.ai ? `<dt>Smart Up AI</dt><dd>${t.ai.auto ? "Sent automatically" : "Suggested " + esc(D.REQ_DEPTS[t.ai.dept] || "admin")} (${Math.round(t.ai.confidence * 100)}% sure${t.ai.reasons?.length ? " — " + esc(t.ai.reasons.join(", ")) : ""})${t.ai.auto ? "" : t.ai.followed ? " · followed" : " · admin chose another team"}</dd>` : ""}${t.resolution ? `<dt>Result</dt><dd>${esc(t.resolution)}</dd>` : ""}</dl>`)}
      ${work && !["done", "returned"].includes(t.status) ? card("Add an update", `<form class="form" id="tn"><textarea name="remark" maxlength="500" placeholder="e.g. Part ordered, arriving tomorrow" required></textarea><p class="form__err" hidden></p><div class="btns" style="margin-top:8px">${t.status === "open" ? `<button type="button" class="btn btn--ghost" data-pick>Pick up</button>` : ""}<button class="btn btn--ghost">Save update</button><button type="button" class="btn btn--primary" data-done>${icon("check")} Complete</button></div></form><div class="errhint"><span>Not for ${esc(team)}?</span><button type="button" class="btn btn--ghost btn--sm" data-err>${icon("flagx")} Report an error</button></div>`) : ""}</div>
      <div>${card("History", timeline(t.history))}</div></div>`,
    onMount(m, close) {
      $("[data-edt]", m) && ($("[data-edt]", m).onclick = () => { close(); edit("tickets", t.id, after); });
      const f = $("#tn", m);
      f && (f.onsubmit = e => { e.preventDefault(); try { D.noteTicket(t.id, f.remark.value); toast("Update saved."); close(); after?.(); } catch (ex) { const er = $(".form__err", f); er.textContent = ex.message; er.hidden = false; } });
      $("[data-pick]", m) && ($("[data-pick]", m).onclick = () => { D.claimTicket(t.id); toast("Picked up."); close(); after?.(); });
      $$("[data-done]", m).forEach(b => b.onclick = () => { close(); completeModal(t.id, after); });
      $$("[data-rr]", m).forEach(b => b.onclick = () => { try { D.rerouteTicket(t.id, b.dataset.rr, "After an error report"); toast(`Sent to ${D.REQ_DEPTS[b.dataset.rr]}.`); close(); after?.(); } catch (ex) { toast(ex.message, "err"); } });
      $("[data-err]", m) && ($("[data-err]", m).onclick = () => { close(); errorModal(t, after); });
    }
  });
}

/* =====================================================================
   FINANCE: profit & loss, payroll
   ===================================================================== */
const k = v => (Math.abs(v) >= 100000 ? (v / 100000).toFixed(1) + "L" : Math.round(v / 1000) + "k");
function pairCols(rows) {
  const M = Math.max(1, ...rows.flatMap(r => [r.income, r.expense]));
  return `<div class="pcols">${rows.map(r => `<div class="pcol" title="${esc(fmtMonth(r.month + "-01"))}: income ${money(r.income)}, spending ${money(r.expense)}"><div class="pcol__bars"><span class="pcol__in" style="--p:${(r.income / M) * 100}%"></span><span class="pcol__out" style="--p:${(r.expense / M) * 100}%"></span></div><b class="${r.net >= 0 ? "ok" : "bad"}">${r.net >= 0 ? "+" : "−"}₹${k(Math.abs(r.net))}</b><span>${fmtMonth(r.month + "-01").slice(0, 3)}</span></div>`).join("")}</div><div class="legend"><span><i class="t-ok"></i>Income (fees + other income)</span><span><i class="t-bad"></i>Spending (salaries + costs)</span></div>`;
}
export function plView(el, { title = "Profit & loss", actions = "" } = {}) {
  const pl = D.profitLoss();
  const cur = pl.at(-1) || { income: 0, expense: 0, net: 0, salaries: 0, costs: 0, byCat: {} };
  const ytd = pl.reduce((a, r) => ({ income: a.income + r.income, salaries: a.salaries + r.salaries, costs: a.costs + r.costs, net: a.net + r.net }), { income: 0, salaries: 0, costs: 0, net: 0 });
  const due = D.db.invoices.filter(i => i.status === "unpaid" || i.status === "pending").reduce((a, i) => a + i.total, 0);
  const cats = {}; pl.forEach(r => Object.entries(r.byCat).forEach(([c, v]) => (cats[c] = (cats[c] || 0) + v)));
  cats["Salaries"] = ytd.salaries;
  const catRows = Object.entries(cats).sort((a, b) => b[1] - a[1]);
  const totalSpend = ytd.salaries + ytd.costs || 1;
  const expected = cur.salaries ? 0 : D.db.payslips.filter(p => p.month === monthKey(today())).reduce((a, p) => a + p.basic + p.allowance + p.bonus, 0) || D.db.staff.filter(s => s.status === "active").reduce((a, s) => a + s.base + s.allowance, 0);
  const net = cur.net - expected;
  el.innerHTML = `${head(title, `Academic year ${esc(D.db.settings.year.label)} · income is fee payments approved by Finance plus other income finance records; spending is approved salaries plus running costs`, actions)}
  <div class="stats">
    ${stat("Income this month", money(cur.income), fmtMonth(today()), "ok", "rupee")}
    ${stat("Spending this month", money(cur.costs + (cur.salaries || expected)), `${money(cur.salaries || expected)} salaries${expected ? " still to pay" : ""}, ${money(cur.costs)} costs`, "warn", "wallet")}
    ${stat(expected ? (net >= 0 ? "Expected profit this month" : "Expected loss this month") : net >= 0 ? "Profit this month" : "Loss this month", money(Math.abs(net)), expected ? "After this month's salaries" : "", net >= 0 ? "ok" : "bad", "trend")}
    ${stat("Year to date", `${ytd.net >= 0 ? "" : "−"}${money(Math.abs(ytd.net))}`, `${money(ytd.income)} in · ${money(ytd.salaries + ytd.costs)} out · margin ${ytd.income ? Math.round((ytd.net / ytd.income) * 100) : 0}%`, ytd.net >= 0 ? "ok" : "bad", "chart")}
    ${stat("Fees still due", money(due), `${D.db.invoices.filter(i => i.status === "unpaid" && i.due < today()).length} overdue invoices`, "info", "receipt")}
  </div>
  <div class="grid g-main">${card("Income vs spending by month", pairCols(expected ? pl.slice(0, -1).concat({ ...cur, expense: cur.expense + expected, net }) : pl))}${card("Where the money goes (year)", hbars(catRows.map(([c, v]) => ({ label: c, value: (v / totalSpend) * 100, note: money(v), tone: c === "Salaries" ? "brand" : "warn" }))))}</div>
  ${card("Monthly statement", table([
    { l: "Month", r: r => `<b>${fmtMonth(r.month + "-01")}</b>` }, { l: "Income", cls: "r", r: r => money(r.income) }, { l: "Salaries", cls: "r", r: r => r === cur && expected ? `<span class="pill pill--warn">Not paid yet</span>` : money(r.salaries) }, { l: "Running costs", cls: "r", r: r => money(r.costs) },
    { l: "Profit / loss", cls: "r", r: r => `<b style="color:var(--${r.net >= 0 ? "ok" : "bad"})">${r.net >= 0 ? "" : "−"}${money(Math.abs(r.net))}</b>` }
  ], pl.slice().reverse(), { csv: "profit-and-loss" }))}`;
  wireTables(el);
}
export function slipModal(p, after) {
  const s = D.staff(p.staffId);
  const admin = isAdmin();
  modal({
    title: `${s.name} · ${fmtMonth(p.month + "-01")}`, kicker: `${D.DEPTS[s.dept || "teaching"]} · ${s.designation}`,
    body: `<table class="tbl tbl--dense"><tbody>
      <tr><td>Basic</td><td class="r">${money(p.basic)}</td><td>Provident fund</td><td class="r">${money(p.pf)}</td></tr>
      <tr><td>Allowance</td><td class="r">${money(p.allowance)}</td><td>Professional tax</td><td class="r">${money(p.pt)}</td></tr>
      <tr><td>Bonus</td><td class="r">${money(p.bonus)}</td><td>Loss of pay</td><td class="r">${money(p.lop)}</td></tr>
      <tr><td><b>Gross</b></td><td class="r"><b>${money(p.basic + p.allowance + p.bonus)}</b></td><td><b>Net pay</b></td><td class="r"><b>${money(p.net)}</b></td></tr></tbody></table>
      ${p.note ? `<p class="note" style="margin-top:10px">${esc(p.note)}</p>` : ""}${p.rejectNote ? `<p class="note note--warn" style="margin-top:10px">Sent back: ${esc(p.rejectNote)}</p>` : ""}
      <p class="muted small" style="margin-top:10px">Prepared by ${esc(D.staff(p.preparedBy)?.name || "finance")}${p.submittedAt ? ` · sent ${fmtStamp(p.submittedAt)}` : ""}${p.approvedAt ? ` · approved by ${esc(D.admin(p.approvedBy)?.name)} ${fmtStamp(p.approvedAt)}` : ""}</p>`,
    foot: admin && p.status === "submitted" ? `<button class="btn btn--ghost" data-ep>${icon("edit")} Edit</button><button class="btn btn--ghost" data-back>Send back</button><button class="btn btn--primary" data-ok>${icon("check")} Approve & send</button>` : `<button class="btn btn--ghost" data-close>Close</button>${p.status === "paid" ? `<button class="btn btn--primary" data-print>${icon("print")} Print</button>` : ""}`,
    onMount(m, close) {
      $("[data-ok]", m) && ($("[data-ok]", m).onclick = () => { D.approvePayslips([p.id]); toast(`Approved — ${s.name} can see the payslip now.`); close(); after?.(); });
      $("[data-ep]", m) && ($("[data-ep]", m).onclick = () => { close(); edit("payslips", p.id, after); });
      $("[data-back]", m) && ($("[data-back]", m).onclick = () => { close(); sendBack(p, after); });
      $("[data-print]", m) && ($("[data-print]", m).onclick = () => payslipDoc(p));
    }
  });
}
function sendBack(p, after) {
  formModal({ title: "Send payslip back to finance", kicker: D.staff(p.staffId).name, submitLabel: "Send back", fields: field("What needs correcting? *", `<input name="note" required maxlength="200" placeholder="e.g. Add Onam bonus ₹3,000">`), submit(d) { D.rejectPayslip(p.id, d.note); toast("Sent back to finance."); after?.(); } });
}
const slipCols = (withAct) => [
  { l: "Staff", r: p => { const s = D.staff(p.staffId); return `<div class="person">${avatarImg(s, 30)}<div><b>${esc(s?.name)}</b><small>${esc(D.DEPTS[s?.dept || "teaching"])} · ${esc(s?.designation)}</small></div></div>`; } },
  { l: "Gross", cls: "r", r: p => money(p.basic + p.allowance + p.bonus) },
  { l: "Deductions", cls: "r", r: p => money(p.pf + p.pt + p.lop) },
  { l: "Net pay", cls: "r", r: p => `<b>${money(p.net)}</b>` },
  { l: "Status", r: p => pill(D.PAYSLIP_STATUS[p.status], { draft: "", submitted: "warn", rejected: "bad", paid: "ok" }[p.status]) + (p.rejectNote && p.status === "rejected" ? `<br><small class="muted">${esc(p.rejectNote)}</small>` : "") },
  { l: "", r: p => withAct(p) }
];
/** Admin: special place for payslip approvals. */
export function payrollApprovals(el, params, ctx) {
  const sub = D.db.payslips.filter(p => p.status === "submitted");
  const months = [...new Set(sub.map(p => p.month))].sort();
  const month = params.m && months.includes(params.m) ? params.m : months[0];
  const list = month ? sub.filter(p => p.month === month) : [];
  const paidMonths = [...new Set(D.db.payslips.filter(p => p.status === "paid").map(p => p.month))].sort().reverse();
  el.innerHTML = `${head("Payslip approvals", "Finance prepares every payslip and sends them here. Check each one, or approve them all in one click — staff see their payslip immediately.")}
  ${month ? `<div class="card card--accent"><div class="card__h"><div><h3>${icon("briefcase")} ${fmtMonth(month + "-01")} payroll</h3><p class="card__sub">${list.length} payslips · total net ${money(list.reduce((a, p) => a + p.net, 0))} · sent by ${esc(D.staff(list[0].submittedBy)?.name || "finance")} ${ago(list[0].submittedAt)}</p></div>
      <button class="btn btn--primary" data-all>${icon("check")} Approve all ${list.length} & send to staff</button></div>
      <div class="card__b">${months.length > 1 ? `<div class="btns" style="margin-bottom:10px">${months.map(m => `<a class="btn btn--sm ${m === month ? "btn--primary" : "btn--ghost"}" href="#/payroll?m=${m}">${fmtMonth(m + "-01")}</a>`).join("")}</div>` : ""}
      ${table(slipCols(p => `<span class="btns"><button class="btn btn--ghost btn--sm" data-view="${p.id}">${icon("eye")} Check</button><button class="btn btn--primary btn--sm" data-ok="${p.id}">Approve</button></span>`), list, { searchable: true })}</div></div>`
    : card("", empty("No payslips waiting. When finance sends the month's payroll it appears here.", "check"))}
  ${card("Paid months", paidMonths.length ? table([{ l: "Month", r: m => `<b>${fmtMonth(m + "-01")}</b>` }, { l: "Payslips", cls: "r", r: m => D.db.payslips.filter(p => p.month === m && p.status === "paid").length }, { l: "Total net pay", cls: "r", r: m => money(D.db.payslips.filter(p => p.month === m && p.status === "paid").reduce((a, p) => a + p.net, 0)) }], paidMonths, { dense: true }) : empty("None yet."))}`;
  const re = () => payrollApprovals(el, { m: month }, ctx);
  $$("[data-view]", el).forEach(b => b.onclick = () => slipModal(D.db.payslips.find(p => p.id === b.dataset.view), re));
  $$("[data-ok]", el).forEach(b => b.onclick = () => { D.approvePayslips([b.dataset.ok]); toast("Approved and sent."); re(); });
  $("[data-all]", el) && ($("[data-all]", el).onclick = async () => {
    if (!(await confirm1(`Approve all ${list.length} payslips?`, `Total net pay <b>${money(list.reduce((a, p) => a + p.net, 0))}</b> for ${fmtMonth(month + "-01")}. Every staff member gets their payslip straight away.`, "Approve all & send"))) return;
    const n = D.approvePayslips(list.map(p => p.id)); toast(`${n} payslips approved and sent to staff.`); re();
  });
  wireTables(el);
}
/** Finance: prepare, edit and send the month's payroll. */
export function payrollPrepare(el, params, ctx) {
  const month = params.m || monthKey(today());
  const list = D.payslipsFor(month).sort((a, b) => (D.staff(a.staffId)?.name || "").localeCompare(D.staff(b.staffId)?.name || ""));
  const drafts = list.filter(p => ["draft", "rejected"].includes(p.status));
  const missing = D.db.staff.filter(s => s.status !== "disabled" && !list.some(p => p.staffId === s.id));
  const months = []; for (let m = monthKey(today()); m >= monthKey(D.db.settings.year.start); m = monthKey(addMonths(m + "-01", -1))) months.push(m);
  el.innerHTML = `${head("Payroll", "Prepare every staff member's payslip, then send them all to the admins in one click. Staff see their payslip only after an admin approves it.",
    `<label class="fld" style="margin:0">${sel("m", months.map(m => [m, fmtMonth(m + "-01")]), month)}</label>`)}
  <div class="stats">${stat("Staff", list.length + missing.length, `${missing.length} without a payslip`, "", "users")}${stat("Drafts", drafts.length, drafts.some(p => p.status === "rejected") ? `${drafts.filter(p => p.status === "rejected").length} sent back by admin` : "Editable", drafts.some(p => p.status === "rejected") ? "bad" : "", "edit")}${stat("Waiting for admin", list.filter(p => p.status === "submitted").length, "Approval pending", "warn", "shield")}${stat("Paid", list.filter(p => p.status === "paid").length, money(list.filter(p => p.status === "paid").reduce((a, p) => a + p.net, 0)), "ok", "check")}</div>
  ${missing.length ? `<div class="card card--accent"><div class="card__b btns"><span style="flex:1"><b>${missing.length} staff</b> have no payslip for ${fmtMonth(month + "-01")} yet.</span><button class="btn btn--primary" data-prep>${icon("plus")} Prepare payslips</button></div></div>` : ""}
  ${card(`Payslips · ${fmtMonth(month + "-01")}`, table(slipCols(p => ["draft", "rejected"].includes(p.status) ? `<button class="btn btn--ghost btn--sm" data-edit="${p.id}">${icon("edit")} Edit</button>` : `<button class="btn btn--ghost btn--sm" data-view="${p.id}">${icon("eye")} View</button>`), list, { searchable: true, csv: `payroll-${month}`, empty: "No payslips for this month yet." }), { sub: drafts.length ? `Total net of drafts: ${money(drafts.reduce((a, p) => a + p.net, 0))}` : "" })}
  ${drafts.length ? `<div class="sticky-cta"><span><b>${drafts.length} payslip${drafts.length > 1 ? "s" : ""}</b> ready · ${money(drafts.reduce((a, p) => a + p.net, 0))}</span><button class="btn btn--primary" data-send>${icon("send")} Send all for admin approval</button></div>` : ""}`;
  const re = (m = month) => payrollPrepare(el, { m }, ctx);
  $("[name=m]", el).onchange = e => re(e.target.value);
  $("[data-prep]", el) && ($("[data-prep]", el).onclick = () => { const n = D.preparePayroll(month); toast(`${n} draft payslips prepared — check and edit before sending.`); re(); });
  $$("[data-view]", el).forEach(b => b.onclick = () => slipModal(D.db.payslips.find(p => p.id === b.dataset.view), re));
  $$("[data-edit]", el).forEach(b => b.onclick = () => editSlip(D.db.payslips.find(p => p.id === b.dataset.edit), re));
  $("[data-send]", el) && ($("[data-send]", el).onclick = async () => {
    if (!(await confirm1("Send payroll for approval?", `${drafts.length} payslips (net ${money(drafts.reduce((a, p) => a + p.net, 0))}) go to the admins' Payslip approvals. You can't edit them unless an admin sends one back.`, "Send for approval"))) return;
    const n = D.submitPayroll(month); toast(`${n} payslips sent to the admins for approval.`); re();
  });
  wireTables(el);
}
function editSlip(p, after) {
  const s = D.staff(p.staffId);
  formModal({
    title: `Payslip · ${s.name}`, kicker: fmtMonth(p.month + "-01"), submitLabel: "Save draft",
    note: p.rejectNote ? `Admin sent this back: <b>${esc(p.rejectNote)}</b>` : "Net pay is calculated automatically.",
    fields: `<div class="row">${field("Basic (₹)", `<input type="number" name="basic" min="0" value="${p.basic}">`)}${field("Allowance (₹)", `<input type="number" name="allowance" min="0" value="${p.allowance}">`)}${field("Bonus (₹)", `<input type="number" name="bonus" min="0" value="${p.bonus}">`)}</div>
      <div class="row">${field("Provident fund (₹)", `<input type="number" name="pf" min="0" value="${p.pf}">`)}${field("Professional tax (₹)", `<input type="number" name="pt" min="0" value="${p.pt}">`)}${field("Loss of pay (₹)", `<input type="number" name="lop" min="0" value="${p.lop}">`, "Unpaid leave days × daily rate")}</div>
      ${field("Note (optional)", `<input name="note" maxlength="200" value="${esc(p.note || "")}">`)}<p class="netline">Net pay: <b data-net>${money(p.net)}</b></p>`,
    onMount(m) { const f = $("#mf", m); const calc = () => { const v = n => +f[n].value || 0; $("[data-net]", m).textContent = money(Math.max(0, v("basic") + v("allowance") + v("bonus") - v("pf") - v("pt") - v("lop"))); }; f.addEventListener("input", calc); },
    submit(d) { D.updatePayslip(p.id, d); toast("Draft saved."); after?.(); }
  });
}
