/* =====================================================================
   Smart Up portal — data layer ("demo backend").
   - Persists to localStorage; every change is broadcast to other open tabs
     (BroadcastChannel + storage events) so all portals update live.
   - Every mutation checks the signed-in role, writes a time-stamped audit
     entry and sends notifications, just like a real server would.
   In production these functions map 1:1 onto server API endpoints with
   row-level security; nothing here is trusted on its own.
   ===================================================================== */
import { demoEvents, samplePapers, buildSeed, DEMO_ACCOUNTS, academicYear } from "./seed.js";
import { classify, scoreLead } from "./brain.js";
import { hashPassword, checkPassword, isLegacy, tagUser, userOk, signSession, sessionOk, keyIsNew } from "./vault.js";
import { uid, today, addDays, dow, eachDay, isURL, monthKey, fmtTime, fmtDate, toMin, nowHM, hashStr, avatar } from "./util.js";

const AKEY = "su-portal-actor", KEY = "su-portal-db-v7", UKEY = "su-portal-users-v7", IKEY = "su-leads-inbox", SKEY = "su-portal-session", PKEY = "su-portal-presence", LKEY = "su-portal-lock";
export let db = null;
let users = [];
export let me = null;
const listeners = new Set();
const bus = "BroadcastChannel" in self ? new BroadcastChannel("smartup-portal") : null;

/* ---------------- boot ---------------- */
export async function init() {
  db = read(KEY);
  users = read(UKEY);
  if (!Array.isArray(users)) users = [];
  if (!db || db.v !== 7 || !users.length) await reseed();
  else if (await keyIsNew()) { await Promise.all(users.map(tagUser)); write(UKEY, users); } // first run with signed records: trust what is already saved once
  upgrade(db);
  bus && (bus.onmessage = e => {
    if (e.data?.type === "change") { db = upgrade(read(KEY) || db); users = read(UKEY) || users; emit(e.data, true); }
    if (e.data?.type === "lead") ingestLeads();
  });
  addEventListener("storage", e => {
    if (e.key === KEY && e.newValue) { const v = parse(e.newValue); if (v) { db = upgrade(v); emit({ type: "change", remote: true }, true); } }
    if (e.key === IKEY && e.newValue) ingestLeads();
  });
  ingestLeads();
  sweep();
  return db;
}
export async function reseed() {
  db = buildSeed();
  users = await Promise.all(DEMO_ACCOUNTS.map(async a => {
    const salt = uid("s");
    return tagUser({ u: a.u, salt, h: await hashPassword(a.p, salt), role: a.role, ref: a.ref, status: a.status || "active", created: Date.now() });
  }));
  write(UKEY, users);
  write(KEY, db);
}
/** Adds what newer versions need to data saved by an older version, without losing anything. */
function upgrade(d) {
  if (!d) return d;
  d.broadcasts ||= [];
  d.events ||= demoEvents();
  d.settings.city ||= "Kochi";
  d.settings.urgentSecs ||= 10;
  d.questionPapers ||= samplePapers(d.batches);
  (d.notifications || []).forEach(n => { if (n.link === "papers" && n.text.includes("answer script")) n.link = n.to.role === "staff" ? "exams" : "results"; }); // "papers" is now the question bank
  (d.resources || []).forEach(r => { if (r.url && !/^https?:\/\//i.test(r.url)) r.url = ""; }); // links open in a new tab: web addresses only
  const n1 = d.notices?.find(n => n.id === "n1"); // the "exams begin" notice ends once the exams have started
  if (n1 && !n1.fixed) { n1.fixed = true; const first = d.exams.filter(e => e.batchId === "b10k" && e.title === "Christmas Term Exam").map(e => e.date).sort()[0]; if (first) n1.until = first; }
  return d;
}
/** Stored JSON is untrusted: a broken value reads as nothing, and keys that could reach Object.prototype are dropped. */
const BAD_KEYS = new Set(["__proto__", "constructor", "prototype"]);
function parse(text) { try { return JSON.parse(text, (k, v) => (BAD_KEYS.has(k) ? undefined : v)); } catch { return null; } }
function read(k, store = localStorage) { try { return parse(store.getItem(k)); } catch { return null; } }
/** Copy only plain, allowed fields from a form patch (never ids or prototype keys). */
function clean(patch, deny = []) {
  const out = {};
  Object.keys(patch || {}).forEach(k => { if (!BAD_KEYS.has(k) && k !== "id" && !deny.includes(k)) out[k] = patch[k]; });
  return out;
}
function write(k, v) {
  try { localStorage.setItem(k, JSON.stringify(v)); }
  catch (e) { emit({ type: "error", error: "Storage is full — some changes could not be saved." }); throw e; }
}
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(evt, remote = false) { listeners.forEach(fn => { try { fn({ ...evt, remote }); } catch (e) { console.error(e); } }); }

/** Run a mutation against the freshest copy of the data, then save + broadcast. */
function tx(label, fn) {
  db = upgrade(read(KEY) || db);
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
  d.audit.unshift({ id: uid("au"), at: Date.now(), actor: me ? { role: me.role, ref: me.ref } : { role: "system", ref: null }, ...(me?.actor ? { via: { role: "admin", ref: me.actor.ref } } : {}), action, detail: me?.actor ? `${detail} · done by ${me.actor.name} (admin, viewing as ${me.name})` : detail });
  if (d.audit.length > 1500) d.audit.length = 1500;
}
function notify(d, to, text, link = "home", level = "info") {
  d.notifications.unshift({ id: uid("nt"), to, text, at: Date.now(), read: false, link, level });
  if (d.notifications.length > 2000) d.notifications.length = 2000;
}
/** Messages meant for "the office" reach every admin account. */
function notifyAdmins(d, text, link = "home", level = "info") { d.admins.forEach(a => notify(d, { role: "admin", ref: a.id }, text, link, level)); }
function notifyDept(d, dept, text, link = "home", level = "info") { d.staff.filter(s => s.dept === dept && s.status === "active").forEach(s => notify(d, { role: "staff", ref: s.id }, text, link, level)); }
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
  if (r.role === "ai") return "Smart Up AI";
  const p = personOf(r);
  return p ? p.name : r.user || "Unknown";
}
export const userOf = (role, ref) => users.find(u => u.role === role && u.ref === ref);
export const usersList = () => users.map(({ h, salt, t, ...rest }) => rest);

/* ---------------- sign-in ----------------
   Sessions and account records are signed with a key that stays in this browser (vault.js).
   Who you are and your role always come from the signed account record, never from the
   session blob, so editing localStorage or sessionStorage can't make anyone an admin. */
const IDLE = 30 * 60e3, ACTIVE = "su-portal-active";
const STAFFLIKE = r => r === "staff" || r === "admin";
/** A session is good only if its signature, its account record and (for "view as") the admin's record all check out. */
async function trusted(s) {
  if (!s || typeof s !== "object" || !(s.exp > Date.now()) || !(await sessionOk(s))) return null;
  const u = users.find(x => x.u === s.u);
  if (!u || u.status !== "active" || u.role !== s.role || u.ref !== s.ref || !(await userOk(u))) return null;
  let actor;
  if (s.actor) {
    const a = users.find(x => x.u === s.actor.u);
    if (!a || a.role !== "admin" || a.ref !== s.actor.ref || a.status !== "active" || !(await userOk(a))) return null;
    actor = { ref: a.ref, u: a.u, name: personOf({ role: "admin", ref: a.ref })?.name || a.u };
  }
  return { u: u.u, role: u.role, ref: u.ref, name: personOf({ role: u.role, ref: u.ref })?.name || u.u, sid: String(s.sid), exp: s.exp, at: s.at, sig: s.sig, ...(actor ? { actor } : {}) };
}
export async function restore() {
  // a tab's own session wins over a "remembered" one, so staff and parents can share a device
  const tabS = read(SKEY, sessionStorage);
  const store = tabS ? sessionStorage : localStorage;
  const s = await trusted(tabS || read(SKEY));
  const idle = s && STAFFLIKE(s.role) && Date.now() - (+sessionStorage.getItem(ACTIVE) || Date.now()) > IDLE;
  if (!s || idle) { store.removeItem(SKEY); if (!tabS) localStorage.removeItem(SKEY); return null; }
  me = s;
  return me;
}
/** Staff and admin activity, so the 30-minute idle sign-out also holds across reloads. */
let touched = 0;
export function touch() { const n = Date.now(); if (n - touched > 15e3) { touched = n; try { sessionStorage.setItem(ACTIVE, String(n)); } catch { /* ignore */ } } }
export function yearAccessOpen() {
  const y = db.settings.year;
  return !y.archived && today() <= (y.accessUntil || y.end);
}
export async function login(username, password, remember) {
  const uname = String(username || "").trim().toLowerCase().slice(0, 80);
  password = String(password || "").slice(0, 200);
  const locks = read(LKEY) || {};
  const L = Object.hasOwn(locks, uname) ? locks[uname] : null;
  if (L && L.until > Date.now()) throw new Error(`Too many attempts. Try again in ${Math.ceil((L.until - Date.now()) / 60000)} min.`);
  const u = BAD_KEYS.has(uname) ? null : users.find(x => x.u === uname);
  const ok = (await checkPassword(password, u)) && (await userOk(u));
  if (!ok) {
    const n = (L && L.until < Date.now() ? 0 : L?.n || 0) + 1;
    if (!BAD_KEYS.has(uname)) { locks[uname] = { n, until: n >= 5 ? Date.now() + 5 * 60e3 : 0 }; write(LKEY, locks); }
    tx("login-fail", d => d.logins.unshift({ at: Date.now(), role: u?.role || "unknown", ref: u?.ref || null, user: uname, ok: false, device: device() }));
    await new Promise(r => setTimeout(r, Math.min(250 * 2 ** n, 4000))); // each wrong try waits a little longer
    throw new Error(n >= 5 ? "Too many attempts. Your sign-in is paused for 5 minutes." : "That username and password don't match. Please check and try again.");
  }
  delete locks[uname]; write(LKEY, locks);
  if (u.status === "pending") throw new Error("This account is waiting for admin approval. You'll be able to sign in once it's approved.");
  if (u.status !== "active") throw new Error("This account is disabled. Please contact the Smart Up office.");
  if ((u.role === "student" || u.role === "parent") && !yearAccessOpen()) throw new Error("Access for this academic year has ended. Please contact the Smart Up office.");
  if (isLegacy(u)) { u.h = await hashPassword(password, u.salt); await tagUser(u); write(UKEY, users); } // old SHA-256 record: move it to PBKDF2 now we have the password
  const person = personOf({ role: u.role, ref: u.ref });
  remember = !!remember && !STAFFLIKE(u.role); // only families may stay signed in; staff and admin sessions end with the tab
  const ttl = u.role === "parent" || u.role === "student" ? (remember ? 30 * 86400e3 : 12 * 3600e3) : 10 * 3600e3;
  me = await signSession({ u: u.u, role: u.role, ref: u.ref, name: person?.name || u.u, sid: uid("sid"), exp: Date.now() + ttl, at: Date.now() });
  sessionStorage.removeItem(SKEY); localStorage.removeItem(SKEY);
  if (STAFFLIKE(u.role)) { touched = 0; touch(); }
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
/** Admin opens any account without its password (audited; a banner shows on every page). */
export async function viewAs(role, ref) {
  need("admin");
  if (me.actor) throw new Error("Return to your admin account first.");
  const u = users.find(x => x.role === role && x.ref === ref);
  if (!u) throw new Error("This person doesn't have a portal account.");
  if (u.status !== "active") throw new Error("This account isn't active yet — approve it first.");
  const person = personOf({ role, ref });
  const next = await signSession({ u: u.u, role, ref, name: person?.name || u.u, sid: uid("sid"), exp: Date.now() + 2 * 3600e3, at: Date.now(), actor: { ref: me.ref, name: me.name, u: me.u } });
  tx("view-as", d => audit(d, "Opened an account (view as)", `${person?.name || u.u} (${role})`));
  sessionStorage.setItem(AKEY, JSON.stringify(me)); // the admin's own signed session, checked again on the way back
  me = next;
  sessionStorage.setItem(SKEY, JSON.stringify(me));
  return me;
}
export function exitViewAs() {
  const prev = read(AKEY, sessionStorage);
  if (!prev || !me?.actor) return null;
  const who = me.name;
  tx("view-as", d => audit(d, "Returned to admin account", `after viewing as ${who}`)); // before switching, so open pages don't redraw with the wrong person
  sessionStorage.removeItem(AKEY);
  me = prev; sessionStorage.setItem(SKEY, JSON.stringify(prev)); // the page reloads next, and restore() checks this signature
  return me;
}
export function logout() {
  if (me?.actor) { exitViewAs(); return; }
  if (me) {
    const p = read(PKEY) || {}; delete p[me.sid]; write(PKEY, p);
    if (me.role === "staff") tx("logout", d => { const l = d.staffLog.find(x => x.staffId === me.ref && x.date === today()); if (l) l.out = nowHM(); });
  }
  if (sessionStorage.getItem(SKEY)) sessionStorage.removeItem(SKEY); else localStorage.removeItem(SKEY);
  sessionStorage.removeItem(ACTIVE);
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
  if (!u || !(await checkPassword(String(oldP || ""), u))) throw new Error("Your current password is not correct.");
  if (String(newP || "").length < 8) throw new Error("Use at least 8 characters.");
  u.salt = uid("s"); u.h = await hashPassword(newP, u.salt); await tagUser(u); write(UKEY, users);
  tx("password", d => audit(d, "Changed password", me.u));
}

/* presence: each open portal tab reports every 20 s */
export function heartbeat() {
  if (!me || me.actor) return;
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
  if (me.role === "staff") return staffBatchIds(staff(me.ref));
  return db.batches.map(b => b.id);
}
/** A teacher sees only the classes the admin assigned, and only where the class has one of their subjects
    (a Physics teacher never sees a Commerce class). Office departments see no student records. */
export function staffBatchIds(s) {
  if (!s || (s.dept || "teaching") !== "teaching" || s.status === "disabled") return [];
  if (s.access) return s.access.batchIds.filter(id => { const b = batch(id); return b && Object.keys(b.subjects).some(x => s.access.subjects.includes(x)); });
  return [...new Set(db.timetable.filter(t => t.staffId === s.id).map(t => t.batchId))];
}
export const DEPTS = { teaching: "Teaching", marketing: "Marketing", finance: "Finance", it: "IT support" };
export function deptOf(r = me) { return r?.role === "staff" ? staff(r.ref)?.dept || "teaching" : r?.role || null; }
/** admin, or a staff member of one of the given departments */
function needDept(...depts) {
  if (!me) throw new Error("Please sign in again.");
  if (me.role === "admin") return;
  if (me.role === "staff" && depts.includes(deptOf())) return;
  throw new Error("You don't have permission to do that.");
}
function ensureAccess(d, staffId, batchId, subject) {
  const s = d.staff.find(x => x.id === staffId);
  if (!s || s.dept !== "teaching") throw new Error("Only teaching staff can be assigned to classes.");
  s.access ||= { batchIds: [], subjects: [...s.subjects] };
  if (!s.access.batchIds.includes(batchId)) s.access.batchIds.push(batchId);
  if (!s.access.subjects.includes(subject)) s.access.subjects.push(subject);
}
function canSeeStudent(id) { return myStudents().some(s => s.id === id); }
function staffTeaches(batchId) { return me.role === "admin" || (me.role === "staff" && myBatchIds().includes(batchId)); }

/* ---------------- schedule ---------------- */
/** Meeting links are shown as buttons, so anything that isn't https:// (javascript:, data:…) is dropped even if storage was edited. */
const meetLink = v => (v && isURL(v) ? v : "");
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
      const s = { key, ttId: t.id, batchId: t.batchId, date: d, subject: t.subject, staffId: o.staffId || t.staffId, start: o.start || t.start, end: o.end || t.end, mode: o.mode || t.mode, link: meetLink(o.link ?? t.link), room: o.room ?? t.room, cancelled: !!o.cancelled || !!H[d], holiday: H[d] || "", note: o.note || "", changed: !!(o.start || o.end || o.mode || o.cancelled || o.link || o.room), changedAt: o.at };
      if (staffId && s.staffId !== staffId) return;
      out.push(s);
    });
    (db.extra || []).forEach(x => {
      if (x.date !== d) return;
      if (batchIds && !batchIds.includes(x.batchId)) return;
      if (staffId && x.staffId !== staffId) return;
      out.push({ ...x, link: meetLink(x.link), key: `${x.id}|${d}`, extra: true, changed: true });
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
  if (me.role === "staff") patch = clean(patch, ["batchId", "staffId", "key", "extra", "ttId"]); else patch = clean(patch, ["key", "extra", "ttId"]);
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
  patch = clean(patch, me.role === "staff" ? ["batchId", "staffId", "subject", "dow"] : ["batchId"]);
  const mode = patch.mode || t.mode;
  if (mode === "online" && !isURL(patch.link ?? t.link)) throw new Error("Online classes need a meeting link starting with https://");
  tx("timetable", d => {
    const x = d.timetable.find(y => y.id === ttId);
    Object.assign(x, patch);
    if (me.role === "admin") ensureAccess(d, x.staffId, x.batchId, x.subject);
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
    const rec = { id: uid("x"), ...clean(x, ["by", "at"]), staffId: me.role === "staff" ? me.ref : x.staffId, room: x.mode === "offline" ? x.room || batch(x.batchId).room : "", link: x.mode === "online" ? x.link : "", by: me.ref, at: Date.now() };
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
  row = Object.fromEntries(Object.entries(row || {}).filter(([sid, st]) => st in ATT && db.students.some(x => x.id === sid && x.batchId === batchId))); // only this class, only real marks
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
  patch = clean(patch, ["batchId", "marks", "by", "publishedAt", "createdAt"]);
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
    notify(d, { role: "staff", ref: e.by }, `${me.name} requested the ${e.subject} answer script of ${student(studentId).name} (${e.title}).`, "exams");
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
    notify(d, x.by, approve ? `The ${e.subject} answer script (${e.title}) is ready to view.` : `Your request for the ${e.subject} answer script was declined. Please contact the teacher.`, "results");
    audit(d, approve ? "Shared answer script" : "Declined script request", `${student(x.studentId).name} · ${e.subject} · ${e.title}`);
  });
}
export function saveReview(examId, studentId, f) {
  need("staff", "admin");
  const e = db.exams.find(x => x.id === examId);
  if (!e || !staffTeaches(e.batchId)) throw new Error("You don't teach this class.");
  const clean = v => String(v || "").trim().slice(0, 800);
  if (!clean(f.remarks) && !clean(f.improve) && !clean(f.suggestions)) throw new Error("Write at least one remark or suggestion.");
  const s = student(studentId);
  tx("review", d => {
    d.examReviews ||= {};
    const prev = d.examReviews[`${examId}|${studentId}`];
    d.examReviews[`${examId}|${studentId}`] = { examId, studentId, remarks: clean(f.remarks), strengths: clean(f.strengths), improve: clean(f.improve), suggestions: clean(f.suggestions), share: !!f.share, by: me.ref, at: Date.now(), seen: false };
    notify(d, { role: "student", ref: studentId }, `${prev ? "Updated review" : "New review"} from your ${e.subject} teacher: ${e.title}.`, "reviews");
    notify(d, { role: "parent", ref: s.parentId }, `${e.subject} teacher reviewed ${s.name.split(" ")[0]}'s ${e.title}.`, "reviews");
    audit(d, prev ? "Updated exam review" : "Wrote exam review", `${s.name} · ${e.subject} · ${e.title}`);
  });
}
export function reviewOf(examId, studentId) {
  if (!(me.role === "staff" || me.role === "admin" || canSeeStudent(studentId))) return null;
  return db.examReviews?.[`${examId}|${studentId}`] || null;
}
export function reviewsFor(studentId) {
  if (!(me.role === "staff" || me.role === "admin" || canSeeStudent(studentId))) return [];
  return Object.values(db.examReviews || {}).filter(r => r.studentId === studentId).sort((a, b) => b.at - a.at);
}
export function markReviewSeen(examId, studentId) {
  if (me.role !== "student" && me.role !== "parent") return;
  const r = db.examReviews?.[`${examId}|${studentId}`];
  if (r && !r.seen) tx("review", d => { d.examReviews[`${examId}|${studentId}`].seen = true; });
}
export function paperAccess(examId, studentId) {
  if (me.role === "staff" || me.role === "admin") return db.papers[`${examId}|${studentId}`] ? "ok" : "none";
  if (!canSeeStudent(studentId)) return "denied";
  if (db.examReviews?.[`${examId}|${studentId}`]?.share && db.papers[`${examId}|${studentId}`]) return "ok";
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
    else { d.approvals.push({ id: uid("ap"), type: "invoice", ref: id, by: { role: me.role, ref: me.ref }, at: Date.now(), status: "pending" }); notifyDept(d, "finance", `New invoice ${rec.no} (${s.name}, ₹${total.toLocaleString("en-IN")}) needs your approval.`, "approvals"); }
    audit(d, "Created invoice", `${rec.no} · ${s.name} · ₹${total.toLocaleString("en-IN")}${me.role === "staff" ? " (waiting for finance approval)" : ""}`);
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
    notifyDept(d, "finance", `Payment for ${x.no} (${s.name}, ₹${x.total.toLocaleString("en-IN")}) needs your approval.`, "approvals", "urgent");
    audit(d, "Recorded payment", `${x.no} · ${s.name} · ${mode} · ${ref} — waiting for finance approval`);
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
    users.push(await tagUser({ u, salt, h: await hashPassword(p, salt), role, ref, status: pending ? "pending" : "active", created: Date.now(), mustChange: true }));
  }
  write(UKEY, users);
  tx("admission", d => {
    d.students.push({ id: sid, name: f.name.trim(), batchId: f.batchId, parentId: pid, admNo: pending ? "SU-PENDING" : `SU-${d.settings.year.start.slice(2, 4)}-${String(d.students.length + 1).padStart(4, "0")}`, dob: f.dob || "", school: f.school || "", joined: f.joined || today(), status: pending ? "pending" : "active", ability: 0.7, reliability: 0.95, createdBy: me.ref, createdAt: Date.now(), approvedBy: pending ? null : me.ref });
    d.parents.push({ id: pid, name: f.parentName.trim(), phone: f.parentPhone.trim(), email: f.parentEmail || "", studentIds: [sid], status: pending ? "pending" : "active" });
    if (pending) {
      d.approvals.push({ id: uid("ap"), type: "account", ref: sid, by: { role: me.role, ref: me.ref }, at: Date.now(), status: "pending" });
      notifyAdmins(d, `New admission (${f.name}) needs approval to go live.`, "approvals", "urgent");
    }
    audit(d, "Created admission", `${f.name} (${batch(f.batchId).name})${pending ? " — sent for admin approval" : " — live"}`);
  });
  return { student: { u: su, p: sp }, parent: { u: pu, p: pp }, pending };
}

/* ---------------- approvals (admin = final authority) ---------------- */
/** Who approves what: new admissions → admins; fee payments and staff invoices → Finance. */
export const APPROVER = { account: "admin", payment: "finance", invoice: "finance" };
export function approvalsForMe() {
  if (!me) return [];
  if (me.role === "admin") return db.approvals.filter(a => APPROVER[a.type] === "admin");
  if (deptOf() === "finance") return db.approvals.filter(a => APPROVER[a.type] === "finance");
  return [];
}
export function decide(approvalId, approve, note = "") {
  const a = db.approvals.find(x => x.id === approvalId);
  if (!a || a.status !== "pending") throw new Error("This request was already handled.");
  if (APPROVER[a.type] === "admin") need("admin");
  else if (!(me?.role === "staff" && deptOf() === "finance")) throw new Error("Fee payments and invoices are approved by the Finance team now.");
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
        inv.status = "paid"; inv.approval = { by: me.ref, role: me.role, at: Date.now() };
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
/** Tell everyone a notice is for, and link each notification back to it. */
function announce(d, n) {
  const all = n.batchIds.includes("all"), targets = all ? d.batches.map(b => b.id) : n.batchIds, text = (n.level === "urgent" ? "URGENT: " : "") + n.title, from = d.notifications[0]?.id;
  targets.forEach(b => notifyBatch(d, b, n.roles, text, "home", n.level));
  if (n.roles.includes("staff")) d.staff.filter(s => s.status === "active" && (all || staffBatchIds(s).some(b => targets.includes(b)))).forEach(s => notify(d, { role: "staff", ref: s.id }, text, "home", n.level));
  for (const x of d.notifications) { if (x.id === from) break; x.nt = n.id; }
}
export function createNotice(n) {
  need("staff", "admin");
  if (!n.title) throw new Error("Add a title.");
  if (me.role === "staff" && n.batchIds.some(b => b === "all" || !myBatchIds().includes(b))) throw new Error("Staff can post notices only to their own classes.");
  const roles = n.roles.filter(r => ["student", "parent", ...(me.role === "admin" ? ["staff"] : [])].includes(r));
  tx("notice", d => {
    const rec = { id: uid("n"), ...clean(n, ["by", "at", "seen", "ack"]), roles, by: { role: me.role, ref: me.ref }, at: Date.now() };
    d.notices.unshift(rec);
    announce(d, rec);
    audit(d, "Published notice", `${n.title} (${n.level}) → ${n.batchIds.includes("all") ? "all classes" : n.batchIds.map(b => batch(b).short).join(", ")}`);
  });
}
/** Change a notice after it was published. `again` shows it to everyone as new. */
export function updateNotice(id, patch, again = false) {
  need("admin");
  if (!patch.title?.trim()) throw new Error("Add a title.");
  tx("notice", d => {
    const n = d.notices.find(x => x.id === id);
    if (!n) throw new Error("That notice no longer exists.");
    Object.assign(n, { title: patch.title.trim().slice(0, 120), body: String(patch.body || "").trim().slice(0, 1500), level: patch.level === "urgent" ? "urgent" : "info", until: patch.until || "", batchIds: [...patch.batchIds], roles: [...patch.roles], editedAt: Date.now() });
    if (again) { delete n.seen; delete n.ack; n.at = Date.now(); n.by = { role: "admin", ref: me.ref }; d.notifications = d.notifications.filter(x => x.nt !== id); announce(d, n); }
    audit(d, again ? "Changed a notice and sent it again" : "Changed a notice", n.title);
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
  tx("read", d => d.notifications.forEach(n => {
    if (n.to.role !== me.role || n.to.ref !== me.ref || n.read || !(all || n.id === id)) return;
    n.read = true;
    if (n.bc) { const b = d.broadcasts.find(x => x.id === n.bc); if (b) (b.reads ||= {})[`${n.to.role}|${n.to.ref}`] = Date.now(); }
  }));
}

/* ---------------- urgent notices from the admin ----------------
   An urgent notice or message written by an admin opens full screen once for each person it is
   for (urgent.js), then stays in red on their home page until they confirm they have read it. */
const myKey = () => `${me.role}|${me.ref}`;
export function urgentForMe() {
  if (!me || me.role === "admin") return [];
  const k = myKey(), out = [];
  noticesForMe().forEach(n => { if (n.level === "urgent" && n.by?.role === "admin" && n.roles?.includes(me.role)) out.push({ kind: "notice", id: n.id, title: n.title, text: n.body || "", by: n.by, at: n.at, seen: n.seen?.[k], ack: n.ack?.[k] }); });
  const got = new Set(db.notifications.filter(n => n.bc && n.to.role === me.role && n.to.ref === me.ref).map(n => n.bc));
  db.broadcasts.forEach(b => { if (b.level === "urgent" && b.status === "sent" && b.by.role === "admin" && got.has(b.id) && Date.now() - b.sentAt < 14 * 864e5) out.push({ kind: "message", id: b.id, title: b.title, text: b.text, by: b.by, at: b.sentAt, seen: b.seen?.[k], ack: b.reads?.[k] }); });
  return out.filter(x => !x.ack).sort((a, b) => b.at - a.at);
}
/** How long an urgent notice stays open full screen. The admin sets it in Centre details. */
export const urgentSecs = () => Math.min(30, Math.max(3, +db?.settings?.urgentSecs || 10));
/** A notification that only repeats an urgent notice already shown in red (so it isn't listed twice). */
export const isUrgentNote = n => !!n.nt || n.text.startsWith("URGENT: ") || (!!n.bc && db.broadcasts.find(b => b.id === n.bc)?.by.role === "admin");
/** what: "seen" once it has been shown full screen, "ack" when the person confirms they have read it. */
export function markUrgent(kind, id, what) {
  if (!me || me.actor) return; // an admin looking at someone's portal never confirms for them
  const k = myKey();
  tx("urgent", d => {
    const x = (kind === "notice" ? d.notices : d.broadcasts).find(y => y.id === id);
    if (!x) return;
    (x.seen ||= {})[k] ||= Date.now();
    if (what !== "ack") return;
    (kind === "notice" ? (x.ack ||= {}) : (x.reads ||= {}))[k] ||= Date.now();
    d.notifications.forEach(n => { if (n.to.role === me.role && n.to.ref === me.ref && (n.nt === id || n.bc === id)) n.read = true; });
  });
}

/* ---------------- study materials ---------------- */
export function addMaterial(m) {
  need("staff", "admin");
  if (!staffTeaches(m.batchId)) throw new Error("You don't teach this class.");
  tx("material", d => {
    d.materials.unshift({ id: uid("m"), ...clean(m, ["by", "at"]), by: me.ref, at: Date.now() });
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

/* ---------------- question bank ----------------
   Past question papers by class, exam and year. Families, teachers and admins can download every
   paper; only teachers and admins can add them. Finance, IT and marketing don't have this page. */
export const PAPER_EXAMS = { onam: "Onam exam", christmas: "Christmas exam", model: "Model exam", final: "Final exam" };
export const BOARDS = { kerala: "Kerala State", cbse: "CBSE" };
export const canSeePapers = () => !!me && (me.role !== "staff" || deptOf() === "teaching");
export const canAddPapers = () => !!me && !me.actor && (me.role === "admin" || (me.role === "staff" && deptOf() === "teaching"));
export const canEditPaper = p => canAddPapers() && (me.role === "admin" || (p.by?.role === "staff" && p.by.ref === me.ref));
export const papers = () => (canSeePapers() ? db.questionPapers : []);
export const paperClass = p => `${p.cls === 11 ? "Plus One" : p.cls === 12 ? "Plus Two" : "Class " + p.cls}, ${BOARDS[p.board]}`;
export const paperName = p => `${p.subject}${p.part ? ", " + p.part : ""}, ${PAPER_EXAMS[p.exam]} ${p.year}`;
function paperFields(f) {
  const v = { cls: +f.cls, board: f.board, subject: String(f.subject || "").trim().slice(0, 60), exam: f.exam, year: String(f.year || ""), part: String(f.part || "").trim().slice(0, 40) };
  if (!(v.cls >= 1 && v.cls <= 12) || !Object.hasOwn(BOARDS, v.board)) throw new Error("Choose a class.");
  if (!Object.hasOwn(PAPER_EXAMS, v.exam)) throw new Error("Choose which exam it is from.");
  if (!/^20\d\d–\d\d$/.test(v.year)) throw new Error("Choose the year.");
  if (!v.subject) throw new Error("Enter the subject.");
  return v;
}
const samePaper = (a, b) => a.cls === b.cls && a.board === b.board && a.exam === b.exam && a.year === b.year && a.subject.toLowerCase() === b.subject.toLowerCase() && (a.part || "").toLowerCase() === (b.part || "").toLowerCase();
/** Checked before the file is stored, so a refused paper never leaves a file behind. */
export function checkPaper(f, id = "") {
  if (!canAddPapers()) throw new Error("Only teachers and admins can add question papers.");
  const v = paperFields(f);
  if (db.questionPapers.some(p => p.id !== id && !p.sample && samePaper(p, v))) throw new Error("This paper is already in the question bank. If this is a second one, write “Paper 2” or “Set B” under Part.");
  return v;
}
export function addPaper(f) {
  const v = checkPaper(f);
  if (!f.file?.id) throw new Error("Choose the question paper.");
  tx("paper", d => {
    d.questionPapers = d.questionPapers.filter(p => !(p.sample && samePaper(p, v))); // the real one takes the sample's place
    d.questionPapers.unshift({ id: uid("qp"), ...v, file: f.file, key: f.key || null, by: { role: me.role, ref: me.ref }, at: Date.now() });
    if (f.tell) d.batches.filter(b => b.cls === v.cls && b.board === v.board).forEach(b => notifyBatch(d, b.id, ["student", "parent"], `New in the question bank: ${paperName(v)}`, "papers"));
    audit(d, "Added a question paper", `${paperClass(v)}: ${paperName(v)}`);
  });
}
export function updatePaper(id, f) {
  const old = db.questionPapers.find(p => p.id === id);
  if (!old || !canEditPaper(old)) throw new Error("You can change only the papers you added.");
  const v = checkPaper(f, id);
  tx("paper", d => {
    const p = d.questionPapers.find(x => x.id === id), was = `${paperClass(p)}: ${paperName(p)}`;
    Object.assign(p, v); if (f.file) { p.file = f.file; delete p.sample; } if (f.key) p.key = f.key; if (f.dropKey) p.key = null;
    audit(d, "Changed a question paper", `${was} → ${paperClass(p)}: ${paperName(p)}${f.file ? ", new file" : ""}`);
  });
}
export function deletePaper(id) {
  const p = db.questionPapers.find(x => x.id === id);
  if (!p || !canEditPaper(p)) throw new Error("You can remove only the papers you added.");
  tx("paper", d => { d.questionPapers = d.questionPapers.filter(x => x.id !== id); audit(d, "Removed a question paper", `${paperClass(p)}: ${paperName(p)}`); });
}
export function removeSamplePapers() {
  need("admin");
  tx("paper", d => { d.questionPapers = d.questionPapers.filter(p => !p.sample); audit(d, "Removed the sample question papers", ""); });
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
export const AUTO_MIN = 0.7; // the AI acts on its own only when it is at least this sure
export function setAutopilot(on) { need("admin"); tx("settings", d => { d.settings.autopilot = !!on; audit(d, on ? "Turned AI autopilot on" : "Turned AI autopilot off", ""); }); }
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
    if (kind === "staff-admin" && me.role === "staff") {
      const c = classify(t.subject, text);
      t.ai = { dept: c.dept, confidence: c.confidence, urgent: c.urgent, reasons: c.reasons.slice(0, 4) };
      if (REQ_DEPTS[c.dept] && c.confidence >= AUTO_MIN && d.settings.autopilot !== false) {
        makeTicket(d, { dept: c.dept, title: c.title || t.subject, detail: text.trim(), priority: c.urgent || priority === "urgent" ? "urgent" : "normal", th: t, ai: c, auto: true });
        notifyAdmins(d, `Smart Up AI sent "${t.subject}" from ${me.name} to ${REQ_DEPTS[c.dept]}.`, "autopilot", "info");
        return t;
      }
    }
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
    d.complaints.unshift({ id: uid("c"), ...clean(c, ["parentId", "status", "at"]), parentId: me.ref, status: "open", at: Date.now() });
    notifyAdmins(d, `New ${c.priority === "high" ? "high-priority " : ""}complaint from ${me.name}: ${c.category}`, "complaints", c.priority === "high" ? "urgent" : "info");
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
  tx("review", d => { d.reviews.push({ id: uid("rv"), ...clean(r, ["parentId", "month", "at"]), parentId: me.ref, month: m, at: Date.now() }); audit(d, "Submitted teacher review", staff(r.staffId).name); });
}

/* ---------------- staff tools ---------------- */
export function savePlan(p) {
  need("staff", "admin");
  tx("plan", d => {
    const old = p.id ? d.plans.find(x => x.id === p.id) : null;
    if (p.id && (!old || (me.role !== "admin" && old.staffId !== me.ref))) throw new Error("You can only change your own plans.");
    if (old) Object.assign(old, clean(p, ["staffId"]));
    else d.plans.push({ id: uid("pl"), staffId: me.ref, ...clean(p, ["staffId"]) });
    audit(d, p.id ? "Updated lesson plan" : "Added lesson plan", `${batch(p.batchId).short} · ${p.subject} · ${p.chapter || p.objectives}`);
  });
}
export function reportIncident(i) {
  tx("incident", d => {
    const dup = d.incidents.find(x => x.status === "open" && x.message === i.message);
    if (dup) { dup.count = (dup.count || 1) + 1; dup.at = Date.now(); return; }
    d.incidents.unshift({ id: uid("in"), at: Date.now(), status: "open", level: "warning", source: "Sentinel", ...i });
    if (i.level === "critical") notifyAdmins(d, `System alert: ${i.message}`, "health", "urgent");
  });
}
export function resolveIncident(id, fix) { need("admin"); tx("incident", d => { const x = d.incidents.find(y => y.id === id); x.status = "resolved"; if (fix) x.fix = fix; audit(d, "Resolved system alert", x.message); }); }

/* ---------------- admin: records, access, academic year ---------------- */
const EDITABLE = ["students", "parents", "staff", "admins", "batches", "invoices"];
export function updateRecord(coll, id, patch) {
  need("admin");
  if (!EDITABLE.includes(coll)) throw new Error("You don't have permission to do that.");
  patch = clean(patch, ["photo", "access"]);
  tx("record", d => { const r = d[coll].find(x => x.id === id); if (!r) throw new Error("That record no longer exists."); Object.assign(r, patch); audit(d, "Edited " + coll.replace(/s$/, ""), `${r.name || r.title || id}: ${Object.keys(patch).join(", ")}`); });
}
export function deleteRecord(coll, id) {
  need("admin");
  if (!EDITABLE.includes(coll) && !["exams", "materials", "notices", "events", "plans"].includes(coll)) throw new Error("You don't have permission to do that.");
  tx("record", d => {
    const r = d[coll].find(x => x.id === id);
    d[coll] = d[coll].filter(x => x.id !== id);
    if (coll === "exams") { /* keep requests history */ }
    audit(d, "Deleted " + coll.replace(/s$/, ""), r?.name || r?.title || r?.no || id);
  });
}
/* The admin can correct any record in the portal (views/editor.js draws the forms). Two things stay
   read-only on purpose: the activity log and the sign-in history, because they show who did what. */
const RUPEE = n => "₹" + Number(n).toLocaleString("en-IN");
const EDIT = {
  settings: ["name", "branch", "city", "phone", "urgentSecs"],
  year: ["label", "start", "end", "accessUntil", "purgeOn"],
  students: ["name", "batchId", "admNo", "dob", "school", "joined", "status"],
  parents: ["name", "phone", "email", "status"],
  staff: ["name", "designation", "qual", "phone", "email", "joined", "base", "allowance", "status"],
  admins: ["name", "designation", "phone", "email"],
  batches: ["name", "short", "room", "fee", "subjects"],
  exams: ["subject", "title", "type", "date", "start", "max", "by", "status"],
  invoices: ["no", "title", "issued", "due", "items", "status", "payment"],
  payslips: ["basic", "allowance", "bonus", "pf", "pt", "lop", "note"],
  expenses: ["kind", "date", "category", "amount", "note"],
  leads: ["name", "phone", "email", "interest", "studentName", "school", "source", "question", "claimedBy"],
  tickets: ["title", "detail", "priority", "resolution"],
  threads: ["subject", "priority", "status"],
  complaints: ["category", "priority", "status", "response"],
  materials: ["title", "subject", "chapter", "kind"],
  plans: ["subject", "week", "chapter", "objectives", "status"],
  resources: ["title", "kind", "body", "url"]
};
const NUMERIC = new Set(["urgentSecs", "fee", "base", "allowance", "basic", "bonus", "pf", "pt", "lop", "amount", "max"]);
const show = v => v == null || v === "" ? "empty" : typeof v === "object" ? "updated" : String(v).slice(0, 60);
export function saveRecord(coll, id, patch) {
  need("admin");
  if (!EDIT[coll]) throw new Error("This can't be edited here.");
  const v = {};
  EDIT[coll].forEach(k => { if (Object.hasOwn(patch, k)) v[k] = typeof patch[k] === "string" ? patch[k].trim().slice(0, 1500) : patch[k]; });
  Object.keys(v).forEach(k => { if (NUMERIC.has(k)) { v[k] = Math.round(+v[k]); if (!(v[k] >= 0)) throw new Error("Amounts and marks must be 0 or more."); } });
  if ("name" in v && !v.name) throw new Error("Enter a name."); if ("title" in v && !v.title) throw new Error("Enter a title.");
  return tx("record", d => {
    const r = coll === "settings" ? d.settings : coll === "year" ? d.settings.year : d[coll].find(x => x.id === id);
    if (!r) throw new Error("That record no longer exists.");
    if ("urgentSecs" in v && (v.urgentSecs < 3 || v.urgentSecs > 30)) throw new Error("An urgent notice can stay open for 3 to 30 seconds.");
    if (coll === "year" && (v.end || r.end) <= (v.start || r.start)) throw new Error("The year must end after it starts.");
    if (coll === "exams") {
      const top = Math.max(0, ...Object.values(r.marks || {}));
      if (v.max < 1) throw new Error("Enter the maximum marks."); if (v.max < top) throw new Error(`Someone already has ${top} marks, so the maximum can't be lower than that.`);
      if (v.date && v.date !== r.date) notifyBatch(d, r.batchId, ["student", "parent"], `${v.subject || r.subject} ${v.title || r.title} moved to ${fmtDate(v.date, { day: true, noYear: true })}.`, "exams", "urgent");
    }
    if (coll === "invoices") {
      if (v.items) { v.items = v.items.map(x => ({ d: String(x.d).trim().slice(0, 120), amt: Math.round(+x.amt) })).filter(x => x.d && x.amt > 0); if (!v.items.length) throw new Error("Add at least one item with an amount."); v.total = v.items.reduce((a, x) => a + x.amt, 0); }
      if (v.no && d.invoices.some(x => x.id !== id && x.no === v.no)) throw new Error("Another invoice already has this number.");
      if (r.payment && v.payment) v.payment = { ...r.payment, mode: String(v.payment.mode), ref: String(v.payment.ref).slice(0, 40), date: v.payment.date, amount: v.total ?? r.total }; else delete v.payment;
    }
    if (coll === "expenses" && !(v.kind === "income" ? INCOME_CATS : EXPENSE_CATS).includes(v.category)) throw new Error("Choose a category that fits: costs and income have different ones.");
    if (coll === "resources" && v.kind === "link" && !/^https?:\/\//i.test(v.url || "")) throw new Error("A link must start with https://");
    if (coll === "batches" && v.subjects) {
      const next = {}; v.subjects.forEach(x => { if (!BAD_KEYS.has(x)) next[x] = r.subjects[x] || []; });
      if (!Object.keys(next).length) throw new Error("A class needs at least one subject.");
      const lost = Object.keys(r.subjects).filter(x => !next[x] && (d.timetable.some(t => t.batchId === id && t.subject === x) || d.exams.some(e => e.batchId === id && e.subject === x)));
      if (lost.length) throw new Error(`${lost.join(", ")} still ${lost.length > 1 ? "have" : "has"} classes or exams. Remove those first.`);
      v.subjects = next;
    }
    const moved = Object.keys(v).filter(k => JSON.stringify(v[k]) !== JSON.stringify(r[k])), diff = moved.map(k => `${k}: ${show(r[k])} → ${show(v[k])}`);
    if (!diff.length) return false;
    Object.assign(r, v);
    if (coll === "payslips") r.net = netOf(r);
    if (coll === "leads") r.history.push({ at: Date.now(), by: { role: "admin", ref: me.ref }, action: "Details corrected" });
    if (coll === "invoices" && moved.includes("total") && r.status !== "void") { const s = d.students.find(x => x.id === r.studentId); if (s) notify(d, { role: "parent", ref: s.parentId }, `Invoice ${r.no} was corrected: ${RUPEE(r.total)}, due ${fmtDate(r.due, { noYear: true })}.`, "fees"); }
    if (coll === "complaints" && moved.includes("response")) notify(d, { role: "parent", ref: r.parentId }, `Update on your complaint (${r.category}).`, "complaints");
    audit(d, `Edited ${{ settings: "centre details", year: "academic year", batches: "class", staff: "staff record", threads: "conversation", leads: "enquiry", tickets: "team request" }[coll] || coll.replace(/s$/, "")}`, `${r.name || r.title || r.no || r.subject || r.label || id}: ${diff.join("; ")}`.slice(0, 600));
    return true;
  });
}
const REMOVABLE = ["exams", "materials", "plans", "resources", "expenses", "leads", "tickets", "threads", "complaints", "reviews", "feedback"];
export const canRemove = coll => REMOVABLE.includes(coll);
export function removeRecord(coll, id) {
  need("admin");
  if (!canRemove(coll)) throw new Error("This can't be deleted here.");
  tx("record", d => { const r = d[coll].find(x => x.id === id); d[coll] = d[coll].filter(x => x.id !== id); audit(d, "Deleted " + coll.replace(/s$/, ""), r?.name || r?.title || r?.subject || r?.category || id); });
}
export function addResource(f) {
  need("admin");
  if (!f.title?.trim()) throw new Error("Enter a title.");
  if (f.kind === "link" && !/^https?:\/\//i.test(f.url || "")) throw new Error("A link must start with https://");
  tx("record", d => { d.resources.push({ id: uid("r"), title: f.title.trim().slice(0, 120), kind: f.kind === "link" ? "link" : "doc", body: String(f.body || "").slice(0, 1500), url: f.kind === "link" ? f.url : "" }); audit(d, "Added a staff resource", f.title); });
}
/** Give someone a new username. The account record is signed again, so the change is trusted at the next sign-in. */
export async function changeUsername(role, ref, name) {
  need("admin");
  name = String(name || "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(name) || BAD_KEYS.has(name)) throw new Error("A username needs 3 to 40 letters, numbers, dots or dashes.");
  const u = users.find(x => x.role === role && x.ref === ref);
  if (!u) throw new Error("This person has no sign-in account yet.");
  if (u.u === name) return false;
  if (users.some(x => x.u === name)) throw new Error("Someone already uses that username.");
  const old = u.u; u.u = name; await tagUser(u); write(UKEY, users);
  if (me.u === old) { me = await signSession({ ...me, u: name }); sessionStorage.setItem(SKEY, JSON.stringify(me)); }
  tx("user", d => audit(d, "Changed a username", `${nameOf({ role, ref })}: ${old} → ${name}`));
  return true;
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
  u.salt = uid("s"); u.h = await hashPassword(p, u.salt); u.mustChange = true; await tagUser(u); write(UKEY, users);
  tx("user", d => audit(d, "Reset password", `${nameOf({ role, ref })} (${role})`));
  return { u: u.u, p };
}
export function setYear(patch) {
  need("admin");
  patch = clean(patch);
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
function checkAccessFit(batchIds, subjects) {
  const bad = batchIds.map(b => batch(b)).filter(b => b && !Object.keys(b.subjects).some(x => subjects.includes(x)));
  if (bad.length) throw new Error(`${bad.map(b => b.short).join(", ")} ${bad.length > 1 ? "don't" : "doesn't"} have ${subjects.join(" / ")} — remove ${bad.length > 1 ? "those classes" : "that class"} or add a subject taught there.`);
}
export async function createStaff(f) {
  need("admin");
  const dept = f.dept || "teaching";
  if (!f.name?.trim()) throw new Error("Enter the staff member's name.");
  if (dept === "teaching" && !f.accessSubjects?.length) throw new Error("Choose at least one subject this teacher can teach.");
  if (dept === "teaching" && !f.accessBatches?.length) throw new Error("Choose at least one class this teacher can access.");
  if (dept === "teaching") checkAccessFit(f.accessBatches, f.accessSubjects);
  const id = "t" + (Math.max(0, ...db.staff.map(s => +s.id.slice(1) || 0)) + 1);
  let u = (dept === "teaching" ? "staff" : dept) + id.slice(1);
  while (users.some(x => x.u === u)) u += "x";
  const p = tempPass(), salt = uid("s");
  users.push(await tagUser({ u, salt, h: await hashPassword(p, salt), role: "staff", ref: id, status: "active", created: Date.now(), mustChange: true }));
  write(UKEY, users);
  tx("staff", d => {
    const rec = { id, dept, name: f.name.trim(), designation: f.designation || (dept === "teaching" ? "Faculty" : DEPTS[dept] + " executive"), subjects: dept === "teaching" ? f.accessSubjects : [], phone: f.phone || "", email: f.email || "", joined: f.joined || today(), base: +f.base || 0, allowance: +f.allowance || 0, qual: f.qual || "", photo: avatar(f.name), status: "active" };
    if (dept === "teaching") rec.access = { batchIds: f.accessBatches, subjects: f.accessSubjects };
    d.staff.push(rec);
    audit(d, "Added staff member", `${f.name} (${DEPTS[dept]} · ${rec.designation})${dept === "teaching" ? ` · access: ${f.accessBatches.map(b => batch(b)?.short).join(", ")} · ${f.accessSubjects.join(", ")}` : ""}`);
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
    ensureAccess(d, t.staffId, t.batchId, t.subject);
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

/* ---------------- staff departments & access (admin) ---------------- */
export function setStaffAccess(id, { dept, batchIds = [], subjects = [], designation }) {
  need("admin");
  if (dept === "teaching" && (!batchIds.length || !subjects.length)) throw new Error("Choose at least one class and one subject.");
  if (dept === "teaching") checkAccessFit(batchIds, subjects);
  tx("staff", d => {
    const s = d.staff.find(x => x.id === id);
    const before = `${DEPTS[s.dept || "teaching"]}${s.access ? ` · ${s.access.batchIds.length} classes` : ""}`;
    s.dept = dept;
    if (designation) s.designation = designation;
    if (dept === "teaching") { s.access = { batchIds: [...batchIds], subjects: [...subjects] }; s.subjects = [...subjects]; }
    else { delete s.access; s.subjects = []; }
    notify(d, { role: "staff", ref: id }, dept === "teaching" ? `Your access was updated: ${batchIds.map(b => d.batches.find(x => x.id === b)?.short).join(", ")} · ${subjects.join(", ")}.` : `You are now in the ${DEPTS[dept]} department. Sign out and in again to see your new tools.`, "home", "info");
    audit(d, "Changed staff access", `${s.name}: ${before} → ${DEPTS[dept]}${dept === "teaching" ? ` · ${batchIds.map(b => d.batches.find(x => x.id === b)?.short).join(", ")} · ${subjects.join(", ")}` : ""}`);
  });
}

/* ---------------- enquiries / leads (admin + marketing) ---------------- */
export const LEAD_STATUS = { pending: "Pending", review: "Under review", completed: "Completed" };
export const LEAD_SLA = 3 * 864e5; // pending for 3 days with no action → urgent for admins
export const leadOverdue = l => l.status === "pending" && Date.now() - (l.lastAt || l.at) > LEAD_SLA;
/** Website enquiries arrive in a small inbox (production: a server endpoint) and are filed here. */
export function ingestLeads() {
  const box = read(IKEY);
  if (!Array.isArray(box) || !box.length) return;
  localStorage.removeItem(IKEY);
  const clean = v => String(v ?? "").slice(0, 1000);
  tx("lead", d => {
    d.leads ||= [];
    box.slice(-50).forEach(l => { // the inbox is written by public pages: plain text only, short, with a safe id
      if (!l || typeof l !== "object" || !/^[\w-]{1,40}$/.test(String(l.id || "")) || d.leads.some(x => x.id === l.id)) return;
      const at = Math.min(+l.at || Date.now(), Date.now());
      d.leads.unshift({ id: clean(l.id), at, lastAt: at, source: clean(l.source || "Website enquiry form"), name: clean(l.name).slice(0, 80), phone: clean(l.phone).slice(0, 16), email: clean(l.email).slice(0, 120), interest: clean(l.interest).slice(0, 80), question: clean(l.question), studentName: clean(l.studentName).slice(0, 80), school: clean(l.school).slice(0, 120), ...(l.consent ? { consent: clean(l.consent).slice(0, 80), consentAt: at } : {}), status: "pending", shared: false, claimedBy: null, calls: 0, history: [{ at, by: { role: "system", ref: null }, action: "Enquiry received", remark: "" }] });
      autoLead(d, d.leads[0]);
      audit(d, "New website enquiry", `${clean(l.name).slice(0, 60)} · ${clean(l.interest).slice(0, 60)}`);
    });
  });
}
/** Smart Up AI reads every new enquiry: real admission leads go straight to Marketing with a score and a tip. */
function autoLead(d, l) {
  const a = scoreLead(l);
  l.ai = { score: a.score, temp: a.temp, customer: a.customer, why: a.why, tip: a.tip, at: Date.now() };
  l.history ||= [];
  if (a.customer && d.settings.autopilot !== false) {
    l.shared = true; l.sharedAt = Date.now(); l.sharedBy = "ai"; l.lastAt = Date.now();
    l.history.push({ at: Date.now(), by: { role: "ai", ref: null }, action: "Sent to marketing by Smart Up AI", remark: `${a.temp.toUpperCase()} lead (${a.score}/100)${a.why.length ? " — " + a.why.join(", ") : ""}. ${a.tip}` });
    notifyDept(d, "marketing", `${a.temp === "hot" ? "🔥 Hot lead" : "New enquiry"} from Smart Up AI: ${l.name} · ${l.interest} — ${a.tip}`, "leads", a.temp === "hot" ? "urgent" : "info");
    notifyAdmins(d, `New enquiry: ${l.name} · ${l.interest} — Smart Up AI sent it to Marketing (${a.temp}).`, "enquiries", "info");
  } else {
    l.history.push({ at: Date.now(), by: { role: "ai", ref: null }, action: "Kept for the admins", remark: a.why.join(", ") });
    notifyAdmins(d, `New enquiry needs your decision: ${l.name} — ${a.why[0] || "unclear"}`, "enquiries", "urgent");
  }
}
/** Marketing: "Report an error" on an enquiry (not a real lead / wrong place) → back to the admins. */
export function reportLeadError(id, reason) {
  needDept("marketing");
  reason = String(reason || "").trim();
  if (!reason) throw new Error("Write what's wrong (e.g. this is a job application, not an enquiry).");
  tx("lead", d => {
    const l = d.leads.find(x => x.id === id);
    if (!l?.shared) throw new Error("This enquiry is not with marketing.");
    l.shared = false; l.claimedBy = null; l.returned = { by: me.ref, at: Date.now(), reason: reason.slice(0, 300) }; l.lastAt = Date.now();
    l.history.push({ at: Date.now(), by: { role: me.role, ref: me.ref }, action: "Reported an error — sent back to the admins", remark: l.returned.reason });
    notifyAdmins(d, `Marketing reported an error on enquiry "${l.name}": ${l.returned.reason}`, "enquiries", "urgent");
    audit(d, "Reported an error (enquiry)", `${l.name} · ${l.returned.reason}`);
  });
}
export function leadsForMe() {
  if (!me) return [];
  if (me.role === "admin") return db.leads;
  if (deptOf() === "marketing") return db.leads.filter(l => l.shared);
  return [];
}
export function addLead(f) {
  needDept("marketing");
  if (!f.name?.trim() || !/^\+?\d[\d\s-]{8,15}$/.test(f.phone || "")) throw new Error("Enter a name and a valid phone number.");
  return tx("lead", d => {
    const l = { id: uid("ld"), at: Date.now(), lastAt: Date.now(), source: f.source || "Walk-in", name: f.name.trim(), phone: f.phone.trim(), email: f.email || "", interest: f.interest || "Help me choose", question: f.question || "", studentName: f.studentName || "", school: "", status: "pending", shared: me.role === "staff", claimedBy: me.role === "staff" ? me.ref : null, calls: 0, history: [{ at: Date.now(), by: { role: me.role, ref: me.ref }, action: "Added enquiry", remark: f.source || "" }] };
    d.leads.unshift(l);
    audit(d, "Added enquiry", `${l.name} · ${l.interest} · ${l.source}`);
    return l;
  });
}
export function shareLeads(ids) {
  need("admin");
  const n = tx("lead", d => {
    let c = 0;
    ids.forEach(id => { const l = d.leads.find(x => x.id === id); if (l && !l.shared) { delete l.returned; l.shared = true; l.sharedAt = Date.now(); l.sharedBy = me.ref; l.lastAt = Date.now(); l.history.push({ at: Date.now(), by: { role: "admin", ref: me.ref }, action: "Sent to marketing team" }); c++; } });
    if (c) { notifyDept(d, "marketing", `${c} new enquir${c === 1 ? "y" : "ies"} to call — shared by ${me.name}.`, "leads", "info"); audit(d, "Sent enquiries to marketing", `${c} enquiries`); }
    return c;
  });
  return n;
}
export function claimLead(id) {
  needDept("marketing");
  tx("lead", d => {
    const l = d.leads.find(x => x.id === id);
    if (!l) throw new Error("This enquiry no longer exists.");
    if (l.claimedBy && l.claimedBy !== me.ref && me.role !== "admin") throw new Error(`${staff(l.claimedBy)?.name || "Someone"} is already handling this enquiry.`);
    if (me.role === "staff") { l.claimedBy = me.ref; l.claimedAt = Date.now(); }
    l.lastAt = Date.now();
    l.history.push({ at: Date.now(), by: { role: me.role, ref: me.ref }, action: "Picked up to call" });
    audit(d, "Picked up enquiry", l.name);
  });
}
export function releaseLead(id) {
  needDept("marketing");
  tx("lead", d => { const l = d.leads.find(x => x.id === id); if (l.claimedBy !== me.ref && me.role !== "admin") throw new Error("Not yours to release."); l.claimedBy = null; l.history.push({ at: Date.now(), by: { role: me.role, ref: me.ref }, action: "Returned to the team pool" }); audit(d, "Returned enquiry to pool", l.name); });
}
/** Record a call / outcome. "Pending" always needs a written reason. */
/** The yellow line at the top of the public website. */
export function setSite({ text, on }) {
  needDept("marketing");
  text = String(text || "").trim().slice(0, 140);
  if (on && !text) throw new Error("Write the announcement first.");
  tx("site", d => { d.site = { text, on: !!on, at: Date.now(), by: { role: me.role, ref: me.ref } }; audit(d, on ? "Website announcement" : "Website announcement taken down", text); });
}
export function updateLead(id, { status, remark = "", called = false }) {
  needDept("marketing");
  if (!LEAD_STATUS[status]) throw new Error("Choose a status.");
  remark = String(remark).trim().slice(0, 500);
  if (status === "pending" && !remark) throw new Error("Remarks are required when you keep an enquiry pending — write why (e.g. no answer, call back later).");
  tx("lead", d => {
    const l = d.leads.find(x => x.id === id);
    if (!l) throw new Error("This enquiry no longer exists.");
    if (me.role === "staff") {
      if (!l.shared) throw new Error("This enquiry has not been shared with marketing yet.");
      if (l.claimedBy && l.claimedBy !== me.ref) throw new Error(`${staff(l.claimedBy)?.name} is handling this enquiry.`);
      if (!l.claimedBy) { l.claimedBy = me.ref; l.claimedAt = Date.now(); }
    }
    if (called) { l.calls = (l.calls || 0) + 1; l.lastCallAt = Date.now(); }
    const prev = l.status;
    l.status = status; l.lastAt = Date.now(); l.urgentNotified = false;
    if (status === "completed") { l.completedAt = Date.now(); l.completedBy = { role: me.role, ref: me.ref }; }
    l.history.push({ at: Date.now(), by: { role: me.role, ref: me.ref }, action: called ? "Called" : "Updated", status, remark });
    audit(d, called ? "Called enquiry" : "Updated enquiry", `${l.name} · ${LEAD_STATUS[prev]} → ${LEAD_STATUS[status]}${remark ? " · " + remark : ""}`);
  });
}
export function deleteLead(id) {
  need("admin");
  tx("lead", d => { const l = d.leads.find(x => x.id === id); d.leads = d.leads.filter(x => x.id !== id); audit(d, "Deleted enquiry", l?.name || id); });
}

/* ---------------- IT support tickets ---------------- */
export const TICKET_STATUS = { open: "Open", progress: "In progress", done: "Completed", returned: "Back with admin" };
export const TICKET_SLA = 3 * 864e5;
export const ticketOverdue = t => t.status !== "done" && t.status !== "returned" && Date.now() - (t.forwardedAt || t.at) > TICKET_SLA;
/** Teams that take requests from the admins. */
export const REQ_DEPTS = { it: "IT support", finance: "Finance", marketing: "Marketing" };
export const REQ_NOUN = { it: "IT ticket", finance: "finance request", marketing: "marketing request" };
export const tdept = t => t.dept || "it";
export function ticketsForMe(dept) {
  if (!me) return [];
  let list;
  if (me.role === "admin") list = db.tickets;
  else if (REQ_DEPTS[deptOf()]) list = db.tickets.filter(t => tdept(t) === deptOf());
  else list = db.tickets.filter(t => t.reporter.role === me.role && t.reporter.ref === me.ref);
  return dept ? list.filter(t => tdept(t) === dept) : list;
}
function needTicket(t) { if (!(me?.role === "admin" || deptOf() === tdept(t))) throw new Error("You don't have permission to do that."); }
/** Admin sends a request to a team — IT support, Finance or Marketing (optionally straight from a staff request). */
function makeTicket(d, { dept, title, detail = "", priority = "normal", th = null, reporter = null, ai = null, auto = false }) {
  const by = auto ? { role: "ai", ref: null } : { role: "admin", ref: me.ref };
  const t = { id: uid("tk"), dept, title: String(title).trim().slice(0, 140), detail: String(detail).slice(0, 1500), priority, reporter: reporter || th?.a || { role: "admin", ref: me.ref }, threadId: th?.id || null, at: th?.msgs[0]?.at || Date.now(), forwardedBy: auto ? "ai" : me.ref, forwardedAt: Date.now(), status: "open", claimedBy: null,
    ai: ai ? { dept: ai.dept, confidence: ai.confidence, followed: ai.dept === dept, auto, reasons: (ai.reasons || []).slice(0, 4) } : null,
    history: [{ at: Date.now(), by, action: `Sent to ${REQ_DEPTS[dept]}${auto ? " automatically" : ""}`, remark: ai ? `${auto ? "Smart Up AI is" : "Smart Up AI suggested " + (REQ_DEPTS[ai.dept] || ai.dept) + ","} ${Math.round(ai.confidence * 100)}% sure${ai.reasons?.length ? " — mentions " + ai.reasons.slice(0, 3).join(", ") : ""}` : "" }] };
  d.tickets.unshift(t);
  if (th) { th.ticketId = t.id; th.msgs.push({ from: by, text: auto ? `Smart Up AI read this and sent it to the ${REQ_DEPTS[dept]} team. They have been notified; you'll hear back when it's done. (Wrong team? The team can press "Report an error" and an admin will look at it.)` : `Forwarded to the ${REQ_DEPTS[dept]} team. You'll be notified when it's done.`, at: Date.now() }); notify(d, th.a, `Your request "${th.subject}" was sent to ${REQ_DEPTS[dept]}${auto ? " by Smart Up AI" : ""}.`, "messages"); }
  notifyDept(d, dept, `${priority === "urgent" ? "URGENT — " : ""}New ${REQ_NOUN[dept]}${auto ? " (sent by Smart Up AI)" : ""}: ${t.title}`, dept === "it" ? "tickets" : "requests", priority === "urgent" ? "urgent" : "info");
  audit(d, `Sent to ${REQ_DEPTS[dept]}${auto ? " (AI autopilot)" : ""}`, `${t.title}${priority === "urgent" ? " (urgent)" : ""}`);
  return t;
}
/** Admin sends a request to a team — IT support, Finance or Marketing (optionally straight from a staff request). */
export function forwardToDept({ dept = "it", title, detail = "", priority = "normal", threadId = null, reporter = null, ai = null }) {
  need("admin");
  if (!REQ_DEPTS[dept]) throw new Error("Choose a team.");
  if (!String(title || "").trim()) throw new Error("Describe the request in the title.");
  return tx("ticket", d => {
    const th = threadId ? d.threads.find(x => x.id === threadId) : null;
    if (th?.ticketId && d.tickets.some(t => t.id === th.ticketId && !["done", "returned"].includes(t.status))) throw new Error(`This request is already with ${REQ_DEPTS[tdept(d.tickets.find(t => t.id === th.ticketId))]}.`);
    return makeTicket(d, { dept, title, detail, priority, th, reporter, ai });
  });
}
/** Wrong team? Any team member presses "Report an error" — the request goes back to the admins to decide. */
export function reportError(id, reason) {
  reason = String(reason || "").trim();
  if (!reason) throw new Error("Write what's wrong (e.g. this is a marketing job, not finance).");
  tx("ticket", d => {
    const t = d.tickets.find(x => x.id === id);
    needTicket(t);
    if (t.status === "done") throw new Error("Already completed.");
    const team = REQ_DEPTS[tdept(t)];
    t.status = "returned"; t.returned = { by: { role: me.role, ref: me.ref }, at: Date.now(), reason: reason.slice(0, 400), from: tdept(t) }; t.claimedBy = null;
    t.history.push({ at: Date.now(), by: { role: me.role, ref: me.ref }, action: "Reported an error — sent back to the admins", remark: t.returned.reason });
    notifyAdmins(d, `${team} reported an error: "${t.title}" — ${t.returned.reason}. Please decide where it goes.`, "tickets", "urgent");
    audit(d, "Reported an error", `${t.title} · ${team} · ${t.returned.reason}`);
  });
}
/** Admin decision after "Report an error": send to the right team (or keep it and complete it). */
export function rerouteTicket(id, dept, note = "") {
  need("admin");
  if (!REQ_DEPTS[dept]) throw new Error("Choose a team.");
  tx("ticket", d => {
    const t = d.tickets.find(x => x.id === id);
    const from = REQ_DEPTS[tdept(t)];
    t.dept = dept; t.status = "open"; t.claimedBy = null; t.forwardedAt = Date.now(); t.forwardedBy = me.ref; t.escalated = false;
    if (t.ai) t.ai.followed = t.ai.dept === dept;
    t.history.push({ at: Date.now(), by: { role: "admin", ref: me.ref }, action: `Re-routed from ${from} to ${REQ_DEPTS[dept]}`, remark: note });
    const th = t.threadId ? d.threads.find(x => x.id === t.threadId) : null;
    if (th) th.msgs.push({ from: { role: "admin", ref: me.ref }, text: `Moved to the ${REQ_DEPTS[dept]} team.`, at: Date.now() });
    notifyDept(d, dept, `New ${REQ_NOUN[dept]} (re-routed by ${me.name}): ${t.title}`, dept === "it" ? "tickets" : "requests", t.priority === "urgent" ? "urgent" : "info");
    audit(d, "Re-routed request", `${t.title} · ${from} → ${REQ_DEPTS[dept]}`);
  });
}
export function forwardToIT(o) { return forwardToDept({ ...o, dept: "it" }); }
export function claimTicket(id) {
  tx("ticket", d => {
    const t = d.tickets.find(x => x.id === id);
    needTicket(t);
    if (t.status === "done") throw new Error("Already completed.");
    if (t.claimedBy && t.claimedBy !== me.ref && me.role !== "admin") throw new Error(`${staff(t.claimedBy)?.name} is already working on this.`);
    if (t.status === "returned") throw new Error("This request is back with the admins.");
    if (me.role === "staff") t.claimedBy = me.ref;
    t.status = "progress"; t.claimedAt = Date.now();
    t.history.push({ at: Date.now(), by: { role: me.role, ref: me.ref }, action: "Picked up" });
    audit(d, `Picked up ${REQ_NOUN[tdept(t)]}`, t.title);
  });
}
export function noteTicket(id, remark) {
  if (!String(remark || "").trim()) throw new Error("Write an update.");
  tx("ticket", d => { const t = d.tickets.find(x => x.id === id); needTicket(t); t.history.push({ at: Date.now(), by: { role: me.role, ref: me.ref }, action: "Update", remark: remark.trim().slice(0, 500) }); audit(d, `Updated ${REQ_NOUN[tdept(t)]}`, `${t.title} · ${remark.trim().slice(0, 80)}`); });
}
/** IT tickets are either being worked on or completed — there is no "pending". */
export function completeTicket(id, resolution) {
  resolution = String(resolution || "").trim();
  if (!resolution) throw new Error("Write what was done to fix it.");
  tx("ticket", d => {
    const t = d.tickets.find(x => x.id === id);
    needTicket(t);
    if (t.status === "done") throw new Error("Already completed.");
    if (me.role === "staff" && t.claimedBy && t.claimedBy !== me.ref) throw new Error(`${staff(t.claimedBy)?.name} is working on this ticket.`);
    if (me.role === "staff") t.claimedBy ||= me.ref;
    t.status = "done"; t.doneAt = Date.now(); t.resolution = resolution.slice(0, 800); t.escalated = false;
    t.history.push({ at: Date.now(), by: { role: me.role, ref: me.ref }, action: "Completed", remark: t.resolution });
    const th = t.threadId ? d.threads.find(x => x.id === t.threadId) : null;
    const team = REQ_DEPTS[tdept(t)];
    if (th) { th.msgs.push({ from: { role: me.role, ref: me.ref }, text: `${tdept(t) === "it" ? "Fixed" : "Done"} by ${team}: ${t.resolution}`, at: Date.now() }); th.status = "resolved"; }
    if (t.reporter.role !== "admin") notify(d, t.reporter, `${tdept(t) === "it" ? "Fixed" : "Done"}: ${t.title}`, t.reporter.role === "staff" ? "messages" : "home");
    notifyAdmins(d, `${team} completed: ${t.title}`, "tickets", "info");
    audit(d, `Completed ${REQ_NOUN[tdept(t)]}`, `${t.title} · ${t.resolution.slice(0, 90)}`);
  });
}

/* ---------------- finance: expenses, profit & loss, payroll ---------------- */
export const EXPENSE_CATS = ["Rent", "Electricity", "Internet & phone", "Marketing", "Study materials & printing", "Maintenance", "Equipment", "Events", "Other"];
export const INCOME_CATS = ["Fees — batches not yet on the portal", "Crash course & vacation batch", "Entrance coaching", "Admission & registration fees", "Other income"];
export function addExpense(f) {
  needDept("finance");
  const kind = f.kind === "income" ? "income" : "expense";
  if (!(kind === "income" ? INCOME_CATS : EXPENSE_CATS).includes(f.category)) throw new Error("Choose a category.");
  const amount = Math.round(+f.amount);
  if (!(amount > 0)) throw new Error("Enter an amount.");
  if (!f.date || f.date > today()) throw new Error("Choose a date (not in the future).");
  tx("expense", d => { d.expenses.unshift({ id: uid("ex"), kind, date: f.date, category: f.category, amount, note: String(f.note || "").slice(0, 200), by: me.ref, at: Date.now() }); audit(d, kind === "income" ? "Recorded income" : "Recorded expense", `${f.category} · ₹${amount.toLocaleString("en-IN")} · ${f.note || ""}`); });
}
export function deleteExpense(id) {
  needDept("finance");
  tx("expense", d => { const e = d.expenses.find(x => x.id === id); d.expenses = d.expenses.filter(x => x.id !== id); audit(d, "Deleted expense", `${e.category} · ₹${e.amount.toLocaleString("en-IN")}`); });
}
/** Month-by-month income (approved fee payments), salaries and running costs. */
export function profitLoss() {
  if (!me || !(me.role === "admin" || deptOf() === "finance")) return [];
  const months = [];
  for (let m = db.settings.year.start; m <= today() && m <= db.settings.year.end; m = addMonthsISO(m, 1)) months.push(monthKey(m));
  return months.map(k => {
    const fees = db.invoices.filter(i => i.status === "paid" && i.payment && monthKey(i.payment.date) === k).reduce((a, i) => a + i.total, 0);
    const other = db.expenses.filter(e => e.kind === "income" && monthKey(e.date) === k).reduce((a, e) => a + e.amount, 0);
    const income = fees + other;
    const salaries = db.payslips.filter(p => p.month === k && p.status === "paid").reduce((a, p) => a + p.basic + p.allowance + p.bonus, 0);
    const exp = db.expenses.filter(e => e.kind !== "income" && monthKey(e.date) === k);
    const costs = exp.reduce((a, e) => a + e.amount, 0);
    const byCat = {}; exp.forEach(e => (byCat[e.category] = (byCat[e.category] || 0) + e.amount));
    return { month: k, income, fees, other, salaries, costs, byCat, expense: salaries + costs, net: income - salaries - costs };
  });
}
function addMonthsISO(s, n) { const d = new Date(+s.slice(0, 4), +s.slice(5, 7) - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`; }
export const PAYSLIP_STATUS = { draft: "Draft", submitted: "Waiting for admin", rejected: "Sent back", paid: "Paid" };
export function netOf(p) { return Math.max(0, Math.round(+p.basic + +p.allowance + +p.bonus - +p.pf - +p.pt - +p.lop)); }
export function payslipsFor(month) { return db.payslips.filter(p => p.month === month); }
/** Finance prepares a draft payslip for every active staff member who doesn't have one yet. */
export function preparePayroll(month) {
  needDept("finance");
  return tx("payroll", d => {
    let n = 0;
    d.staff.filter(s => s.status !== "disabled" && s.joined <= `${month}-31`).forEach(s => {
      if (d.payslips.some(p => p.staffId === s.id && p.month === month)) return;
      const pf = Math.round(s.base * 0.12), pt = 200;
      d.payslips.push({ id: `ps_${s.id}_${month}`, staffId: s.id, month, basic: s.base, allowance: s.allowance, bonus: 0, pf, pt, lop: 0, net: s.base + s.allowance - pf - pt, status: "draft", preparedBy: me.ref, preparedAt: Date.now() });
      n++;
    });
    audit(d, "Prepared payslips", `${month} · ${n} staff`);
    return n;
  });
}
export function updatePayslip(id, patch) {
  needDept("finance");
  tx("payroll", d => {
    const p = d.payslips.find(x => x.id === id);
    if (!["draft", "rejected"].includes(p.status)) throw new Error("This payslip is already with the admin or paid.");
    ["basic", "allowance", "bonus", "pf", "pt", "lop"].forEach(k => { if (patch[k] !== undefined) p[k] = Math.max(0, Math.round(+patch[k] || 0)); });
    if (patch.note !== undefined) p.note = String(patch.note).slice(0, 200);
    p.net = netOf(p); p.status = "draft";
    audit(d, "Edited payslip", `${staff(p.staffId)?.name} · ${p.month} · net ₹${p.net.toLocaleString("en-IN")}`);
  });
}
/** One click: send every draft payslip of the month to the admins for approval. */
export function submitPayroll(month) {
  needDept("finance");
  return tx("payroll", d => {
    const list = d.payslips.filter(p => p.month === month && ["draft", "rejected"].includes(p.status));
    if (!list.length) throw new Error("No draft payslips to send.");
    list.forEach(p => { p.status = "submitted"; p.submittedAt = Date.now(); p.submittedBy = me.ref; });
    const total = list.reduce((a, p) => a + p.net, 0);
    notifyAdmins(d, `Payroll for ${month}: ${list.length} payslips (₹${total.toLocaleString("en-IN")}) need your approval.`, "payroll", "urgent");
    audit(d, "Sent payroll for approval", `${month} · ${list.length} payslips · ₹${total.toLocaleString("en-IN")}`);
    return list.length;
  });
}
/** Admin approves one, several or all payslips — each staff member sees theirs immediately. */
export function approvePayslips(ids) {
  need("admin");
  return tx("payroll", d => {
    let n = 0, total = 0;
    ids.forEach(id => {
      const p = d.payslips.find(x => x.id === id);
      if (!p || p.status !== "submitted") return;
      p.status = "paid"; p.paidOn = today(); p.approvedBy = me.ref; p.approvedAt = Date.now(); n++; total += p.net;
      notify(d, { role: "staff", ref: p.staffId }, `Your payslip for ${p.month} is ready — net pay ₹${p.net.toLocaleString("en-IN")}.`, "salary", "info");
    });
    if (n) { notifyDept(d, "finance", `${n} payslip${n > 1 ? "s" : ""} approved by ${me.name} and sent to staff.`, "payroll"); audit(d, "Approved payslips", `${n} payslips · ₹${total.toLocaleString("en-IN")}`); }
    return n;
  });
}
export function rejectPayslip(id, note) {
  need("admin");
  if (!String(note || "").trim()) throw new Error("Give a reason so finance can correct it.");
  tx("payroll", d => {
    const p = d.payslips.find(x => x.id === id);
    p.status = "rejected"; p.rejectNote = note.trim().slice(0, 200); p.rejectedBy = me.ref;
    notifyDept(d, "finance", `Payslip sent back: ${staff(p.staffId)?.name} (${p.month}) — ${p.rejectNote}`, "payroll", "urgent");
    audit(d, "Sent payslip back to finance", `${staff(p.staffId)?.name} · ${p.month} · ${p.rejectNote}`);
  });
}

/* ---------------- background checks: anything waiting 3 days becomes urgent ---------------- */
export function sweep() {
  if (!db) return;
  if (db.broadcasts?.some(b => b.status === "scheduled" && b.sendAt <= Date.now())) tx("broadcast", d => d.broadcasts.filter(b => b.status === "scheduled" && b.sendAt <= Date.now()).forEach(b => deliver(d, b)));
  const leads = db.leads.filter(l => leadOverdue(l) && !l.urgentNotified);
  const tks = db.tickets.filter(t => ticketOverdue(t) && !t.escalated);
  if (!leads.length && !tks.length) return;
  tx("sweep", d => {
    d.leads.filter(l => leadOverdue(l) && !l.urgentNotified).forEach(l => { l.urgentNotified = true; });
    if (leads.length) notifyAdmins(d, `${leads.length} enquir${leads.length === 1 ? "y has" : "ies have"} been pending for over 3 days with no action.`, "enquiries", "urgent");
    d.tickets.filter(t => ticketOverdue(t) && !t.escalated).forEach(t => {
      t.escalated = true;
      t.history.push({ at: Date.now(), by: { role: "system", ref: null }, action: "Escalated to admin — not completed in 3 days" });
      notifyAdmins(d, `${REQ_DEPTS[tdept(t)]} — not completed in 3 days: ${t.title}`, "tickets", "urgent");
      audit(d, `Escalated ${REQ_NOUN[tdept(t)]}`, t.title);
    });
  });
}

/* =====================================================================
   Messages to groups (admin: anyone · teachers: their own classes · finance: overdue families)
   ===================================================================== */
export const AUDIENCE = { everyone: "Everyone", families: "All students & parents", students: "All students", parents: "All parents", batch: "One or more classes", overdue: "Parents with overdue fees", dept: "A staff team", staff: "All staff", person: "One person" };
export function audiencesForMe() {
  if (me?.role === "admin") return ["families", "students", "parents", "batch", "overdue", "dept", "staff", "person", "everyone"];
  if (me?.role === "staff" && deptOf() === "teaching") return ["batch", "person"];
  if (me?.role === "staff" && deptOf() === "finance") return ["overdue"];
  return [];
}
/** Everyone a message would reach: [{role, ref}] without repeats. */
export function recipients(t, d = db) {
  const live = d.students.filter(s => s.status === "active"), out = [];
  const st = s => out.push({ role: "student", ref: s.id }), pa = s => out.push({ role: "parent", ref: s.parentId });
  const team = f => d.staff.filter(s => s.status === "active" && f(s)).forEach(s => out.push({ role: "staff", ref: s.id }));
  const roles = t.roles?.length ? t.roles : ["student", "parent"];
  if (["everyone", "families", "students"].includes(t.kind)) live.forEach(st);
  if (["everyone", "families", "parents"].includes(t.kind)) live.forEach(pa);
  if (["everyone", "staff"].includes(t.kind)) team(() => true);
  if (t.kind === "dept") team(s => (t.ids || []).includes(s.dept || "teaching"));
  if (t.kind === "batch") live.filter(s => (t.ids || []).includes(s.batchId)).forEach(s => { if (roles.includes("student")) st(s); if (roles.includes("parent")) pa(s); });
  if (t.kind === "overdue") live.filter(s => d.invoices.some(i => i.studentId === s.id && i.status === "unpaid" && i.due < today())).forEach(pa);
  if (t.kind === "person") (t.ids || []).forEach(x => { const [role, ref] = x.split("|"); if (role && ref) out.push({ role, ref }); });
  const seen = new Set();
  return out.filter(r => r.ref && !seen.has(r.role + r.ref) && seen.add(r.role + r.ref));
}
export function audienceLabel(t) {
  if (t.kind === "batch") return `${(t.ids || []).map(b => batch(b)?.short).join(", ")}${t.roles?.length === 1 ? ` (${t.roles[0]}s only)` : ""}`;
  if (t.kind === "dept") return (t.ids || []).map(x => DEPTS[x]).join(", ") + " team";
  if (t.kind === "person") return (t.ids || []).map(x => { const [role, ref] = x.split("|"); return nameOf({ role, ref }); }).join(", ");
  return AUDIENCE[t.kind] || "";
}
function checkAudience(t) {
  if (!audiencesForMe().includes(t.kind)) throw new Error("You don't have permission to message this group.");
  if (me.role !== "staff") return;
  const mine = myStudents();
  if (t.kind === "batch" && t.ids.some(b => !myBatchIds().includes(b))) throw new Error("You can message only the classes you teach.");
  if (t.kind === "person" && t.ids.some(x => { const [role, ref] = x.split("|"); return !mine.some(s => (role === "student" && s.id === ref) || (role === "parent" && s.parentId === ref)); })) throw new Error("You can message only students and parents of your own classes.");
}
function deliver(d, b) {
  const to = recipients(b.target, d);
  b.status = "sent"; b.sentAt = Date.now(); b.to = to.length;
  to.forEach(r => { notify(d, r, `${b.level === "urgent" ? "Urgent: " : ""}${b.title}`, "home", b.level); d.notifications[0].bc = b.id; });
  audit(d, "Sent a group message", `${b.title} (${to.length} people)`);
}
export function sendBroadcast({ title, text = "", level = "info", target, sendAt = 0 }) {
  need("staff", "admin"); checkAudience(target);
  if (!title?.trim()) throw new Error("Add a subject.");
  if (!text.trim()) throw new Error("Write the message.");
  const n = recipients(target).length;
  if (!n) throw new Error("Nobody matches this group yet. Choose at least one person or class.");
  if (sendAt && sendAt < Date.now() + 30e3) throw new Error("Choose a time in the future.");
  return tx("broadcast", d => {
    const b = { id: uid("bc"), title: title.trim(), text: text.trim(), level, target, by: { role: me.role, ref: me.ref }, at: Date.now(), sendAt: sendAt || 0, status: "scheduled", reads: {}, to: n };
    d.broadcasts.unshift(b);
    if (!sendAt) deliver(d, b); else audit(d, "Scheduled a group message", b.title);
    return b;
  });
}
export function cancelBroadcast(id) {
  need("staff", "admin");
  const b = db.broadcasts.find(x => x.id === id);
  if (!b || b.status !== "scheduled") throw new Error("This message has already been sent.");
  if (me.role !== "admin" && b.by.ref !== me.ref) throw new Error("You can cancel only your own messages.");
  tx("broadcast", d => { d.broadcasts = d.broadcasts.filter(x => x.id !== id); audit(d, "Cancelled a scheduled message", b.title); });
}
/** Correct a message. Waiting ones can also move to another time; sent ones change for everyone who opens them. */
export function updateBroadcast(id, patch, again = false) {
  need("admin");
  if (!patch.title?.trim()) throw new Error("Add a subject.");
  if (!patch.text?.trim()) throw new Error("Write the message.");
  tx("broadcast", d => {
    const b = d.broadcasts.find(x => x.id === id);
    if (!b) throw new Error("That message no longer exists.");
    if (b.status === "scheduled" && patch.sendAt) { if (patch.sendAt < Date.now() + 30e3) throw new Error("Choose a time in the future."); b.sendAt = patch.sendAt; }
    Object.assign(b, { title: patch.title.trim().slice(0, 100), text: patch.text.trim().slice(0, 1500), level: patch.level === "urgent" ? "urgent" : "info", editedAt: Date.now() });
    if (b.status === "sent") {
      if (again) { d.notifications = d.notifications.filter(n => n.bc !== id); b.reads = {}; b.seen = {}; deliver(d, b); }
      else d.notifications.forEach(n => { if (n.bc === id) { n.text = `${b.level === "urgent" ? "Urgent: " : ""}${b.title}`; n.level = b.level; } });
    }
    audit(d, again ? "Changed a message and sent it again" : "Changed a message", b.title);
  });
}
export function deleteBroadcast(id) {
  need("admin");
  tx("broadcast", d => { const b = d.broadcasts.find(x => x.id === id); d.broadcasts = d.broadcasts.filter(x => x.id !== id); d.notifications = d.notifications.filter(n => n.bc !== id); audit(d, "Deleted a message", b?.title || id); });
}
export const broadcastsForMe = () => db.broadcasts.filter(b => me.role === "admin" || (b.by.role === me.role && b.by.ref === me.ref));
/** A group message, only if it was sent to me (or I may manage it). */
export function broadcast(id) {
  const b = db.broadcasts.find(x => x.id === id);
  if (!b) return null;
  return me.role === "admin" || b.by.ref === me.ref || db.notifications.some(n => n.bc === id && n.to.role === me.role && n.to.ref === me.ref) ? b : null;
}

/* =====================================================================
   Centre calendar: events and holidays
   ===================================================================== */
export const EVENT_FOR = { all: "Everyone", families: "Students & parents", staff: "Staff only" };
export const eventsForMe = (from, to) => (db.events || []).filter(e => e.date >= from && e.date <= to && (me.role === "admin" || e.for === "all" || (e.for === "staff") === (me.role === "staff"))).sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
export function saveEvent({ id, title, date, time = "", note = "", for: who = "all", tell }) {
  need("admin");
  if (!title?.trim()) throw new Error("Name the event.");
  if (!date) throw new Error("Choose a date.");
  tx("event", d => {
    const e = id ? d.events.find(x => x.id === id) : null;
    const v = { title: title.trim(), date, time, note: note.trim(), for: who };
    if (e) Object.assign(e, v); else d.events.push({ id: uid("ev"), ...v });
    if (tell) recipients({ kind: who === "all" ? "everyone" : who }, d).forEach(r => notify(d, r, `${id ? "Changed: " : "New event: "}${v.title}, ${fmtShort(date)}${time ? " at " + time : ""}`, "calendar"));
    audit(d, id ? "Changed an event" : "Added an event", `${v.title} on ${date}`);
  });
}
export function deleteEvent(id) { need("admin"); tx("event", d => { const e = d.events.find(x => x.id === id); d.events = d.events.filter(x => x.id !== id); audit(d, "Removed an event", e?.title || ""); }); }
export function setHoliday(date, name, tell = true) {
  need("admin");
  if (!date || !name?.trim()) throw new Error("Add a date and a name.");
  tx("holiday", d => {
    d.settings.holidays[date] = name.trim();
    if (tell) recipients({ kind: "everyone" }, d).forEach(r => notify(d, r, `Holiday: no classes on ${fmtShort(date)} (${name.trim()})`, "calendar", date <= addDays(today(), 1) ? "urgent" : "info"));
    audit(d, "Added a holiday", `${name.trim()} on ${date}`);
  });
}
export function removeHoliday(date) {
  need("admin");
  tx("holiday", d => { const n = d.settings.holidays[date]; delete d.settings.holidays[date]; if (date >= today()) recipients({ kind: "everyone" }, d).forEach(r => notify(d, r, `Classes will run on ${fmtShort(date)} after all (${n} holiday removed)`, "calendar", "urgent")); audit(d, "Removed a holiday", `${n} on ${date}`); });
}
function fmtShort(s) { return new Date(s + "T12:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }); }
