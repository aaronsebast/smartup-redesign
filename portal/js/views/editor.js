/* The admin's record editor. One form for every kind of record, described in SCHEMA below, so the
   pencil on any page and the "Edit any record" page open the same thing. Saving goes through
   saveRecord() in db.js, which checks the values and writes old and new into the activity log. */
import * as D from "../db.js";
import { $, $$, esc, fmtDate, fmtMonth, fmtStamp, money, today } from "../util.js";
import { icon, card, empty, pill, status, formModal, modal, field, sel, toast, confirm1 } from "../ui.js";
import { head } from "./shared.js";

const N = r => D.nameOf(r), B = id => D.batch(id)?.short || "No class";
const staffOpts = () => D.db.staff.map(s => [s.id, s.name]);
const ACTIVE = [["active", "Active"], ["disabled", "Disabled"], ["archived", "Archived"]];
const STATE = r => (r.status === "pending" ? [] : [["status", "Status", "select", ACTIVE]]); // a new admission is approved on its own page
/* f: [name, label, type, options or extra, hint]. Types: text, area, date, time, num, select, items, pay, tags */
const SCHEMA = {
  students: { label: "Students", icon: "user", t: r => r.name, s: r => `${B(r.batchId)}, ${r.admNo}`, f: r => [["name", "Name", "text"], ["batchId", "Class", "select", D.db.batches.map(b => [b.id, b.name])], ["admNo", "Admission no.", "text"], ["dob", "Date of birth", "date"], ["school", "School", "text"], ["joined", "Joined", "date"], ...STATE(r)], user: "student" },
  parents: { label: "Parents", icon: "users", t: r => r.name, s: r => `Parent of ${r.studentIds.map(i => D.student(i)?.name).filter(Boolean).join(", ")}`, f: r => [["name", "Name", "text"], ["phone", "Phone", "text"], ["email", "Email", "text"], ...STATE(r)], user: "parent" },
  staff: { label: "Staff", icon: "briefcase", t: r => r.name, s: r => `${r.designation}, ${D.DEPTS[r.dept || "teaching"]}`, f: () => [["name", "Name", "text"], ["designation", "Designation", "text"], ["qual", "Qualification", "text"], ["phone", "Phone", "text"], ["email", "Email", "text"], ["joined", "Joined", "date"], ["base", "Basic pay (₹ a month)", "num"], ["allowance", "Allowance (₹ a month)", "num"], ["status", "Status", "select", ACTIVE]], user: "staff", note: "Department, subjects and classes are under People, Staff, Department and access." },
  admins: { label: "Admins", icon: "shield", t: r => r.name, s: r => r.designation || "Admin", f: () => [["name", "Name", "text"], ["designation", "Designation", "text"], ["phone", "Phone", "text"], ["email", "Email", "text"]], user: "admin" },
  batches: { label: "Classes", icon: "calendar", t: r => r.name, s: r => `${r.room}, ${money(r.fee)} a year`, f: () => [["name", "Name", "text"], ["short", "Short name", "text", "", "Used on the timetable and in lists."], ["room", "Room", "text"], ["fee", "Annual fee (₹)", "num"], ["subjects", "Subjects", "tags", "", "Separate with commas."]] },
  timetable: { label: "Timetable", icon: "clock", t: r => `${r.subject}, ${B(r.batchId)}`, s: r => `${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][r.dow]}, ${r.start} to ${r.end}, ${D.staff(r.staffId)?.name || "no teacher"}`, open: async (r, after) => (await import("./admin.js")).slotModal(r, after) },
  exams: { label: "Exams", icon: "clipboard", t: r => `${r.subject}, ${r.title}`, s: r => `${B(r.batchId)}, ${fmtDate(r.date)}`, list: () => D.db.exams.slice().sort((a, b) => b.date.localeCompare(a.date)), f: r => [["title", "Title", "text"], ["subject", "Subject", "select", [...new Set([r.subject, ...Object.keys(D.batch(r.batchId)?.subjects || {})])]], ["type", "Type", "select", [["unit", "Unit test"], ["term", "Term exam"], ["weekly", "Weekly test"], ["model", "Model exam"]]], ["date", "Date", "date"], ["start", "Starts", "time"], ["max", "Maximum marks", "num"], ["by", "Teacher", "select", [...staffOpts(), ...D.db.admins.map(a => [a.id, a.name])]], ["status", "Status", "select", [["upcoming", "Upcoming"], ["completed", "Marks pending"], ["published", "Published"]]]], note: "If the date changes, the class is told at once." },
  invoices: { label: "Invoices", icon: "receipt", t: r => `${r.no}, ${D.student(r.studentId)?.name || "Former student"}`, s: r => `${r.title}, ${money(r.total)}, due ${fmtDate(r.due)}`, list: () => D.db.invoices.slice().reverse(), f: r => [["no", "Invoice no.", "text"], ["title", "Title", "text"], ["issued", "Issued", "date"], ["due", "Due", "date"], ["items", "Items", "items"], ...(r.payment ? [["payment", "Payment", "pay"]] : []), ["status", "Status", "select", [["unpaid", "Unpaid"], ["pending", "Payment awaiting approval"], ["paid", "Paid"], ["void", "Cancelled"]].filter(([k]) => k === r.status || (r.status !== "pending" && (k === "void" || k === "unpaid")))]], note: "The parent is told if the amount changes. The old amount stays in the activity log." },
  payslips: { label: "Payslips", icon: "briefcase", t: r => `${D.staff(r.staffId)?.name || "Former staff"}, ${fmtMonth(r.month + "-01")}`, s: r => `Net ${money(r.net)}, ${D.PAYSLIP_STATUS[r.status]}`, list: () => D.db.payslips.slice().sort((a, b) => b.month.localeCompare(a.month)), f: () => [["basic", "Basic (₹)", "num"], ["allowance", "Allowance (₹)", "num"], ["bonus", "Bonus (₹)", "num"], ["pf", "Provident fund (₹)", "num"], ["pt", "Professional tax (₹)", "num"], ["lop", "Loss of pay (₹)", "num"], ["note", "Note", "text"]], note: "Net pay is worked out for you when you save." },
  expenses: { label: "Income and costs", icon: "wallet", t: r => `${r.category}, ${money(r.amount)}`, s: r => `${r.kind === "income" ? "Income" : "Cost"}, ${fmtDate(r.date)}${r.note ? ", " + r.note : ""}`, list: () => D.db.expenses.slice().sort((a, b) => b.date.localeCompare(a.date)), f: r => [["date", "Date", "date"], ["category", "Category", "select", r.kind === "income" ? D.INCOME_CATS : D.EXPENSE_CATS], ["amount", "Amount (₹)", "num"], ["note", "Note", "text"]] },
  notices: { label: "Notices", icon: "bell", t: r => r.title, s: r => `${r.level === "urgent" ? "Urgent, " : ""}${N(r.by)}, ${fmtStamp(r.at)}`, open: async (r, after) => (await import("./staff.js")).noticeModal(D.db.batches.map(b => b.id), after, true, r) },
  broadcasts: { label: "Messages sent", icon: "send", t: r => r.title, s: r => `${r.level === "urgent" ? "Urgent, " : ""}${D.audienceLabel(r.target)}, ${r.status === "sent" ? fmtStamp(r.sentAt) : "goes out " + fmtStamp(r.sendAt)}`, open: async (r, after) => (await import("./broadcast.js")).editBroadcast(r.id, after) },
  events: { label: "Calendar events", icon: "flag", t: r => r.title, s: r => `${fmtDate(r.date, { day: true })}, ${D.EVENT_FOR[r.for]}`, open: async (r, after) => (await import("./calendar.js")).eventModal(r, after) },
  leads: { label: "Enquiries", icon: "phone", t: r => r.name, s: r => `${r.interest || "No class chosen"}, ${r.phone}`, f: () => [["name", "Name", "text"], ["phone", "Phone", "text"], ["email", "Email", "text"], ["interest", "Class", "text"], ["studentName", "Student", "text"], ["school", "School", "text"], ["source", "Came from", "text"], ["claimedBy", "Handled by", "select", [["", "Nobody yet"], ...D.db.staff.filter(s => s.dept === "marketing").map(s => [s.id, s.name])]], ["question", "Question", "area"]], note: "Calls and outcomes are recorded from the enquiry itself." },
  tickets: { label: "Team requests", icon: "tool", t: r => r.title, s: r => `${D.REQ_DEPTS[D.tdept(r)]}, ${D.TICKET_STATUS[r.status]}`, f: r => [["title", "Title", "text"], ["detail", "Details", "area"], ["priority", "Priority", "select", [["normal", "Normal"], ["urgent", "Urgent"]]], ...(r.resolution ? [["resolution", "What was done", "area"]] : [])] },
  threads: { label: "Conversations", icon: "chat", t: r => r.subject, s: r => `${N(r.a)} and ${N(r.b)}, ${r.msgs.length} messages`, f: () => [["subject", "Subject", "text"], ["priority", "Priority", "select", [["normal", "Normal"], ["urgent", "Urgent"]]], ["status", "Status", "select", [["open", "Open"], ["resolved", "Resolved"]]]], note: "The messages themselves stay as people wrote them." },
  complaints: { label: "Complaints", icon: "alert", t: r => `${r.category}, ${D.parent(r.parentId)?.name || "Parent"}`, s: r => r.text, f: () => [["category", "Category", "text"], ["priority", "Priority", "select", [["normal", "Normal"], ["high", "High"]]], ["status", "Status", "select", [["open", "Open"], ["in-progress", "In progress"], ["resolved", "Resolved"]]], ["response", "Your response", "area"]], note: "The parent is told when your response changes." },
  materials: { label: "Study materials", icon: "book", t: r => r.title, s: r => `${B(r.batchId)}, ${r.subject}${r.chapter ? ", " + r.chapter : ""}`, f: r => [["title", "Title", "text"], ["subject", "Subject", "select", Object.keys(D.batch(r.batchId)?.subjects || { [r.subject]: 1 })], ["chapter", "Chapter", "text"], ["kind", "Type", "select", [["notes", "Class notes"], ["worksheet", "Worksheet"], ["photo", "Board photo"], ["qp", "Question paper"], ["solution", "Solutions"]]]] },
  questionPapers: { label: "Question papers", icon: "file", t: r => D.paperName(r), s: r => `${D.paperClass(r)}${r.sample ? ", sample" : ", added by " + N(r.by)}`, open: async (r, after) => (await import("./papers.js")).paperModal(r, () => after()), add: async after => (await import("./papers.js")).paperModal(null, () => after()) },
  plans: { label: "Lesson plans", icon: "layers", t: r => `${r.subject}, ${B(r.batchId)}`, s: r => `${D.staff(r.staffId)?.name || ""}, week of ${fmtDate(r.week)}`, f: r => [["week", "Week of", "date"], ["subject", "Subject", "select", Object.keys(D.batch(r.batchId)?.subjects || { [r.subject]: 1 })], ["chapter", "Chapter", "text"], ["objectives", "Objectives", "area"], ["status", "Status", "select", [["planned", "Planned"], ["in-progress", "In progress"], ["done", "Done"]]]] },
  resources: { label: "Staff resources", icon: "file", t: r => r.title, s: r => r.url || r.body, f: r => [["title", "Title", "text"], r.kind === "link" ? ["url", "Link", "text"] : ["body", "Text", "area"]], add: after => editFields({ title: "Add a staff resource", submitLabel: "Add", fields: [["title", "Title", "text"], ["kind", "Type", "select", [["doc", "Text"], ["link", "Link"]]], ["body", "Text", "area"], ["url", "Link", "text", "", "Only for the Link type. Starts with https://"]], rec: { kind: "doc" }, save: v => { D.addResource(v); toast("Added."); after(); } }) },
  reviews: { label: "Parent reviews", icon: "star", t: r => `${D.staff(r.staffId)?.name || "Teacher"}, ${r.rating} of 5`, s: r => r.good || r.better || "No comment", words: r => [["Going well", r.good], ["Could improve", r.better]] },
  feedback: { label: "Class feedback", icon: "star", t: r => `${r.subject}, ${B(r.batchId)}, ${r.ratings.overall} of 5`, s: r => `${fmtDate(r.date)}${r.comment ? ", " + r.comment : ""}`, list: () => D.db.feedback.slice().reverse(), words: r => [["Comment", r.comment]] }
};
export const KINDS = Object.keys(SCHEMA);

function control([k, , type, x], r) {
  const v = r[k];
  if (type === "area") return `<textarea name="${k}" rows="4" maxlength="1500">${esc(v ?? "")}</textarea>`;
  if (type === "select") return sel(k, x, v ?? "");
  if (type === "tags") return `<input name="${k}" value="${esc(Object.keys(v || {}).join(", "))}">`;
  if (type === "num") return `<input type="number" name="${k}" min="0" step="1" inputmode="numeric" value="${esc(v ?? 0)}">`;
  if (type === "date" || type === "time") return `<input type="${type}" name="${k}" value="${esc(v || "")}">`;
  return `<input name="${k}" maxlength="200" value="${esc(v ?? "")}">`;
}
const itemRow = (i = {}) => `<div class="edi"><input data-id value="${esc(i.d || "")}" placeholder="What it is for" aria-label="Item"><input data-ia type="number" min="0" value="${esc(i.amt ?? "")}" placeholder="₹" aria-label="Amount"><button type="button" class="icon-btn" data-ix aria-label="Remove item">${icon("x")}</button></div>`;
function drawField(f, r) {
  const [k, label, type, , hint] = f;
  if (type === "items") return `<div class="fld" data-items><span class="fld__l">Items</span><div>${(r.items || []).map(itemRow).join("")}</div><button type="button" class="btn btn--ghost btn--sm" data-iadd style="margin-top:8px;justify-self:start">${icon("plus")} Add item</button></div>`;
  if (type === "pay") return `<div class="row">${field("Paid by", sel("pay_mode", [...new Set([r.payment.mode, "UPI", "Cash", "Card", "Bank transfer", "Cheque"])], r.payment.mode))}${field("Reference", `<input name="pay_ref" maxlength="40" value="${esc(r.payment.ref)}">`)}${field("Paid on", `<input type="date" name="pay_date" value="${esc(r.payment.date)}">`)}</div>`;
  return field(label, control(f, r), hint || "");
}
/** Two short fields share a line; long ones take the full width. */
function layout(fields, r) {
  let out = "", line = [];
  const flush = () => { if (line.length) out += line.length > 1 ? `<div class="row">${line.join("")}</div>` : line[0]; line = []; };
  fields.forEach(f => { if (["area", "items", "pay", "tags"].includes(f[2])) { flush(); out += drawField(f, r); } else { line.push(drawField(f, r)); if (line.length === 2) flush(); } });
  flush(); return out;
}
function editFields({ title, kicker, note, fields, rec, save, submitLabel = "Save changes", remove }) {
  formModal({
    title, kicker, note, submitLabel, wide: fields.length > 5, fields: layout(fields, rec),
    onMount(m, close) {
      const box = $("[data-items]", m);
      if (box) { const w = () => $$("[data-ix]", box).forEach(b => b.onclick = () => b.parentElement.remove()); w(); $("[data-iadd]", box).onclick = () => { box.children[1].insertAdjacentHTML("beforeend", itemRow()); w(); $$("[data-id]", box).at(-1).focus(); }; }
      if (remove) { $(".mdl__foot", m).insertAdjacentHTML("afterbegin", `<button type="button" class="btn btn--ghost btn--lefty" style="color:var(--bad)" data-del>${icon("trash")} Delete</button>`); $("[data-del]", m).onclick = () => remove(close); }
    },
    submit(d, m) {
      const v = {};
      fields.forEach(([k, , type]) => {
        if (type === "items") v.items = $$(".edi", m).map(x => ({ d: $("[data-id]", x).value, amt: $("[data-ia]", x).value }));
        else if (type === "pay") v.payment = { mode: d.pay_mode, ref: d.pay_ref, date: d.pay_date };
        else if (type === "tags") v[k] = [...new Set(d[k].split(",").map(x => x.trim()).filter(Boolean))];
        else v[k] = k === "claimedBy" ? d[k] || null : d[k];
      });
      return save(v, d);
    }
  });
}
async function askRemove(coll, r, close, after) {
  if (!(await confirm1(`Delete this ${{ expenses: "entry", leads: "enquiry", tickets: "request", threads: "conversation", materials: "study material", feedback: "feedback", resources: "resource", reviews: "review" }[coll] || coll.replace(/s$/, "")}?`, `<b>${esc(SCHEMA[coll].t(r))}</b> is removed for everyone. This can't be undone.`, "Delete", true))) return;
  D.removeRecord(coll, r.id); toast("Deleted."); close(); after?.();
}
/** Open the right form for a record. `go` is only needed for pages (students). */
export function editRecord(coll, id, after = () => {}, go) {
  const S = SCHEMA[coll], r = D.db[coll]?.find(x => x.id === id);
  if (!S || !r) { toast("That record no longer exists.", "err"); return; }
  if (S.open && !S.f) return S.open(r, after, go);
  const remove = D.canRemove(coll) ? close => askRemove(coll, r, close, after) : null;
  if (S.words) { // other people's words can be taken down, never rewritten
    modal({ title: S.t(r), kicker: S.label, body: `<dl class="kv">${S.words(r).map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b || "Nothing written")}</dd>`).join("")}</dl><p class="note" style="margin-top:14px">You can take this down, but not reword it. It is someone else's opinion.</p>`, foot: `<button class="btn btn--ghost btn--lefty" style="color:var(--bad)" data-del>${icon("trash")} Take down</button><button class="btn btn--primary" data-close>Done</button>`, onMount(m, close) { $("[data-del]", m).onclick = () => remove(close); } });
    return;
  }
  const u = S.user && D.userOf(S.user, id), fields = S.f(r);
  if (u) fields.push(["_u", "Username", "text", "", "They sign in with this. Tell them if you change it."]);
  editFields({
    title: `Edit ${S.t(r)}`, kicker: S.label, note: S.note, fields, rec: { ...r, _u: u?.u }, remove,
    async save(v) {
      const name = v._u; delete v._u;
      let changed = D.saveRecord(coll, id, v);
      if (u && name !== undefined) changed = (await D.changeUsername(S.user, id, name)) || changed;
      toast(changed ? "Saved." : "Nothing changed.", changed ? "ok" : "info"); after();
    }
  });
}
export function editCentre(after = () => {}) {
  editFields({ title: "Edit centre details", note: "Shown on letters, invoices, receipts, payslips and in Smart Up AI's answers.", fields: [["name", "Name", "text"], ["branch", "Branch", "text"], ["city", "City", "text"], ["phone", "Phone and WhatsApp", "text"], ["urgentSecs", "Urgent notices stay open (seconds)", "num", "", "Between 3 and 30. Ten is usual."]], rec: D.db.settings, save(v) { D.saveRecord("settings", "", v); toast("Saved."); after(); } });
}
export function editYear(after = () => {}) {
  editFields({ title: "Edit academic year", fields: [["label", "Label", "text"], ["start", "Starts", "date"], ["end", "Ends", "date"], ["accessUntil", "Family access until", "date"], ["purgeOn", "Remind me to close the year on", "date"]], rec: D.db.settings.year, save(v) { D.saveRecord("year", "", v); toast("Saved."); after(); } });
}

/* ---------------- the page: every record in one place ---------------- */
export function editorView(el, params, ctx) {
  let kind = SCHEMA[params.k] ? params.k : "students", q = "", n = 40;
  const count = k => D.db[k]?.length || 0;
  const list = () => { const S = SCHEMA[kind], w = q.trim().toLowerCase().split(/\s+/).filter(Boolean); return (S.list ? S.list() : D.db[kind]).filter(r => { const t = `${S.t(r)} ${S.s(r)}`.toLowerCase(); return w.every(x => t.includes(x)); }); };
  const draw = () => {
    const S = SCHEMA[kind], L = list();
    $("#edL", el).innerHTML = L.length ? `<ul class="ed__l">${L.slice(0, n).map(r => `<li><button type="button" data-e="${esc(r.id)}"><span><b>${esc(S.t(r))}</b><small>${esc(S.s(r))}</small></span>${icon(S.words ? "eye" : "edit")}</button></li>`).join("")}</ul>${L.length > n ? `<button class="btn btn--ghost btn--block" style="margin-top:12px" data-more>Show ${Math.min(40, L.length - n)} more of ${L.length - n}</button>` : ""}` : empty(q ? `No ${S.label.toLowerCase()} match “${esc(q)}”.` : "Nothing here yet.", S.icon);
    $$("[data-e]", el).forEach(b => b.onclick = () => editRecord(kind, b.dataset.e, frame, ctx.go));
    $("[data-more]", el) && ($("[data-more]", el).onclick = () => { n += 40; draw(); });
  };
  const frame = () => {
    const S = SCHEMA[kind];
    el.innerHTML = `${head("Edit any record", "Choose what to change, find it, and open it. Every change is written to the activity log with the old value.", `<button class="btn btn--ghost" data-year>${icon("archive")} Academic year</button><button class="btn btn--primary" data-centre>${icon("settings")} Centre details</button>`)}
    <div class="ed"><nav class="ed__k" aria-label="Kinds of record">${KINDS.map(k => `<button type="button" data-k="${k}" class="${k === kind ? "on" : ""}" ${k === kind ? 'aria-current="true"' : ""}>${icon(SCHEMA[k].icon)}<span>${esc(SCHEMA[k].label)}</span><small>${count(k)}</small></button>`).join("")}</nav>
      <div><label class="ed__q">${icon("search")}<input type="search" value="${esc(q)}" placeholder="Find in ${esc(S.label.toLowerCase())}" aria-label="Find a record" autocomplete="off">${S.add ? `<button type="button" class="btn btn--soft btn--sm" data-add>${icon("plus")} Add</button>` : ""}</label><div id="edL"></div>
      <p class="muted small ed__m">The activity log and sign-in history can't be edited, so you can always see who changed what.</p></div></div>`;
    $$("[data-k]", el).forEach(b => b.onclick = () => { kind = b.dataset.k; q = ""; n = 40; frame(); $(".ed__k .on", el)?.scrollIntoView({ block: "nearest", inline: "center" }); });
    $(".ed__q input", el).oninput = e => { q = e.target.value; n = 40; draw(); };
    $("[data-centre]", el).onclick = () => editCentre(frame); $("[data-year]", el).onclick = () => editYear(frame);
    $("[data-add]", el) && ($("[data-add]", el).onclick = () => S.add(frame));
    draw();
  };
  frame();
  ctx.own(() => { const a = document.activeElement?.closest?.(".ed__q"); a ? draw() : frame(); });
}
