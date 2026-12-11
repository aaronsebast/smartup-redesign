/* =====================================================================
   Smart Up portal — data layer ("demo backend").
   - Persists to localStorage; every change is broadcast to other open tabs
     (BroadcastChannel + storage events) so all portals update live.
   - Every mutation checks the signed-in role, writes a time-stamped audit
     entry and sends notifications, just like a real server would.
   In production these functions map 1:1 onto server API endpoints with
   row-level security; nothing here is trusted on its own.
   ===================================================================== */
import { buildSeed, DEMO_ACCOUNTS, academicYear } from "./seed.js";
import { uid, today, addDays, dow, eachDay, sha256, isURL, monthKey, fmtTime, fmtDate, toMin, nowHM, hashStr, avatar } from "./util.js";

const KEY = "su-portal-db-v4", UKEY = "su-portal-users-v4", SKEY = "su-portal-session", PKEY = "su-portal-presence", LKEY = "su-portal-lock";
export let db = null;
let users = [];
export let me = null;
const listeners = new Set();
const bus = "BroadcastChannel" in self ? new BroadcastChannel("smartup-portal") : null;

/* ---------------- boot ---------------- */
export async function init() {
  db = read(KEY);
  users = read(UKEY) || [];
  if (!db || db.v !== 4 || !users.length) await reseed();
  bus && (bus.onmessage = e => { if (e.data?.type === "change") { db = read(KEY) || db; users = read(UKEY) || users; emit(e.data, true); } });
  addEventListener("storage", e => { if (e.key === KEY && e.newValue) { db = JSON.parse(e.newValue); emit({ type: "change", remote: true }, true); } });
  return db;
}
export async function reseed() {
  db = buildSeed();
  users = [];
  for (const a of DEMO_ACCOUNTS) {
    const salt = uid("s");
    users.push({ u: a.u, salt, h: await sha256(salt + a.p), role: a.role, ref: a.ref, status: a.status || "active", created: Date.now() });
  }
  write(UKEY, users);
  write(KEY, db);
}
function read(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }
function write(k, v) {
  try { localStorage.setItem(k, JSON.stringify(v)); }
  catch (e) { emit({ type: "error", error: "Storage is full — some changes could not be saved." }); throw e; }
}
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(evt, remote = false) { listeners.forEach(fn => { try { fn({ ...evt, remote }); } catch (e) { console.error(e); } }); }

/** Run a mutation against the freshest copy of the data, then save + broadcast. */
function tx(label, fn) {
  db = read(KEY) || db;
  const out = fn(db);
  write(KEY, db);
  const evt = { type: "change", label, at: Date.now(), by: me ? { role: me.role, ref: me.ref } : null };
  bus && bus.postMessage(evt);
  emit(evt);
  return out;
}
function need(...roles) {
  if (!me) throw new Error("Please sign in again.");
  if (!roles.includes(me.role)) throw new Error("You don't have permission to do that.");
}
function audit(d, action, detail) {
  d.audit.unshift({ id: uid("au"), at: Date.now(), actor: me ? { role: me.role, ref: me.ref } : { role: "system", ref: null }, action, detail });
  if (d.audit.length > 1500) d.audit.length = 1500;
}
function notify(d, to, text, link = "home", level = "info") {
  d.notifications.unshift({ id: uid("nt"), to, text, at: Date.now(), read: false, link, level });
  if (d.notifications.length > 2000) d.notifications.length = 2000;
}
function notifyBatch(d, batchId, roles, text, link, level) {
  d.students.filter(s => s.batchId === batchId && s.status === "active").forEach(s => {
    if (roles.includes("student")) notify(d, { role: "student", ref: s.id }, text, link, level);
    if (roles.includes("parent")) notify(d, { role: "parent", ref: s.parentId }, text, link, level);
  });
}

/* ---------------- lookups ---------------- */
export const batch = id => db.batches.find(b => b.id === id);
export const student = id => db.students.find(s => s.id === id);
export const parent = id => db.parents.find(p => p.id === id);
export const staff = id => db.staff.find(s => s.id === id);
export const admin = id => db.admins.find(a => a.id === id);
export function personOf(r) {
  if (!r) return null;
  return r.role === "student" ? student(r.ref) : r.role === "parent" ? parent(r.ref) : r.role === "staff" ? staff(r.ref) : r.role === "admin" ? admin(r.ref) : null;
}
export function nameOf(r) {
  if (!r) return "System";
  if (r.role === "system") return "System";
  const p = personOf(r);
  return p ? p.name : r.user || "Unknown";
}
export const userOf = (role, ref) => users.find(u => u.role === role && u.ref === ref);
export const usersList = () => users.map(({ h, salt, ...rest }) => rest);

/* ---------------- sign-in ---------------- */
export function restore() {
  // a tab's own session wins over a "remembered" one, so staff and parents can share a device
  const tabS = JSON.parse(sessionStorage.getItem(SKEY) || "null");
  const s = tabS || read(SKEY);
  if (!s || s.exp < Date.now()) { (tabS ? sessionStorage : localStorage).removeItem(SKEY); return null; }
  const u = users.find(x => x.u === s.u);
  if (!u || u.status !== "active") return null;
  me = s;
  return me;
}
export function yearAccessOpen() {
  const y = db.settings.year;
  return !y.archived && today() <= (y.accessUntil || y.end);
}
export async function login(username, password, remember) {
  const uname = String(username || "").trim().toLowerCase();
  const locks = read(LKEY) || {};
  const L = locks[uname];
  if (L && L.until > Date.now()) throw new Error(`Too many attempts. Try again in ${Math.ceil((L.until - Date.now()) / 60000)} min.`);
  const u = users.find(x => x.u === uname);
  const ok = u && (await sha256(u.salt + password)) === u.h;
  if (!ok) {
    const n = (L && L.until < Date.now() ? 0 : L?.n || 0) + 1;
    locks[uname] = { n, until: n >= 5 ? Date.now() + 5 * 60e3 : 0 };
    write(LKEY, locks);
    tx("login-fail", d => d.logins.unshift({ at: Date.now(), role: u?.role || "unknown", ref: u?.ref || null, user: uname, ok: false, device: device() }));
    throw new Error(n >= 5 ? "Too many attempts. Your sign-in is paused for 5 minutes." : "That username and password don't match. Please check and try again.");
  }
  delete locks[uname]; write(LKEY, locks);
  if (u.status === "pending") throw new Error("This account is waiting for admin approval. You'll be able to sign in once it's approved.");
  if (u.status !== "active") throw new Error("This account is disabled. Please contact the Smart Up office.");
  if ((u.role === "student" || u.role === "parent") && !yearAccessOpen()) throw new Error("Access for this academic year has ended. Please contact the Smart Up office.");
  const person = personOf({ role: u.role, ref: u.ref });
  const ttl = u.role === "parent" || u.role === "student" ? (remember ? 30 * 86400e3 : 12 * 3600e3) : 10 * 3600e3;
  me = { u: u.u, role: u.role, ref: u.ref, name: person?.name || u.u, sid: uid("sid"), exp: Date.now() + ttl, at: Date.now() };
  (remember ? localStorage : sessionStorage).setItem(SKEY, JSON.stringify(me));
  tx("login", d => {
    d.logins.unshift({ at: Date.now(), role: u.role, ref: u.ref, ok: true, device: device() });
    if (d.logins.length > 1000) d.logins.length = 1000;
    if (u.role === "staff" && !d.staffLog.some(l => l.staffId === u.ref && l.date === today())) d.staffLog.push({ staffId: u.ref, date: today(), in: nowHM(), out: "" });
    audit(d, "Signed in", `${person?.name || u.u} (${u.role})`);
  });
  heartbeat();
  return me;
}
export function logout() {
  if (me) {
    const p = read(PKEY) || {}; delete p[me.sid]; write(PKEY, p);
    if (me.role === "staff") tx("logout", d => { const l = d.staffLog.find(x => x.staffId === me.ref && x.date === today()); if (l) l.out = nowHM(); });
  }
  if (sessionStorage.getItem(SKEY)) sessionStorage.removeItem(SKEY); else localStorage.removeItem(SKEY);
  me = null;
}
function device() {
  const ua = navigator.userAgent;
  const os = /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Mac/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : "Linux";
  const br = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  return `${os} · ${br}`;
}
export async function changePassword(oldP, newP) {
  const u = users.find(x => x.u === me.u);
  if ((await sha256(u.salt + oldP)) !== u.h) throw new Error("Your current password is not correct.");
  if (newP.length < 8) throw new Error("Use at least 8 characters.");
  u.salt = uid("s"); u.h = await sha256(u.salt + newP); write(UKEY, users);
  tx("password", d => audit(d, "Changed password", me.u));
}

/* presence: each open portal tab reports every 20 s */
export function heartbeat() {
  if (!me) return;
  const p = read(PKEY) || {};
  const now = Date.now();
  p[me.sid] = { role: me.role, ref: me.ref, name: me.name, at: now };
  Object.keys(p).forEach(k => { if (now - p[k].at > 120e3) delete p[k]; });
  try { localStorage.setItem(PKEY, JSON.stringify(p)); } catch { /* ignore */ }
}
export function online() {
  const p = read(PKEY) || {};
  const now = Date.now();
  const seen = new Map();
  Object.values(p).filter(x => now - x.at < 70e3).forEach(x => seen.set(x.role + x.ref, x));
  return [...seen.values()];
}

/* ---------------- scoping: everyone sees only their own records ---------------- */
export function myStudents() {
  if (!me) return [];
  if (me.role === "parent") return db.students.filter(s => s.parentId === me.ref && s.status === "active");
  if (me.role === "student") return db.students.filter(s => s.id === me.ref);
  if (me.role === "staff") { const b = myBatchIds(); return db.students.filter(s => b.includes(s.batchId)); }
  return db.students;
}
export function myBatchIds() {
  if (!me) return [];
  if (me.role === "parent") return [...new Set(myStudents().map(s => s.batchId))];
  if (me.role === "student") return [student(me.ref)?.batchId].filter(Boolean);
  if (me.role === "staff") return [...new Set(db.timetable.filter(t => t.staffId === me.ref).map(t => t.batchId))];
  return db.batches.map(b => b.id);
}
function canSeeStudent(id) { return myStudents().some(s => s.id === id); }
function staffTeaches(batchId) { return me.role === "admin" || (me.role === "staff" && myBatchIds().includes(batchId)); }

/* ---------------- schedule ---------------- */
export function sessions({ batchIds, staffId } = {}, from = today(), to = addDays(today(), 30)) {
  const out = [];
  const H = db.settings.holidays || {};
  eachDay(from, to, d => {
    const wd = dow(d);
    db.timetable.forEach(t => {
      if (t.dow !== wd) return;
      if (batchIds && !batchIds.includes(t.batchId)) return;
      const key = `${t.id}|${d}`;
      const o = db.overrides[key] || {};
      const s = { key, ttId: t.id, batchId: t.batchId, date: d, subject: t.subject, staffId: o.staffId || t.staffId, start: o.start || t.start, end: o.end || t.end, mode: o.mode || t.mode, link: o.link ?? t.link, room: o.room ?? t.room, cancelled: !!o.cancelled || !!H[d], holiday: H[d] || "", note: o.note || "", changed: !!(o.start || o.end || o.mode || o.cancelled || o.link || o.room), changedAt: o.at };
      if (staffId && s.staffId !== staffId) return;
      out.push(s);
    });
    (db.extra || []).forEach(x => {
      if (x.date !== d) return;
      if (batchIds && !batchIds.includes(x.batchId)) return;
      if (staffId && x.staffId !== staffId) return;
      out.push({ ...x, key: `${x.id}|${d}`, extra: true, changed: true });
    });
  });
  return out.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
}
export function sessionStatus(s) {
  if (s.cancelled) return "cancelled";
  const t = today();
  if (s.date < t) return "done";
  if (s.date > t) return "upcoming";
  const n = toMin(nowHM());
  if (n < toMin(s.start)) return "upcoming";
  if (n <= toMin(s.end)) return "live";
  return "done";
}
function describeChange(s, patch) {
  const parts = [];
  if (patch.cancelled) return `${s.subject} on ${fmtDate(s.date, { day: true, noYear: true })} is cancelled.`;
  if (patch.start && patch.start !== s.start) parts.push(`starts at ${fmtTime(patch.start)}`);
  if (patch.end && patch.end !== s.end) parts.push(`ends at ${fmtTime(patch.end)}`);
  if (patch.mode && patch.mode !== s.mode) parts.push(patch.mode === "online" ? "moves online" : `is now offline${patch.room ? " in " + patch.room : ""}`);
  else if (patch.link && patch.link !== s.link) parts.push("has a new meeting link");
  else if (patch.room && patch.room !== s.room) parts.push(`moves to ${patch.room}`);
  const when = s.date === today() ? "today" : fmtDate(s.date, { day: true, noYear: true });
  return `${s.subject} (${when}) ${parts.join(", ") || "was updated"}.`;
}
export function updateSession(s, patch) {
  need("staff", "admin");
  if (me.role === "staff" && s.staffId !== me.ref) throw new Error("You can only change your own classes.");
  const mode = patch.mode || s.mode;
  if (mode === "online" && !isURL(patch.link ?? s.link)) throw new Error("Online classes need a meeting link starting with https://");
  if (patch.start && patch.end && toMin(patch.end) <= toMin(patch.start)) throw new Error("End time must be after the start time.");
  const msg = describeChange(s, patch);
  tx("session", d => {
    if (s.extra) { const x = d.extra.find(e => e.id === s.key.split("|")[0]); Object.assign(x, patch); }
    else d.overrides[s.key] = { ...(d.overrides[s.key] || {}), ...patch, by: me.ref, at: Date.now() };
    if (mode === "offline") { if (!s.extra) d.overrides[s.key].link = ""; }
    notifyBatch(d, s.batchId, ["student", "parent"], msg, "schedule", patch.cancelled || s.date === today() ? "urgent" : "info");
    audit(d, "Changed class", `${batch(s.batchId).name} · ${msg}`);
  });
  return msg;
}
export function updateRecurring(ttId, patch) {
  need("staff", "admin");
  const t = db.timetable.find(x => x.id === ttId);
  if (me.role === "staff" && t.staffId !== me.ref) throw new Error("You can only change your own classes.");
  const mode = patch.mode || t.mode;
  if (mode === "online" && !isURL(patch.link ?? t.link)) throw new Error("Online classes need a meeting link starting with https://");
  tx("timetable", d => {
    const x = d.timetable.find(y => y.id === ttId);
    Object.assign(x, patch);
    if (x.mode === "offline") x.link = "";
    const msg = `Weekly timetable updated: ${x.subject} on ${["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"][x.dow]} is now ${fmtTime(x.start)}–${fmtTime(x.end)}${x.mode === "online" ? " (online)" : ""}.`;
    notifyBatch(d, x.batchId, ["student", "parent"], msg, "schedule");
    audit(d, "Changed weekly timetable", `${batch(x.batchId).name} · ${msg}`);
  });
}
export function addExtraSession(x) {
  need("staff", "admin");
  if (!staffTeaches(x.batchId)) throw new Error("You don't teach this class.");
  if (x.mode === "online" && !isURL(x.link)) throw new Error("Online classes need a meeting link starting with https://");
  if (toMin(x.end) <= toMin(x.start)) throw new Error("End time must be after the start time.");
  tx("extra", d => {
    d.extra = d.extra || [];
    const rec = { id: uid("x"), ...x, staffId: me.role === "staff" ? me.ref : x.staffId, room: x.mode === "offline" ? x.room || batch(x.batchId).room : "", link: x.mode === "online" ? x.link : "", by: me.ref, at: Date.now() };
    d.extra.push(rec);
    const msg = `Extra ${x.subject} class on ${fmtDate(x.date, { day: true, noYear: true })}, ${fmtTime(x.start)}–${fmtTime(x.end)}${x.mode === "online" ? " (online)" : ""}.`;
    notifyBatch(d, x.batchId, ["student", "parent"], msg, "schedule");
    audit(d, "Added extra class", `${batch(x.batchId).name} · ${msg}`);
  });
}

/* ---------------- attendance ---------------- */
export const ATT = { P: "Present", A: "Absent", L: "Late", NJ: "Not joined yet" };
export function classDays(batchId, from, to) {
  const days = new Set(db.timetable.filter(t => t.batchId === batchId).map(t => t.dow));
  const out = [];
  const H = db.settings.holidays || {};
  eachDay(from, to, d => { if (days.has(dow(d)) && !H[d]) out.push(d); });
  (db.extra || []).filter(x => x.batchId === batchId && x.date >= from && x.date <= to && !out.includes(x.date)).forEach(x => out.push(x.date));
  return out.sort();
}
export function attendanceOf(studentId, from, to) {
  const s = student(studentId);
  if (!s) return [];
  const row = db.attendance[s.batchId] || {};
  return classDays(s.batchId, from, to).map(d => ({ date: d, status: d < s.joined ? "NJ" : row[d]?.[studentId] || (d <= today() ? "" : "future") }));
}
export function attStats(list) {
  const c = { P: 0, A: 0, L: 0, NJ: 0, "": 0 };
  list.forEach(x => { if (x.status in c) c[x.status]++; });
  const counted = c.P + c.A + c.L;
  return { ...c, counted, rate: counted ? Math.round(((c.P + c.L) / counted) * 100) : 0 };
}
export function saveAttendance(batchId, date, row) {
  need("staff", "admin");
  if (!staffTeaches(batchId)) throw new Error("You don't teach this class.");
  if (date > today()) throw new Error("Attendance can't be marked for a future date.");
  tx("attendance", d => {
    d.attendance[batchId] = d.attendance[batchId] || {};
    const prev = d.attendance[batchId][date] || {};
    d.attendance[batchId][date] = { ...prev, ...row };
    d.attMeta[`${batchId}|${date}`] = { by: me.ref, role: me.role, at: Date.now() };
    Object.entries(row).forEach(([sid, st]) => {
      if (prev[sid] === st) return;
      const s = d.students.find(x => x.id === sid);
      if (!s) return;
      const when = date === today() ? "today" : fmtDate(date, { noYear: true });
      if (st === "A") notify(d, { role: "parent", ref: s.parentId }, `${s.name.split(" ")[0]} was marked absent ${when}.`, "attendance", "urgent");
      if (st === "L") notify(d, { role: "parent", ref: s.parentId }, `${s.name.split(" ")[0]} was marked late ${when}.`, "attendance");
      if (prev[sid] && prev[sid] !== st) notify(d, { role: "parent", ref: s.parentId }, `Attendance for ${s.name.split(" ")[0]} on ${fmtDate(date, { noYear: true })} was corrected to ${ATT[st]}.`, "attendance");
    });
    audit(d, "Marked attendance", `${batch(batchId).name} · ${fmtDate(date)} · ${Object.values(row).filter(v => v === "P").length} present, ${Object.values(row).filter(v => v === "A").length} absent, ${Object.values(row).filter(v => v === "L").length} late`);
  });
}
export function markNotJoined(studentId, from, to) {
  need("staff", "admin");
  const s = student(studentId);
  if (!staffTeaches(s.batchId)) throw new Error("You don't teach this class.");
  tx("attendance", d => {
    const days = classDays(s.batchId, from, to);
    d.attendance[s.batchId] = d.attendance[s.batchId] || {};
    days.forEach(day => { d.attendance[s.batchId][day] = { ...(d.attendance[s.batchId][day] || {}), [studentId]: "NJ" }; });
    audit(d, "Marked 'not joined'", `${s.name} · ${fmtDate(from)} – ${fmtDate(to)} (${days.length} class days)`);
  });
}

/* ---------------- exams, marks, ranking, answer scripts ---------------- */
export function examsFor(batchIds) { return db.exams.filter(e => batchIds.includes(e.batchId)).sort((a, b) => a.date.localeCompare(b.date)); }
export function ranking(exam) {
  const rows = Object.entries(exam.marks || {}).map(([sid, m]) => ({ student: student(sid), marks: m, pct: Math.round((m / exam.max) * 100) })).filter(r => r.student);
  rows.sort((a, b) => b.marks - a.marks);
  let rank = 0, prev = null;
  rows.forEach((r, i) => { if (r.marks !== prev) rank = i + 1; r.rank = rank; prev = r.marks; });
  return rows;
}
export function createExam(x) {
  need("staff", "admin");
  if (!staffTeaches(x.batchId)) throw new Error("You don't teach this class.");
  if (!(x.max > 0)) throw new Error("Enter the maximum marks.");
  tx("exam", d => {
    d.exams.push({ id: uid("e"), batchId: x.batchId, subject: x.subject, title: x.title, type: x.type || "unit", date: x.date, start: x.start || "10:00", max: +x.max, status: "upcoming", marks: {}, by: me.ref, createdAt: Date.now() });
    notifyBatch(d, x.batchId, ["student", "parent"], `New exam: ${x.subject} — ${x.title} on ${fmtDate(x.date, { day: true, noYear: true })}.`, "exams");
    audit(d, "Scheduled exam", `${batch(x.batchId).name} · ${x.subject} · ${x.title} · ${fmtDate(x.date)}`);
  });
}
export function updateExam(id, patch) {
  need("staff", "admin");
  const e = db.exams.find(x => x.id === id);
  if (!staffTeaches(e.batchId)) throw new Error("You don't teach this class.");
  tx("exam", d => {
    const x = d.exams.find(y => y.id === id);
    const moved = patch.date && patch.date !== x.date;
    Object.assign(x, patch);
    if (moved) notifyBatch(d, x.batchId, ["student", "parent"], `${x.subject} ${x.title} moved to ${fmtDate(x.date, { day: true, noYear: true })}.`, "exams", "urgent");
    audit(d, "Updated exam", `${batch(x.batchId).name} · ${x.subject} · ${x.title}`);
  });
}
export function saveMarks(id, marks, publish) {
  need("staff", "admin");
  const e = db.exams.find(x => x.id === id);
  if (!staffTeaches(e.batchId)) throw new Error("You don't teach this class.");
  for (const [sid, m] of Object.entries(marks)) if (m !== "" && (isNaN(m) || m < 0 || m > e.max)) throw new Error(`Marks must be between 0 and ${e.max} (${student(sid)?.name}).`);
  tx("marks", d => {
    const x = d.exams.find(y => y.id === id);
    x.marks = Object.fromEntries(Object.entries(marks).filter(([, m]) => m !== "").map(([k, m]) => [k, +m]));
    if (x.status === "upcoming" && x.date <= today()) x.status = "completed";
    if (publish) {
      x.status = "published"; x.publishedAt = Date.now();
      notifyBatch(d, x.batchId, ["student", "parent"], `Results published: ${x.subject} — ${x.title}.`, "results");
    }
    audit(d, publish ? "Published results" : "Saved marks", `${batch(x.batchId).name} · ${x.subject} · ${x.title} (${Object.keys(x.marks).length} students)`);
  });
}
export function attachPaper(examId, studentId, fileId) {
  need("staff", "admin");
  const e = db.exams.find(x => x.id === examId);
  if (!staffTeaches(e.batchId)) throw new Error("You don't teach this class.");
  tx("paper", d => {
    d.papers[`${examId}|${studentId}`] = fileId;
    audit(d, "Uploaded answer script", `${student(studentId).name} · ${e.subject} · ${e.title}`);
  });
}
export function requestPaper(examId, studentId) {
  need("parent", "student");
  if (!canSeeStudent(studentId)) throw new Error("Not allowed.");
  if (db.paperReq.some(r => r.examId === examId && r.studentId === studentId && r.status === "pending")) throw new Error("You've already requested this script.");
  const e = db.exams.find(x => x.id === examId);
  tx("paper-req", d => {
    d.paperReq.push({ id: uid("pr"), examId, studentId, by: { role: me.role, ref: me.ref }, at: Date.now(), status: "pending" });
    notify(d, { role: "staff", ref: e.by }, `${me.name} requested the ${e.subject} answer script of ${student(studentId).name} (${e.title}).`, "papers");
    audit(d, "Requested answer script", `${student(studentId).name} · ${e.subject} · ${e.title}`);
  });
}
export function decidePaper(reqId, approve) {
  need("staff", "admin");
  const r = db.paperReq.find(x => x.id === reqId);
  const e = db.exams.find(x => x.id === r.examId);
  if (!staffTeaches(e.batchId)) throw new Error("You don't teach this class.");
  if (approve && !db.papers[`${r.examId}|${r.studentId}`]) throw new Error("Upload the answer script first, then approve.");
  tx("paper-req", d => {
    const x = d.paperReq.find(y => y.id === reqId);
    x.status = approve ? "approved" : "declined"; x.decidedBy = me.ref; x.decidedAt = Date.now();
    notify(d, x.by, approve ? `The ${e.subject} answer script (${e.title}) is ready to view.` : `Your request for the ${e.subject} answer script was declined. Please contact the teacher.`, "papers");
    audit(d, approve ? "Shared answer script" : "Declined script request", `${student(x.studentId).name} · ${e.subject} · ${e.title}`);
  });
}
export function paperAccess(examId, studentId) {
  if (me.role === "staff" || me.role === "admin") return db.papers[`${examId}|${studentId}`] ? "ok" : "none";
  if (!canSeeStudent(studentId)) return "denied";
  const r = db.paperReq.filter(x => x.examId === examId && x.studentId === studentId).slice(-1)[0];
  if (!r) return "request";
  if (r.status === "approved") return db.papers[`${examId}|${studentId}`] ? "ok" : "pending";
  return r.status; // pending | declined
}

/* ---------------- fees: invoice-only, two-step approval ---------------- */
export function invoicesFor(studentIds) { return db.invoices.filter(i => studentIds.includes(i.studentId)).sort((a, b) => b.issued.localeCompare(a.issued)); }
export function nextInvoiceNo(d = db) {
  const n = d.invoices.length + 1;
  return `SU/${d.settings.year.label.replace("–", "-")}/${String(n).padStart(4, "0")}`;
}
export function createInvoice({ studentId, title, items, due }) {
  need("staff", "admin");
  const s = student(studentId);
  if (!s || !staffTeaches(s.batchId)) throw new Error("Choose a student from your classes.");
  const total = items.reduce((a, x) => a + (+x.amt || 0), 0);
  if (!(total > 0)) throw new Error("Add at least one item with an amount.");
  return tx("invoice", d => {
    const id = uid("inv");
    const rec = { id, no: nextInvoiceNo(d), studentId, title: title || "Tuition fee", items: items.map(x => ({ d: x.d, amt: +x.amt })), total, issued: today(), due, status: me.role === "admin" ? "unpaid" : "draft", createdBy: me.ref, createdAt: Date.now() };
    d.invoices.push(rec);
    if (me.role === "admin") notify(d, { role: "parent", ref: s.parentId }, `New invoice ${rec.no}: ₹${total.toLocaleString("en-IN")} due ${fmtDate(due, { noYear: true })}.`, "fees");
    else d.approvals.push({ id: uid("ap"), type: "invoice", ref: id, by: { role: me.role, ref: me.ref }, at: Date.now(), status: "pending" });
    audit(d, "Created invoice", `${rec.no} · ${s.name} · ₹${total.toLocaleString("en-IN")}${me.role === "staff" ? " (waiting for admin approval)" : ""}`);
    return rec;
  });
}
export function recordPayment(invoiceId, { mode, ref, date }) {
  need("staff", "admin");
  const inv = db.invoices.find(x => x.id === invoiceId);
  const s = student(inv.studentId);
  if (!staffTeaches(s.batchId)) throw new Error("Not allowed.");
  if (inv.status !== "unpaid") throw new Error("Payments can only be recorded against an unpaid invoice.");
  if (!ref || ref.trim().length < 4) throw new Error("Enter the receipt number or transaction reference.");
  if (date > today()) throw new Error("Payment date can't be in the future.");
  tx("payment", d => {
    const x = d.invoices.find(y => y.id === invoiceId);
    x.payment = { mode, ref: ref.trim(), date, amount: x.total, by: me.ref, role: me.role, at: Date.now() };
    x.status = "pending";
    d.approvals.push({ id: uid("ap"), type: "payment", ref: invoiceId, by: { role: me.role, ref: me.ref }, at: Date.now(), status: "pending" });
    notify(d, { role: "admin", ref: "a1" }, `Payment for ${x.no} (${s.name}, ₹${x.total.toLocaleString("en-IN")}) needs your approval.`, "approvals", "urgent");
    audit(d, "Recorded payment", `${x.no} · ${s.name} · ${mode} · ${ref} — waiting for admin approval`);
  });
}

/* ---------------- admissions (new student + parent dashboards) ---------------- */
function slug(s) { return s.toLowerCase().replace(/[^a-z ]/g, "").trim().split(/\s+/).slice(0, 2).join("."); }
function tempPass() { const c = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789"; let p = ""; const r = crypto.getRandomValues(new Uint32Array(10)); r.forEach(v => (p += c[v % c.length])); return p; }
export async function createAdmission(f) {
  need("staff", "admin");
  if (!f.name || !f.batchId || !f.parentName || !f.parentPhone) throw new Error("Fill in the student's name, class, parent's name and phone.");
  if (!staffTeaches(f.batchId)) throw new Error("You can only add students to your classes.");
  const pending = me.role === "staff";
  const sid = uid("s"), pid = uid("p");
  let su = slug(f.name) || "student", pu = f.parentPhone.replace(/\D/g, "").slice(-10);
  while (users.some(u => u.u === su)) su += Math.floor(Math.random() * 10);
  if (!pu || users.some(u => u.u === pu)) pu = slug(f.parentName) + Math.floor(Math.random() * 90 + 10);
  const sp = tempPass(), pp = tempPass();
  for (const [u, p, role, ref] of [[su, sp, "student", sid], [pu, pp, "parent", pid]]) {
    const salt = uid("s");
    users.push({ u, salt, h: await sha256(salt + p), role, ref, status: pending ? "pending" : "active", created: Date.now(), mustChange: true });
  }
  write(UKEY, users);
  tx("admission", d => {
    d.students.push({ id: sid, name: f.name.trim(), batchId: f.batchId, parentId: pid, admNo: pending ? "SU-PENDING" : `SU-${d.settings.year.start.slice(2, 4)}-${String(d.students.length + 1).padStart(4, "0")}`, dob: f.dob || "", school: f.school || "", joined: f.joined || today(), status: pending ? "pending" : "active", ability: 0.7, reliability: 0.95, createdBy: me.ref, createdAt: Date.now(), approvedBy: pending ? null : me.ref });
    d.parents.push({ id: pid, name: f.parentName.trim(), phone: f.parentPhone.trim(), email: f.parentEmail || "", studentIds: [sid], status: pending ? "pending" : "active" });
    if (pending) {
      d.approvals.push({ id: uid("ap"), type: "account", ref: sid, by: { role: me.role, ref: me.ref }, at: Date.now(), status: "pending" });
      notify(d, { role: "admin", ref: "a1" }, `New admission (${f.name}) needs approval to go live.`, "approvals", "urgent");
    }
    audit(d, "Created admission", `${f.name} (${batch(f.batchId).name})${pending ? " — sent for admin approval" : " — live"}`);
  });
  return { student: { u: su, p: sp }, parent: { u: pu, p: pp }, pending };
}

/* ---------------- approvals (admin = final authority) ---------------- */
export function decide(approvalId, approve, note = "") {
  need("admin");
  const a = db.approvals.find(x => x.id === approvalId);
  if (!a || a.status !== "pending") throw new Error("This request was already handled.");
  if (a.type === "account") {
    users.forEach(u => {
      const s = student(a.ref);
      if ((u.role === "student" && u.ref === a.ref) || (u.role === "parent" && u.ref === s?.parentId)) u.status = approve ? "active" : "disabled";
    });
    write(UKEY, users);
  }
  tx("approval", d => {
    const x = d.approvals.find(y => y.id === approvalId);
    x.status = approve ? "approved" : "rejected"; x.decidedAt = Date.now(); x.note = note; x.decidedBy = me.ref;
    if (x.type === "payment") {
      const inv = d.invoices.find(i => i.id === x.ref);
      const s = d.students.find(y => y.id === inv.studentId);
      if (approve) {
        inv.status = "paid"; inv.approval = { by: me.ref, at: Date.now() };
        notify(d, { role: "parent", ref: s.parentId }, `Payment received for ${inv.no} (₹${inv.total.toLocaleString("en-IN")}). Thank you! Your receipt is ready.`, "fees");
      } else {
        inv.status = "unpaid"; inv.rejected = { by: me.ref, at: Date.now(), note, payment: inv.payment }; delete inv.payment;
      }
      notify(d, x.by, `${approve ? "Approved" : "Rejected"}: payment for ${inv.no}${note ? " — " + note : ""}.`, "fees", approve ? "info" : "urgent");
      audit(d, approve ? "Approved payment" : "Rejected payment", `${inv.no} · ${s.name} · ₹${inv.total.toLocaleString("en-IN")}${note ? " · " + note : ""}`);
    }
    if (x.type === "invoice") {
      const inv = d.invoices.find(i => i.id === x.ref);
      const s = d.students.find(y => y.id === inv.studentId);
      inv.status = approve ? "unpaid" : "void";
      if (approve) notify(d, { role: "parent", ref: s.parentId }, `New invoice ${inv.no}: ₹${inv.total.toLocaleString("en-IN")} due ${fmtDate(inv.due, { noYear: true })}.`, "fees");
      notify(d, x.by, `${approve ? "Approved" : "Rejected"}: invoice ${inv.no}${note ? " — " + note : ""}.`, "fees");
      audit(d, approve ? "Approved invoice" : "Rejected invoice", `${inv.no} · ${s.name}`);
    }
    if (x.type === "account") {
      const s = d.students.find(y => y.id === x.ref);
      const p = d.parents.find(y => y.id === s.parentId);
      s.status = p.status = approve ? "active" : "rejected"; s.approvedBy = me.ref;
      if (approve) s.admNo = `SU-${d.settings.year.start.slice(2, 4)}-${String(d.students.filter(y => y.status === "active").length).padStart(4, "0")}`;
      notify(d, x.by, `${approve ? "Approved — now live" : "Rejected"}: admission of ${s.name}${note ? " — " + note : ""}.`, "students");
      audit(d, approve ? "Approved admission" : "Rejected admission", `${s.name} · ${batch(s.batchId).name}`);
    }
  });
}

/* ---------------- notices & notifications ---------------- */
export function createNotice(n) {
  need("staff", "admin");
  if (!n.title) throw new Error("Add a title.");
  if (me.role === "staff" && n.batchIds.some(b => b === "all" || !myBatchIds().includes(b))) throw new Error("Staff can post notices only to their own classes.");
  tx("notice", d => {
    d.notices.unshift({ id: uid("n"), ...n, by: { role: me.role, ref: me.ref }, at: Date.now() });
    const targets = n.batchIds.includes("all") ? d.batches.map(b => b.id) : n.batchIds;
    targets.forEach(b => notifyBatch(d, b, n.roles, (n.level === "urgent" ? "URGENT: " : "") + n.title, "home", n.level));
    audit(d, "Published notice", `${n.title} (${n.level}) → ${n.batchIds.includes("all") ? "all classes" : n.batchIds.map(b => batch(b).short).join(", ")}`);
  });
}
export function deleteNotice(id) {
  need("staff", "admin");
  const n = db.notices.find(x => x.id === id);
  if (me.role === "staff" && !(n.by.role === "staff" && n.by.ref === me.ref)) throw new Error("You can remove only your own notices.");
  tx("notice", d => { d.notices = d.notices.filter(x => x.id !== id); audit(d, "Removed notice", n.title); });
}
export function noticesForMe() {
  const b = myBatchIds();
  const t = today();
  return db.notices.filter(n => (!n.until || n.until >= t) && (me.role === "admin" || me.role === "staff" || n.roles.includes(me.role)) && (me.role === "admin" || n.batchIds.includes("all") || n.batchIds.some(x => b.includes(x))));
}
export function myNotifications() { return db.notifications.filter(n => n.to.role === me.role && n.to.ref === me.ref); }
export function markRead(all, id) {
  tx("read", d => d.notifications.forEach(n => { if (n.to.role === me.role && n.to.ref === me.ref && (all || n.id === id)) n.read = true; }));
}

/* ---------------- study materials ---------------- */
export function addMaterial(m) {
  need("staff", "admin");
  if (!staffTeaches(m.batchId)) throw new Error("You don't teach this class.");
  tx("material", d => {
    d.materials.unshift({ id: uid("m"), ...m, by: me.ref, at: Date.now() });
    notifyBatch(d, m.batchId, ["student", "parent"], `New study material in ${m.subject}${m.chapter ? " · " + m.chapter : ""}: ${m.title}`, "materials");
    audit(d, "Uploaded study material", `${batch(m.batchId).name} · ${m.subject} · ${m.title}`);
  });
}
export function deleteMaterial(id) {
  need("staff", "admin");
  const m = db.materials.find(x => x.id === id);
  if (me.role === "staff" && m.by !== me.ref) throw new Error("You can remove only your own uploads.");
  tx("material", d => { d.materials = d.materials.filter(x => x.id !== id); audit(d, "Removed study material", m.title); });
}

/* ---------------- anonymous class feedback ---------------- */
export function feedbackPending() {
  if (me.role !== "student") return [];
  const s = student(me.ref);
  const list = sessions({ batchIds: [s.batchId] }, addDays(today(), -2), today()).filter(x => !x.cancelled && sessionStatus(x) === "done");
  return list.filter(x => !db.fbDone.includes(String(hashStr(x.key + "|" + me.ref))));
}
export function submitFeedback(sess, ratings, comment) {
  need("student");
  const mark = String(hashStr(sess.key + "|" + me.ref)); // one-way marker so the entry stays anonymous
  if (db.fbDone.includes(mark)) throw new Error("You've already given feedback for this class.");
  tx("feedback", d => {
    d.fbDone.push(mark);
    d.feedback.push({ id: uid("fb"), sessionKey: sess.key, batchId: sess.batchId, subject: sess.subject, staffId: sess.staffId, date: sess.date, ratings, comment: String(comment || "").slice(0, 500), at: Date.now() });
  });
}

/* ---------------- help requests, messages, complaints, reviews ---------------- */
export function createAssist(staffId, subject, text) {
  need("student");
  if (!text.trim()) throw new Error("Type your question.");
  tx("assist", d => {
    d.assist.unshift({ id: uid("as"), studentId: me.ref, staffId, subject, text: text.trim(), status: "open", at: Date.now(), replies: [] });
    notify(d, { role: "staff", ref: staffId }, `${student(me.ref).name} asked for help in ${subject}.`, "assist");
    audit(d, "Asked for help", `${subject} → ${staff(staffId).name}`);
  });
}
export function replyAssist(id, text, close) {
  need("staff", "student", "admin");
  tx("assist", d => {
    const a = d.assist.find(x => x.id === id);
    if (me.role === "student" && a.studentId !== me.ref) throw new Error("Not allowed.");
    if (me.role === "staff" && a.staffId !== me.ref) throw new Error("Not allowed.");
    if (text) a.replies.push({ from: me.role, ref: me.ref, text, at: Date.now() });
    a.status = close ? "closed" : me.role === "student" ? "open" : "answered";
    if (me.role !== "student") notify(d, { role: "student", ref: a.studentId }, `${staff(a.staffId).name} replied to your ${a.subject} question.`, "assist");
    else notify(d, { role: "staff", ref: a.staffId }, `${student(a.studentId).name} replied in a help request.`, "assist");
  });
}
export function threadsForMe() {
  return db.threads.filter(t => me.role === "admin" ? (t.kind !== "parent-staff" || t.a.role === "admin" || t.b.role === "admin") : [t.a, t.b].some(p => p.role === me.role && p.ref === me.ref)).sort((a, b) => b.msgs.slice(-1)[0].at - a.msgs.slice(-1)[0].at);
}
export function newThread(to, subject, text, priority = "normal") {
  need("parent", "staff", "admin", "student");
  if (me.role === "parent" && to.role === "staff") {
    const ok = db.timetable.some(t => t.staffId === to.ref && myBatchIds().includes(t.batchId));
    if (!ok) throw new Error("You can message your child's teachers only.");
  }
  if (!text.trim()) throw new Error("Type a message.");
  return tx("thread", d => {
    const parentSide = me.role === "parent" || to.role === "parent";
    const adminSide = me.role === "admin" || to.role === "admin";
    const kind = parentSide ? (adminSide ? "parent-admin" : "parent-staff") : "staff-admin";
    const t = { id: uid("th"), kind, a: { role: me.role, ref: me.ref }, b: to, subject: subject || "Message", priority, status: "open", msgs: [{ from: { role: me.role, ref: me.ref }, text: text.trim(), at: Date.now() }] };
    d.threads.unshift(t);
    notify(d, to, `${priority === "urgent" ? "URGENT — " : ""}New message from ${me.name}: ${t.subject}`, "messages", priority === "urgent" ? "urgent" : "info");
    audit(d, priority === "urgent" ? "Sent urgent request" : "Sent message", `${t.subject} → ${nameOf(to)}`);
    return t;
  });
}
export function replyThread(id, text, resolve) {
  tx("thread", d => {
    const t = d.threads.find(x => x.id === id);
    const mine = [t.a, t.b].some(p => p.role === me.role && p.ref === me.ref) || me.role === "admin";
    if (!mine) throw new Error("Not allowed.");
    if (text) t.msgs.push({ from: { role: me.role, ref: me.ref }, text, at: Date.now() });
    if (resolve) t.status = "resolved";
    const other = t.a.role === me.role && t.a.ref === me.ref ? t.b : t.a;
    notify(d, other, resolve ? `Resolved: ${t.subject}` : `${me.name} replied: ${t.subject}`, "messages");
    if (resolve) audit(d, "Resolved request", t.subject);
  });
}
export function createComplaint(c) {
  need("parent");
  if (!canSeeStudent(c.studentId)) throw new Error("Not allowed.");
  tx("complaint", d => {
    d.complaints.unshift({ id: uid("c"), parentId: me.ref, ...c, status: "open", at: Date.now() });
    notify(d, { role: "admin", ref: "a1" }, `New ${c.priority === "high" ? "high-priority " : ""}complaint from ${me.name}: ${c.category}`, "complaints", c.priority === "high" ? "urgent" : "info");
    audit(d, "Raised complaint", `${c.category} · ${c.priority}`);
  });
}
export function respondComplaint(id, response, status) {
  need("admin");
  tx("complaint", d => {
    const c = d.complaints.find(x => x.id === id);
    c.response = response; c.status = status; c.respondedAt = Date.now();
    notify(d, { role: "parent", ref: c.parentId }, `Update on your complaint (${c.category}): ${status}.`, "complaints");
    audit(d, "Responded to complaint", `${c.category} → ${status}`);
  });
}
export function submitReview(r) {
  need("parent");
  const m = monthKey(today());
  if (db.reviews.some(x => x.parentId === me.ref && x.staffId === r.staffId && x.month === m)) throw new Error("You've already reviewed this teacher this month.");
  tx("review", d => { d.reviews.push({ id: uid("rv"), parentId: me.ref, month: m, at: Date.now(), ...r }); audit(d, "Submitted teacher review", staff(r.staffId).name); });
}

/* ---------------- staff tools ---------------- */
export function savePlan(p) {
  need("staff", "admin");
  tx("plan", d => {
    if (p.id) Object.assign(d.plans.find(x => x.id === p.id), p);
    else d.plans.push({ id: uid("pl"), staffId: me.ref, ...p });
    audit(d, p.id ? "Updated lesson plan" : "Added lesson plan", `${batch(p.batchId).short} · ${p.subject} · ${p.chapter || p.objectives}`);
  });
}
export function reportIncident(i) {
  tx("incident", d => {
    const dup = d.incidents.find(x => x.status === "open" && x.message === i.message);
    if (dup) { dup.count = (dup.count || 1) + 1; dup.at = Date.now(); return; }
    d.incidents.unshift({ id: uid("in"), at: Date.now(), status: "open", level: "warning", source: "Sentinel", ...i });
    if (i.level === "critical") notify(d, { role: "admin", ref: "a1" }, `System alert: ${i.message}`, "health", "urgent");
  });
}
export function resolveIncident(id, fix) { need("admin"); tx("incident", d => { const x = d.incidents.find(y => y.id === id); x.status = "resolved"; if (fix) x.fix = fix; audit(d, "Resolved system alert", x.message); }); }

/* ---------------- admin: records, access, academic year ---------------- */
export function updateRecord(coll, id, patch) {
  need("admin");
  tx("record", d => { const r = d[coll].find(x => x.id === id); Object.assign(r, patch); audit(d, "Edited " + coll.replace(/s$/, ""), `${r.name || r.title || id}: ${Object.keys(patch).join(", ")}`); });
}
export function deleteRecord(coll, id) {
  need("admin");
  tx("record", d => {
    const r = d[coll].find(x => x.id === id);
    d[coll] = d[coll].filter(x => x.id !== id);
    if (coll === "exams") { /* keep requests history */ }
    audit(d, "Deleted " + coll.replace(/s$/, ""), r?.name || r?.title || r?.no || id);
  });
}
export function setUserStatus(role, ref, status) {
  need("admin");
  users.forEach(u => { if (u.role === role && u.ref === ref) u.status = status; });
  write(UKEY, users);
  tx("user", d => audit(d, status === "active" ? "Enabled sign-in" : "Disabled sign-in", `${nameOf({ role, ref })} (${role})`));
}
export async function resetPassword(role, ref) {
  need("admin");
  const u = users.find(x => x.role === role && x.ref === ref);
  if (!u) throw new Error("This person has no sign-in account yet.");
  const p = tempPass();
  u.salt = uid("s"); u.h = await sha256(u.salt + p); u.mustChange = true; write(UKEY, users);
  tx("user", d => audit(d, "Reset password", `${nameOf({ role, ref })} (${role})`));
  return { u: u.u, p };
}
export function setYear(patch) {
  need("admin");
  tx("settings", d => { Object.assign(d.settings.year, patch); audit(d, "Changed academic year settings", Object.entries(patch).map(([k, v]) => `${k}: ${v || "—"}`).join(", ")); });
}
/** End the academic year: archive this year's records, close student/parent access. */
export function endYear() {
  need("admin");
  const snapshot = JSON.stringify({ year: db.settings.year, students: db.students, parents: db.parents, attendance: db.attendance, exams: db.exams, invoices: db.invoices, feedback: db.feedback });
  users.forEach(u => { if (u.role === "student" || u.role === "parent") u.status = "disabled"; });
  write(UKEY, users);
  tx("year", d => {
    d.archives.unshift({ id: uid("ar"), label: d.settings.year.label, at: Date.now(), size: snapshot.length, by: me.ref });
    try { localStorage.setItem("su-portal-archive-" + d.settings.year.label, snapshot); } catch { /* storage full: admin can still download */ }
    const ny = academicYear(addDays(d.settings.year.end, 1));
    d.settings.year = { ...ny, accessUntil: ny.end, purgeOn: "" };
    d.attendance = {}; d.attMeta = {}; d.exams = []; d.papers = {}; d.paperReq = []; d.invoices = []; d.approvals = d.approvals.filter(a => a.status === "pending" && a.type === "account");
    d.feedback = []; d.fbDone = []; d.assist = []; d.notices = []; d.overrides = {}; d.extra = [];
    d.students.forEach(s => { if (s.status === "active") s.status = "archived"; });
    d.parents.forEach(p => { if (p.status === "active") p.status = "archived"; });
    audit(d, "Closed academic year", `Archived ${snapshot.length.toLocaleString()} bytes of records; student & parent access closed`);
  });
  return snapshot;
}
export function exportData() { need("admin"); return JSON.stringify(db, null, 1); }

/* ---------------- admin: staff, classes, timetable ---------------- */
export async function createStaff(f) {
  need("admin");
  if (!f.name || !f.subjects) throw new Error("Enter the name and subjects.");
  const id = "t" + (Math.max(0, ...db.staff.map(s => +s.id.slice(1) || 0)) + 1);
  let u = "staff" + id.slice(1);
  while (users.some(x => x.u === u)) u += "x";
  const p = tempPass(), salt = uid("s");
  users.push({ u, salt, h: await sha256(salt + p), role: "staff", ref: id, status: "active", created: Date.now(), mustChange: true });
  write(UKEY, users);
  tx("staff", d => {
    d.staff.push({ id, name: f.name.trim(), designation: f.designation || "Faculty", subjects: f.subjects.split(",").map(s => s.trim()).filter(Boolean), phone: f.phone || "", email: f.email || "", joined: f.joined || today(), base: +f.base || 0, allowance: +f.allowance || 0, qual: f.qual || "", photo: avatar(f.name), status: "active" });
    audit(d, "Added staff member", `${f.name} (${f.designation || "Faculty"})`);
  });
  return { u, p };
}
export function createBatch(f) {
  need("admin");
  const books = (self.SU_SYLLABUS?.books || []).filter(b => b.b === f.board && b.c === +f.cls && (!f.stream || !b.s || b.s === f.stream));
  const subjects = {};
  books.forEach(b => { const key = b.t.startsWith("Social Science") ? "Social Science" : b.t.startsWith("Biology") ? "Biology" : b.t === "Basic Science" || b.t === "Exploration" ? (b.t === "Exploration" ? "Science" : "Basic Science") : b.t === "Ganita Manjari" ? "Mathematics" : b.t.startsWith("Understanding Society") ? "Social Science" : b.t; (subjects[key] ||= []).push(b.t); });
  if (!Object.keys(subjects).length) throw new Error("No textbooks found for that class and syllabus.");
  subjects.English = subjects.English || [];
  const id = "b" + uid("").slice(1, 7);
  const name = `${+f.cls >= 11 ? (+f.cls === 11 ? "Plus One" : "Plus Two") : "Class " + f.cls} · ${f.board === "kerala" ? "Kerala State" : "CBSE"}${f.stream ? " · " + { sci: "Science", com: "Commerce", hum: "Humanities" }[f.stream] : ""}`;
  tx("batch", d => {
    d.batches.push({ id, name, short: `${+f.cls >= 11 ? "+" + (+f.cls - 10) : f.cls} ${f.board === "kerala" ? "Kerala" : "CBSE"}${f.stream ? " " + f.stream[0].toUpperCase() + f.stream.slice(1, 3) : ""}`, cls: +f.cls, board: f.board, stream: f.stream || null, room: f.room || "Room 1", fee: +f.fee || 0, subjects });
    audit(d, "Created class", `${name} · ${Object.keys(subjects).length} subjects from the syllabus`);
  });
  return id;
}
export function clashes(t, ignoreId) {
  return db.timetable.filter(x => x.id !== ignoreId && x.dow === +t.dow && toMin(x.start) < toMin(t.end) && toMin(t.start) < toMin(x.end) && (x.staffId === t.staffId || x.batchId === t.batchId));
}
export function addTimetable(t) {
  need("admin");
  if (t.mode === "online" && !isURL(t.link)) throw new Error("Online classes need a meeting link starting with https://");
  if (toMin(t.end) <= toMin(t.start)) throw new Error("End time must be after the start time.");
  const c = clashes(t);
  if (c.length) throw new Error(`Clash with ${c.map(x => `${x.subject} (${batch(x.batchId).short}, ${staff(x.staffId).name}) ${x.start}–${x.end}`).join("; ")}.`);
  tx("timetable", d => {
    const b = d.batches.find(x => x.id === t.batchId);
    d.timetable.push({ id: uid("tt"), batchId: t.batchId, dow: +t.dow, subject: t.subject, staffId: t.staffId, start: t.start, end: t.end, mode: t.mode, link: t.mode === "online" ? t.link : "", room: t.mode === "offline" ? t.room || b.room : "" });
    notifyBatch(d, t.batchId, ["student", "parent"], `New weekly class: ${t.subject} on ${["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"][+t.dow]}, ${fmtTime(t.start)}–${fmtTime(t.end)}.`, "schedule");
    audit(d, "Added timetable slot", `${b.short} · ${t.subject} · ${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][+t.dow]} ${t.start}–${t.end}`);
  });
}
export function deleteTimetable(id) {
  need("admin");
  const t = db.timetable.find(x => x.id === id);
  tx("timetable", d => {
    d.timetable = d.timetable.filter(x => x.id !== id);
    notifyBatch(d, t.batchId, ["student", "parent"], `Weekly ${t.subject} class on ${["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"][t.dow]} at ${fmtTime(t.start)} has been removed from the timetable.`, "schedule");
    audit(d, "Removed timetable slot", `${batch(t.batchId).short} · ${t.subject} · ${t.start}–${t.end}`);
  });
}
export function nudge(to, text) {
  need("admin");
  tx("nudge", d => { notify(d, to, text, "home", "urgent"); audit(d, "Sent reminder", `${nameOf(to)}: ${text}`); });
}
