/* The day board: today's classes drawn as a timetable wall, one lane per room,
   with a line that moves with the clock. Used on every home page that has classes. */
import * as D from "./db.js";
import { $, $$, esc, fmtTime, fmtDate, today, addDays, toMin, nowHM } from "./util.js";
import { icon, modal, toast, pill, status } from "./ui.js";

const hourLabel = m => { const h = Math.floor(m / 60); return `${h % 12 || 12}${h >= 12 ? " PM" : " AM"}`; };
const span = m => m < 1 ? "now" : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;

/** The first day from today that still has something to show: today, or the next day with classes. */
export function boardDay(filter = {}) {
  for (let i = 0; i < 10; i++) {
    const d = addDays(today(), i), l = D.sessions(filter, d, d).filter(s => !s.holiday);
    if (l.length) return { date: d, list: l };
  }
  return { date: today(), list: [] };
}
export function boardSummary(date, list) {
  if (date !== today()) return `Next classes on ${fmtDate(date, { day: true, long: true, noYear: true })}`;
  const on = list.filter(s => D.sessionStatus(s) === "live").length;
  const next = list.find(s => D.sessionStatus(s) === "upcoming");
  const n = toMin(nowHM());
  if (on) return `${on} ${on === 1 ? "class is" : "classes are"} running now${next ? `, next at ${fmtTime(next.start)}` : ""}`;
  if (next) return `Next class in ${span(toMin(next.start) - n)}`;
  return "Finished for today";
}

/**
 * by: "room" (one lane per room) or "me" (a single lane for one person's day)
 * who: what the second line of a block says: "batch", "teacher" or "both"
 */
export function dayBoard({ date, list }, { by = "room", who = "both", title = "", action = "", marks = false, plain = false } = {}) {
  const hol = D.db.settings.holidays[today()];
  const isToday = date === today();
  const sum = boardSummary(date, list);
  const headHtml = plain ? "" : `<header class="bd__h"><div><h3>${esc(title || (isToday ? "Today's classes" : "Coming up"))}</h3><p data-bdsum>${hol && !isToday ? `Holiday today (${esc(hol)}). ` : ""}${esc(sum)}</p></div>${action}</header>`;
  if (!list.length) return `<section class="bd">${headHtml}<div class="empty">${icon("calendar")}<p>No classes in the next few days.</p></div></section>`;
  const from = Math.floor(Math.min(...list.map(s => toMin(s.start))) / 60) * 60;
  const to = Math.ceil(Math.max(...list.map(s => toMin(s.end))) / 60) * 60;
  const W = to - from, hrs = W / 60, pos = m => ((m - from) / W) * 100;
  const lanes = Object.create(null); // room names are typed by people: no prototype keys
  list.forEach(s => (lanes[by === "me" ? "" : s.mode === "online" ? "Online" : s.room || "Centre"] ||= []).push(s));
  const names = Object.keys(lanes).sort((a, b) => (a === "Online") - (b === "Online") || a.localeCompare(b, "en", { numeric: true }));
  let i = 0;
  const rows = names.map(name => {
    const ends = []; // sub-lanes, so two classes at the same time never cover each other
    const L = lanes[name].map(s => { let k = ends.findIndex(e => e <= toMin(s.start)); if (k < 0) k = ends.push(0) - 1; ends[k] = toMin(s.end); return { s, k }; });
    return `<div class="bd__row" style="--k:${ends.length}">${by === "me" ? "" : `<span class="bd__l">${name === "Online" ? icon("video") : ""}${esc(name)}</span>`}<div class="bd__t">${L.map(({ s, k }) => {
      const st = D.sessionStatus(s), marked = !!D.db.attendance[s.batchId]?.[s.date];
      const second = [who !== "teacher" && D.batch(s.batchId)?.short, who !== "batch" && D.staff(s.staffId)?.name].filter(Boolean).map(esc).join(", ");
      const flag = marks && !s.cancelled && (st === "done" || st === "live") ? `<i class="bd__m ${marked ? "ok" : "no"}" title="${marked ? "Attendance marked" : "Attendance not marked"}">${icon(marked ? "check" : "alert")}</i>` : "";
      return `<button type="button" class="bd__b is-${st} ${s.changed && !s.cancelled ? "is-changed" : ""}" data-sess="${esc(s.key)}" data-s="${toMin(s.start)}" data-e="${toMin(s.end)}" style="left:${pos(toMin(s.start))}%;width:${pos(toMin(s.end)) - pos(toMin(s.start))}%;--row:${k};--d:${(i++) * 45}ms"><b>${esc(s.subject)}${flag}</b><span>${second}</span><small>${fmtTime(s.start)} to ${fmtTime(s.end)}${s.cancelled ? ", cancelled" : s.changed ? s.extra ? ", extra class" : ", changed" : ""}</small></button>`;
    }).join("")}</div></div>`;
  }).join("");
  const axis = Array.from({ length: hrs + 1 }, (_, h) => `<span style="left:${(h / hrs) * 100}%">${hourLabel(from + h * 60)}</span>`).join("");
  return `<section class="bd ${by === "me" ? "bd--me" : ""}" data-bd data-date="${date}" data-from="${from}" data-to="${to}" style="--hrs:${hrs}">${headHtml}
    <div class="bd__s"><div class="bd__g"><div class="bd__ax"><i></i><div>${axis}</div></div><div class="bd__rows">${rows}${isToday ? `<div class="bd__nw"><div class="bd__now" hidden><b></b></div></div>` : ""}</div></div></div></section>`;
}

/** Move the "now" line and the progress inside live classes. Called every few seconds. */
export function tickBoards(root = document) {
  const n = new Date(), m = n.getHours() * 60 + n.getMinutes() + n.getSeconds() / 60;
  $$("[data-bd]", root).forEach(bd => {
    const a = +bd.dataset.from, z = +bd.dataset.to, line = $(".bd__now", bd);
    if (line) {
      const inside = m >= a && m <= z;
      line.hidden = !inside;
      if (inside) { line.style.setProperty("--x", ((m - a) / (z - a)) * 100 + "%"); $("b", line).textContent = fmtTime(nowHM()); }
    }
    if (bd.dataset.date === today()) $$(".bd__b", bd).forEach(b => b.style.setProperty("--p", Math.max(0, Math.min(100, ((m - +b.dataset.s) / (+b.dataset.e - +b.dataset.s)) * 100)) + "%"));
  });
}
export function wireBoard(root, ctx, filter = {}) {
  tickBoards(root);
  $$("[data-bd]", root).forEach(bd => {
    const sc = $(".bd__s", bd), line = $(".bd__now", bd), first = $(".bd__b.is-live, .bd__b.is-upcoming", bd);
    if (sc && sc.scrollWidth > sc.clientWidth + 8) { const t = line && !line.hidden ? line : first; if (t) sc.scrollLeft = Math.max(0, (t.offsetLeft || 0) - 40); }
  });
  $$("[data-sess]", root).forEach(b => b.onclick = () => { const d = b.dataset.sess.split("|")[1]; const s = D.sessions(filter, d, d).find(x => x.key === b.dataset.sess); if (s) openSession(s, ctx); });
}

/** One class, with everything you can do about it from here. */
export function openSession(s, ctx) {
  const role = D.me.role, t = D.staff(s.staffId), b = D.batch(s.batchId), st = D.sessionStatus(s);
  const marked = D.db.attendance[s.batchId]?.[s.date];
  const n = D.db.students.filter(x => x.batchId === s.batchId && x.status === "active").length;
  const here = marked ? Object.values(marked).filter(v => v === "P" || v === "L").length : 0;
  const canEdit = role === "admin" || (role === "staff" && s.staffId === D.me.ref);
  const row = (l, v) => `<dt>${l}</dt><dd>${v}</dd>`;
  modal({
    title: `${s.subject}, ${b.short}`, kicker: fmtDate(s.date, { day: true, long: true, noYear: true }),
    body: `<dl class="kv">${row("Time", `${fmtTime(s.start)} to ${fmtTime(s.end)}`)}${row("Teacher", esc(t?.name || "—"))}${row("Where", s.mode === "online" ? "Online" : esc(s.room || "Centre"))}${row("Status", status(st) + (s.changed && !s.cancelled ? " " + pill(s.extra ? "Extra class" : "Changed", "warn") : ""))}${role === "admin" || role === "staff" ? row("Attendance", marked ? `${here} of ${n} here` : st === "upcoming" ? `${n} students expected` : pill("Not marked yet", "warn")) : ""}${s.note ? row("Note", esc(s.note)) : ""}</dl>`,
    foot: `${s.mode === "online" && s.link && !s.cancelled && st !== "done" ? `<a class="btn btn--primary" href="${esc(s.link)}" target="_blank" rel="noopener noreferrer">${icon("video")} Join class</a>` : ""}
      ${canEdit && !s.extra ? `<button class="btn btn--ghost" data-x="edit">${icon("edit")} Change class</button>` : ""}
      ${role === "staff" && st !== "upcoming" ? `<button class="btn btn--primary" data-x="mark">${icon("checks")} ${marked ? "See attendance" : "Mark attendance"}</button>` : ""}
      ${role === "admin" ? `<button class="btn btn--ghost" data-x="day">${icon("checks")} Register</button><button class="btn btn--primary" data-x="tell">${icon("send")} Message this class</button>` : ""}
      ${role === "parent" || role === "student" ? `<button class="btn ${s.mode === "online" ? "btn--ghost" : "btn--primary"}" data-x="ask">${icon("chat")} ${role === "parent" ? "Message the teacher" : "Ask the teacher"}</button>` : ""}`,
    onMount(m, close) {
      $$("[data-x]", m).forEach(x => x.onclick = async () => {
        const a = x.dataset.x; close();
        if (a === "edit") (await import("./views/staff.js")).editSession(s, ctx.refresh);
        if (a === "mark") ctx.go("attendance", { b: s.batchId, d: s.date });
        if (a === "day") ctx.go("attendance", { mode: "day", b: s.batchId, d: s.date });
        if (a === "tell") ctx.go("send", { to: "batch", ids: s.batchId });
        if (a === "ask") ctx.go(role === "parent" ? "messages" : "help");
      });
    }
  });
}

/** Work moving through stages, drawn as one connected strip (enquiries, tickets, fees). */
export function flow(stages) {
  const tot = stages.reduce((a, s) => a + s.n, 0) || 1;
  return `<div class="flow">${stages.map(s => `<a class="flow__s flow__s--${s.tone || "brand"}" href="#/${s.go}" style="--g:${Math.max(.6, (s.n / tot) * stages.length)}"><b data-live="${esc(s.label)}">${s.show ?? s.n}</b><span>${esc(s.label)}</span>${s.sub ? `<small>${esc(s.sub)}</small>` : ""}</a>`).join("")}</div>`;
}
