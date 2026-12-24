/* Send a message to a group: choose who, write it, send now or later, then see who has read it.
   It arrives inside the portal straight away. Real e-mail needs the server (see README); until
   then "Open in my e-mail app" fills the same message into the sender's own e-mail program. */
import * as D from "../db.js";
import { $, $$, esc, ago, fmtStamp } from "../util.js";
import { icon, card, empty, pill, toast, modal, formModal, field, sel, confirm1, avatarImg, table, wireTables } from "../ui.js";
import { head } from "./shared.js";
import { previewUrgent } from "../urgent.js";

const WHO_ICON = { families: "users", students: "user", parents: "users", batch: "calendar", overdue: "wallet", dept: "briefcase", staff: "briefcase", person: "user", everyone: "megaphone" };
const TEMPLATES = [
  ["Class time changed", "Class time has changed", "Dear students and parents,\n\nToday's class will start at [time] instead of [time]. Everything else stays the same.\n\nThank you."],
  ["Bring for class", "Please bring for the next class", "Dear students,\n\nPlease bring [item] for the next [subject] class.\n\nThank you."],
  ["Fee reminder", "Fee reminder", "Dear parent,\n\nThis is a gentle reminder that your tuition fee is past its due date. You can see the invoice under Fees and receipts. If you have already paid, please ignore this message.\n\nThank you."],
  ["Parent meeting", "Parent and teacher meeting", "Dear parents,\n\nWe would like to meet you on [date] at [time] to talk about your child's progress. Please reply to the class teacher if another time suits you better.\n\nThank you."],
  ["Holiday", "No classes on [date]", "Dear all,\n\nSmart Up will be closed on [date] for [reason]. Classes continue as usual from [date].\n\nThank you."]
];
const mails = l => l.map(r => D.personOf(r)?.email).filter(Boolean);
function mailApp(b) {
  const to = [...new Set(mails(D.recipients(b.target)))];
  if (!to.length) { toast("Nobody in this group has an e-mail address saved.", "err"); return; }
  const a = document.createElement("a");
  a.href = `mailto:?bcc=${encodeURIComponent(to.join(","))}&subject=${encodeURIComponent(b.title)}&body=${encodeURIComponent(b.text)}`;
  a.click(); toast(`Opening your e-mail app with ${to.length} hidden recipient${to.length === 1 ? "" : "s"}.`, "info");
}
const readCount = b => Object.keys(b.reads || {}).length;

export function broadcastView(el, params, ctx) {
  const kinds = D.audiencesForMe();
  const batches = D.myBatchIds().map(D.batch).filter(Boolean);
  const T = { kind: kinds.includes(params.to) ? params.to : kinds[0], ids: params.ids ? params.ids.split(",") : [], roles: params.roles ? params.roles.split(",") : ["student", "parent"] };
  const isAdmin = D.me.role === "admin";
  const people = [
    ...D.myStudents().filter(s => s.status === "active").flatMap(s => { const p = D.parent(s.parentId); return [{ id: `student|${s.id}`, name: s.name, sub: `Student, ${D.batch(s.batchId).short}` }, ...(p ? [{ id: `parent|${p.id}`, name: p.name, sub: `Parent of ${s.name.split(" ")[0]}` }] : [])]; }),
    ...(isAdmin ? D.db.staff.filter(s => s.status === "active").map(s => ({ id: `staff|${s.id}`, name: s.name, sub: s.designation })) : [])
  ];
  el.innerHTML = `${head("Send a message", isAdmin ? "Reach a class, a team, one person or everyone. It appears on their portal at once." : D.deptOf() === "finance" ? "Remind parents whose fees are past the due date." : "Reach the students and parents of the classes you teach.")}
  <div class="snd">
    <form class="card snd__f" id="bcF" novalidate><div class="card__b form">
      <fieldset class="snd__who"><legend class="fld__l">Who should get it?</legend><div class="opts">${kinds.map(k => `<button type="button" class="opt" data-k="${k}">${icon(WHO_ICON[k])}<span>${esc(D.AUDIENCE[k])}</span></button>`).join("")}</div></fieldset>
      <div id="bcPick"></div>
      <div><span class="fld__l">Start from a template</span><div class="chips" style="margin-top:6px">${TEMPLATES.map((t, i) => `<button type="button" class="chip" data-t="${i}">${esc(t[0])}</button>`).join("")}</div></div>
      <label class="fld"><span class="fld__l">Subject</span><input name="title" maxlength="100" value="${esc(params.title || "")}" required></label>
      <label class="fld"><span class="fld__l">Message</span><textarea name="text" rows="7" maxlength="1500" required></textarea></label>
      <div class="row"><fieldset><legend class="fld__l">Importance</legend><div class="seg" role="radiogroup"><button type="button" role="radio" data-lv="info" class="on">Normal</button><button type="button" role="radio" data-lv="urgent">Urgent</button></div></fieldset>
        <fieldset><legend class="fld__l">When</legend><div class="seg" role="radiogroup"><button type="button" role="radio" data-wh="now" class="on">Send now</button><button type="button" role="radio" data-wh="later">Choose a time</button></div><input type="datetime-local" name="at" style="margin-top:8px" hidden aria-label="Send at"></fieldset></div>
      ${isAdmin ? `<div class="uhint" id="bcU" hidden>${icon("flag")}<p>Opens over everything for ${D.urgentSecs()} seconds. Then it stays in red on their home page until they confirm they have read it.</p><button type="button" class="btn btn--ghost btn--sm" data-pv>Preview</button></div>` : ""}
      <p class="form__err" role="alert" hidden></p>
      <div class="snd__go"><div id="bcN"></div><button class="btn btn--primary btn--lg">${icon("send")} <span>Send message</span></button></div>
    </div></form>
    <div class="snd__r"><section class="card"><header class="card__h"><h3>How it will look</h3></header><div class="card__b"><div class="pvw" id="bcP"></div></div></section><div id="bcH"></div></div>
  </div>`;
  const f = $("#bcF", el);
  let level = "info", later = false;
  const target = () => ({ kind: T.kind, ids: ["batch", "dept", "person"].includes(T.kind) ? T.ids : [], roles: T.kind === "batch" ? T.roles : [] });
  const refreshCount = () => {
    const r = D.recipients(target()), box = $("#bcN", el), withMail = mails(r).length;
    box.innerHTML = r.length ? `<span class="stack">${r.slice(0, 4).map(x => avatarImg(D.personOf(x), 28)).join("")}</span><span><b data-live="reach">${r.length} ${r.length === 1 ? "person" : "people"}</b><small>${withMail ? `${withMail} with an e-mail address` : ""}</small></span>` : `<small class="muted">Choose who should get it</small>`;
  };
  const preview = () => { $("#bcP", el).innerHTML = `<span class="ibx__ic ${level === "urgent" ? "is-u" : ""}">${icon(level === "urgent" ? "flag" : "send")}</span><div><b>${esc(f.title.value.trim() || "Your subject")}</b><p>${esc(f.text.value.trim() || "Your message appears here as you type.")}</p><small>${esc(D.me.name)}, just now</small></div>`; };
  const pick = () => {
    $$("[data-k]", el).forEach(b => { b.classList.toggle("on", b.dataset.k === T.kind); b.setAttribute("aria-pressed", b.dataset.k === T.kind); });
    const box = $("#bcPick", el);
    if (T.kind === "batch") {
      T.ids = T.ids.filter(i => batches.some(b => b.id === i));
      box.innerHTML = `<div class="snd__pick"><div class="chips">${batches.map(b => `<button type="button" class="chip ${T.ids.includes(b.id) ? "is-on" : ""}" data-i="${b.id}">${esc(b.short)}</button>`).join("")}</div><div class="chips">${[["student", "Students"], ["parent", "Parents"]].map(([r, l]) => `<button type="button" class="chip ${T.roles.includes(r) ? "is-on" : ""}" data-r="${r}">${l}</button>`).join("")}</div></div>`;
    } else if (T.kind === "dept") {
      T.ids = T.ids.filter(i => D.DEPTS[i]);
      box.innerHTML = `<div class="snd__pick"><div class="chips">${Object.entries(D.DEPTS).map(([k, l]) => `<button type="button" class="chip ${T.ids.includes(k) ? "is-on" : ""}" data-i="${k}">${esc(l)}</button>`).join("")}</div></div>`;
    } else if (T.kind === "person") {
      T.ids = T.ids.filter(i => people.some(p => p.id === i));
      box.innerHTML = `<div class="snd__pick"><div class="chips" id="bcSel"></div><input type="search" placeholder="Type a name" id="bcQ" aria-label="Find a person" autocomplete="off"><ul class="snd__s" id="bcS"></ul></div>`;
      const drawSel = () => { $("#bcSel", el).innerHTML = T.ids.map(i => `<button type="button" class="chip is-on" data-rm="${esc(i)}">${esc(people.find(p => p.id === i)?.name)} ${icon("x")}</button>`).join(""); $$("[data-rm]", el).forEach(b => b.onclick = () => { T.ids = T.ids.filter(x => x !== b.dataset.rm); drawSel(); refreshCount(); }); };
      const q = $("#bcQ", el);
      q.oninput = () => { const v = q.value.trim().toLowerCase(); $("#bcS", el).innerHTML = v ? people.filter(p => !T.ids.includes(p.id) && `${p.name} ${p.sub}`.toLowerCase().includes(v)).slice(0, 6).map(p => `<li><button type="button" data-ad="${esc(p.id)}">${avatarImg({ name: p.name }, 28)}<span><b>${esc(p.name)}</b><small>${esc(p.sub)}</small></span></button></li>`).join("") || `<li class="muted small">No one by that name</li>` : ""; $$("[data-ad]", el).forEach(b => b.onclick = () => { T.ids.push(b.dataset.ad); q.value = ""; $("#bcS", el).innerHTML = ""; drawSel(); refreshCount(); q.focus(); }); };
      drawSel();
    } else box.innerHTML = "";
    $$("[data-i]", box).forEach(b => b.onclick = () => { const i = b.dataset.i; T.ids = T.ids.includes(i) ? T.ids.filter(x => x !== i) : [...T.ids, i]; b.classList.toggle("is-on"); refreshCount(); });
    $$("[data-r]", box).forEach(b => b.onclick = () => { const r = b.dataset.r, n = T.roles.includes(r) ? T.roles.filter(x => x !== r) : [...T.roles, r]; if (!n.length) return; T.roles = n; b.classList.toggle("is-on"); refreshCount(); });
    refreshCount();
  };
  $$("[data-k]", el).forEach(b => b.onclick = () => { if (T.kind !== b.dataset.k) { T.kind = b.dataset.k; T.ids = []; } pick(); });
  $$("[data-t]", el).forEach(b => b.onclick = () => { const t = TEMPLATES[+b.dataset.t]; f.title.value = t[1]; f.text.value = t[2]; preview(); f.text.focus(); const i = t[2].indexOf("["); if (i >= 0) f.text.setSelectionRange(i, t[2].indexOf("]") + 1); });
  const setLevel = v => { level = v; $$("[data-lv]", el).forEach(x => { x.classList.toggle("on", x.dataset.lv === v); x.setAttribute("aria-checked", x.dataset.lv === v); }); if (isAdmin) $("#bcU", el).hidden = v !== "urgent"; preview(); };
  $$("[data-lv]", el).forEach(b => b.onclick = () => setLevel(b.dataset.lv));
  if (isAdmin) $("[data-pv]", el).onclick = () => previewUrgent({ title: f.title.value, text: f.text.value });
  if (params.level === "urgent") setLevel("urgent");
  $$("[data-wh]", el).forEach(b => b.onclick = () => { later = b.dataset.wh === "later"; $$("[data-wh]", el).forEach(x => x.classList.toggle("on", x === b)); f.at.hidden = !later; $(".snd__go .btn span", el).textContent = later ? "Schedule message" : "Send message"; if (later && !f.at.value) { const d = new Date(Date.now() + 3600e3); d.setMinutes(0, 0, 0); f.at.value = new Date(d - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 16); } });
  f.oninput = preview;
  f.onsubmit = async e => {
    e.preventDefault(); const err = $(".form__err", f); err.hidden = true;
    try {
      if (/\[[a-z]+\]/i.test(f.title.value + f.text.value)) throw new Error("Fill in the parts in [brackets] first.");
      const n = D.recipients(target()).length;
      if ((n > 20 || (isAdmin && level === "urgent")) && !(await confirm1(later ? "Schedule this message?" : "Send this message?", `<b>${n} ${n === 1 ? "person" : "people"}</b> will get “${esc(f.title.value.trim())}”.${isAdmin && level === "urgent" ? " It opens full screen for each of them." : ""}`, later ? "Schedule message" : "Send message"))) return;
      const b = D.sendBroadcast({ title: f.title.value, text: f.text.value, level, target: target(), sendAt: later ? new Date(f.at.value).getTime() : 0 });
      toast(b.status === "sent" ? `Sent to ${b.to} ${b.to === 1 ? "person" : "people"}.` : `Scheduled for ${fmtStamp(b.sendAt)}.`);
      f.reset(); setLevel("info"); history();
    } catch (x) { err.textContent = x.message; err.hidden = false; }
  };
  const history = () => {
    const L = D.broadcastsForMe().slice(0, 12);
    $("#bcH", el).innerHTML = card("Sent and scheduled", L.length ? `<ul class="sent">${L.map(b => { const r = readCount(b), p = b.to ? Math.round((r / b.to) * 100) : 0; return `<li><button type="button" data-b="${b.id}"><b>${esc(b.title)}${b.level === "urgent" ? " " + pill("Urgent", "urgent") : ""}</b><small>${esc(D.audienceLabel(b.target))}, ${b.status === "sent" ? ago(b.sentAt) : "goes out " + fmtStamp(b.sendAt)}</small>${b.status === "sent" ? `<span class="sent__r"><i style="--w:${p}%"></i></span><small>${r} of ${b.to} read${b.level === "urgent" && b.by.role === "admin" ? `, opened full screen for ${Object.keys(b.seen || {}).length}` : ""}</small>` : pill("Scheduled", "info")}</button></li>`; }).join("")}</ul>` : empty("Messages you send will be listed here, with how many people have read them.", "send"));
    $$("[data-b]", el).forEach(x => x.onclick = () => detail(x.dataset.b, history));
  };
  pick(); preview(); history();
  ctx.own(history); // live read counts without disturbing what is being typed
}
/** Correct a message that was sent or is waiting to go out. */
export function editBroadcast(id, after) {
  const b = D.broadcast(id); if (!b) return;
  const wait = b.status === "scheduled", at = wait ? new Date(b.sendAt - new Date(b.sendAt).getTimezoneOffset() * 60e3).toISOString().slice(0, 16) : "";
  formModal({
    title: "Edit message", kicker: D.audienceLabel(b.target), submitLabel: "Save changes",
    note: wait ? "" : "People who already have it will see the corrected text when they open it.",
    fields: `${field("Subject", `<input name="title" maxlength="100" required value="${esc(b.title)}">`)}${field("Message", `<textarea name="text" rows="8" maxlength="1500" required>${esc(b.text)}</textarea>`)}<div class="row">${field("Importance", sel("level", [["info", "Normal"], ["urgent", "Urgent"]], b.level))}${wait ? field("Goes out", `<input type="datetime-local" name="at" value="${at}">`) : ""}</div>${wait ? "" : `<label class="chk"><input type="checkbox" name="again"><span>Send it again to everyone as new</span></label>`}`,
    onMount(m) { $(".mdl__foot", m).insertAdjacentHTML("afterbegin", `<button type="button" class="btn btn--ghost btn--lefty" style="color:var(--bad)" data-del>${icon("trash")} Delete</button>`); $("[data-del]", m).onclick = async () => { if (await confirm1("Delete this message?", "It disappears from everyone's notifications.", "Delete", true)) { D.deleteBroadcast(id); toast("Message deleted."); $("[data-close]", m).click(); after?.(); } }; },
    submit(d) { D.updateBroadcast(id, { title: d.title, text: d.text, level: d.level, sendAt: d.at ? new Date(d.at).getTime() : 0 }, !!d.again); toast(d.again ? "Changed and sent again." : "Message changed."); after?.(); }
  });
}
function detail(id, after) {
  const b = D.broadcast(id); if (!b) return;
  const to = b.status === "sent" ? D.recipients(b.target) : [], rd = b.reads || {};
  modal({
    title: b.title, kicker: `${D.nameOf(b.by)}, ${fmtStamp(b.sentAt || b.sendAt)}`, wide: b.status === "sent",
    body: `<div class="letter">${esc(b.text)}</div>${b.status === "sent" ? table([{ l: "Name", r: r => `<b>${esc(D.nameOf(r))}</b>` }, { l: "Role", r: r => esc(r.role[0].toUpperCase() + r.role.slice(1)) }, { l: "Read", r: r => rd[`${r.role}|${r.ref}`] ? `${pill("Read", "ok")} <small class="muted">${ago(rd[`${r.role}|${r.ref}`])}</small>` : pill("Not yet") }], to.sort((x, y) => !!rd[`${y.role}|${y.ref}`] - !!rd[`${x.role}|${x.ref}`]), { searchable: true, dense: true, csv: "message-readers" }) : `<p class="note">This goes out at the chosen time while the portal is open on any screen at the office.</p>`}`,
    foot: `${b.status === "sent" ? `<button class="btn btn--ghost" data-mail>${icon("send")} Open in my e-mail app</button>` : `<button class="btn btn--danger" data-cancel>Cancel this message</button>`}${D.me.role === "admin" ? `<button class="btn btn--ghost" data-edb>${icon("edit")} Edit</button>` : ""}<button class="btn btn--primary" data-close>Close</button>`,
    onMount(m, close) {
      wireTables(m);
      $("[data-edb]", m) && ($("[data-edb]", m).onclick = () => { close(); editBroadcast(b.id, after); });
      $("[data-mail]", m) && ($("[data-mail]", m).onclick = () => mailApp(b));
      $("[data-cancel]", m) && ($("[data-cancel]", m).onclick = () => { try { D.cancelBroadcast(b.id); toast("Message cancelled."); close(); after(); } catch (e) { toast(e.message, "err"); } });
    }
  });
}
