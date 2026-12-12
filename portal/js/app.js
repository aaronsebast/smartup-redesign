/* Smart Up portal — app shell: sign-in, navigation, live updates. */
import * as D from "./db.js";
import { $, $$, esc, ago, fmtDate, today, debounce } from "./util.js";
import { icon, toast, modal, avatarImg } from "./ui.js";
import { initAssistant } from "./assistant.js";
import { initSentinel } from "./sentinel.js";

const ROLE_MOD = { parent: "./views/parent.js", student: "./views/student.js", staff: "./views/staff.js", admin: "./views/admin.js" };
const ROLE_NAME = { parent: "Parent", student: "Student", staff: "Staff", admin: "Admin" };
let mod = null, modFor = null, current = null, dirty = false, cleanup = null, seen = new Set(), timers = [];

const root = document.documentElement;
root.dataset.theme = localStorage.getItem("su-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
if (localStorage.getItem("su-portal-large") === "1") root.classList.add("large");

boot().catch(err => {
  console.error(err);
  document.body.innerHTML = `<div class="fatal"><img src="../assets/img/smartup-logo.png" alt="" width="64"><h1>The portal could not start</h1><p>${esc(err.message)}</p><p>Please refresh the page. If it keeps happening, call the office on +91 88919 10919.</p></div>`;
});

async function boot() {
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
  await D.init();
  initSentinel();
  D.onChange(onData);
  addEventListener("hashchange", () => D.me && route());
  const s = D.restore();
  if (s && ((s.role !== "parent" && s.role !== "student") || D.yearAccessOpen())) await enter();
  else showLogin();
  document.body.classList.remove("booting");
}

/* ---------------- sign-in ---------------- */
function showLogin() {
  $("#app").hidden = true;
  const L = $("#login");
  L.hidden = false;
  const params = new URLSearchParams(location.search);
  const role = ["parent", "student", "staff", "admin"].includes(params.get("role")) ? params.get("role") : "parent";
  const demo = { parent: ["parent1", "parent123"], student: ["student1", "student123"], staff: ["staff1", "staff123"], admin: ["admin1", "admin123"] };
  const y = D.db.settings.year;
  $("#yearLbl").textContent = `Academic year ${y.label} · 1 Apr – 31 Mar`;
  const setRole = r => {
    $$(".lg__role").forEach(b => { b.classList.toggle("on", b.dataset.role === r); b.setAttribute("aria-pressed", b.dataset.role === r); });
    $("#lgForm").dataset.role = r;
    $("#lgHello").textContent = { parent: "Welcome, parents", student: "Hello, learner", staff: "Staff sign-in", admin: "Administrator sign-in" }[r];
    $("#lgSub").textContent = { parent: "Attendance, results, fees and messages for your child — all in one place.", student: "Your classes, notes, exams and help from teachers.", staff: "Attendance, classes, marks, materials and requests.", admin: "Approvals, people, finance, reports and system health." }[r];
    $("#remWrap").hidden = !(r === "parent" || r === "student");
    $("#demoU").textContent = demo[r][0]; $("#demoP").textContent = demo[r][1];
    $("#demoDepts").hidden = r !== "staff";
  };
  $$(".lg__role").forEach(b => b.onclick = () => setRole(b.dataset.role));
  setRole(role);
  $("#demoFill").onclick = () => { const r = $("#lgForm").dataset.role; $("#lgU").value = demo[r][0]; $("#lgP").value = demo[r][1]; $("#lgP").focus(); };
  $$("[data-demo]").forEach(b => b.onclick = () => { const [u, p] = b.dataset.demo.split("|"); $("#lgU").value = u; $("#lgP").value = p; $("#demoU").textContent = u; $("#demoP").textContent = p; $("#lgBtn").focus(); });
  $("#pwEye").onclick = () => { const p = $("#lgP"); p.type = p.type === "password" ? "text" : "password"; $("#pwEye").setAttribute("aria-pressed", p.type === "text"); };
  $("#lgP").onkeyup = e => { $("#caps").hidden = !e.getModifierState?.("CapsLock"); };
  $("#forgot").onclick = () => modal({ title: "Forgot your password?", body: `<p>For your security, passwords are reset only by the Smart Up office after confirming who you are.</p><p style="margin-top:10px">Call or WhatsApp <b>+91 88919 10919</b> (Mon–Sat, 9 AM – 7 PM). You'll receive a temporary password and will be asked to set a new one at your next sign-in.</p>` });
  $("#lgForm").onsubmit = async e => {
    e.preventDefault();
    const err = $("#lgErr"), btn = $("#lgBtn");
    err.hidden = true; btn.disabled = true; btn.classList.add("busy");
    try {
      const s = await D.login($("#lgU").value, $("#lgP").value, $("#lgRem").checked);
      const chosen = $("#lgForm").dataset.role;
      if (s.role !== chosen) toast(`Signed in as ${s.role === "staff" && D.deptOf() !== "teaching" ? D.DEPTS[D.deptOf()] + " staff" : ROLE_NAME[s.role]}.`, "info");
      $("#lgP").value = "";
      await enter();
    } catch (ex) { err.textContent = ex.message; err.hidden = false; $("#lgP").select(); }
    finally { btn.disabled = false; btn.classList.remove("busy"); }
  };
}

/* ---------------- app shell ---------------- */
const DEPT_MOD = { marketing: "./views/marketing.js", finance: "./views/finance.js", it: "./views/it.js" };
const portalName = () => { const d = D.deptOf(); return D.me.role === "staff" && d !== "teaching" ? D.DEPTS[d] : ROLE_NAME[D.me.role]; };
async function enter() {
  const dept = D.deptOf();
  mod = await import(D.me.role === "staff" && DEPT_MOD[dept] ? DEPT_MOD[dept] : ROLE_MOD[D.me.role]);
  modFor = D.me.sid; // this page was built for this session; a switch (view as / back) reloads
  document.body.dataset.dept = D.me.role === "staff" ? dept : "";
  window.__suNav = mod.nav;
  $("#login").hidden = true;
  const app = $("#app");
  app.hidden = false;
  app.dataset.role = D.me.role;
  document.title = `${portalName()} portal · Smart Up`;
  seen = new Set(D.myNotifications().map(n => n.id));
  renderChrome();
  const va = $("#viewas");
  if (D.me.actor) {
    va.hidden = false; document.body.classList.add("is-viewas");
    va.innerHTML = `<span class="viewas__i">${icon("eye")}</span><span class="viewas__t"><b>Viewing as ${esc(D.me.name)}</b><small>${esc(portalName())} portal · opened by ${esc(D.me.actor.name)} (admin) · everything you do here is recorded in the activity log</small></span><button class="btn btn--sm viewas__b" id="vaBack">${icon("back")} Back to admin</button>`;
    $("#vaBack").onclick = () => { D.exitViewAs(); history.replaceState(null, "", "#/people"); location.reload(); };
  } else { va.hidden = true; document.body.classList.remove("is-viewas"); }
  initAssistant({ go, role: D.me.role });
  if (!location.hash || location.hash === "#") history.replaceState(null, "", "#/" + mod.home);
  route();
  timers.forEach(clearInterval);
  timers = [
    setInterval(D.heartbeat, 20e3),
    setInterval(() => { D.sweep(); if (!dirty) renderView(true); updateChrome(); }, 60e3) // keeps "live now", countdowns and 3-day escalations fresh
  ];
  D.heartbeat();
  idleGuard();
  const u = D.userOf(D.me.role, D.me.ref);
  if (u?.mustChange) setTimeout(() => toast("You're using a temporary password. Please change it in My profile.", "urgent", 7000), 800);
}

function signOut() { D.logout(); location.hash = ""; location.reload(); }
function renderChrome() {
  const p = D.personOf(D.me);
  $("#side").innerHTML = `
    <a class="brand" href="#/${mod.home}" aria-label="Smart Up portal home"><img src="../assets/img/smartup-logo.png" alt="" width="40" height="35"><span><b>Smart Up</b><small>${esc(portalName())} portal</small></span></a>
    <nav class="nav" aria-label="Portal sections">${mod.nav.map(g => `${g.group ? `<div class="nav__g">${esc(g.group)}</div>` : ""}${g.items.map(it => `<a class="nav__a" href="#/${it.id}" data-nav="${it.id}">${icon(it.icon)}<span>${esc(it.label)}</span><b class="nav__n" data-badge="${it.id}" hidden></b></a>`).join("")}`).join("")}</nav>
    <div class="side__foot"><div class="yr"><span class="dot"></span>AY ${esc(D.db.settings.year.label)}</div><a class="nav__a" href="../index.html">${icon("back")}<span>Back to website</span></a><button type="button" class="nav__a nav__out" data-signout>${icon("logout")}<span>Sign out</span></button></div>`;
  $("#who").innerHTML = `${avatarImg(p, 34)}<span class="who__t"><b>${esc(p?.name || D.me.name)}</b><small>${D.me.role === "staff" ? esc(p?.designation || "Staff") : ROLE_NAME[D.me.role]}${D.me.role === "parent" ? " · " + D.myStudents().map(s => s.name.split(" ")[0]).join(", ") : ""}</small></span>`;
  $("#who").onclick = () => go("profile");
  $("#themeBtn").onclick = () => { root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark"; localStorage.setItem("su-theme", root.dataset.theme); };
  $("#menuBtn").onclick = () => document.body.classList.toggle("nav-open");
  $("#scrim").onclick = () => document.body.classList.remove("nav-open");
  $("#bellBtn").onclick = openBell;
  $("#logoutBtn").onclick = signOut;
  if (!document.body.dataset.signoutWired) { document.body.dataset.signoutWired = "1"; document.addEventListener("click", e => { if (e.target.closest("[data-signout]")) signOut(); }); }
  updateChrome();
}

function updateChrome() {
  if (!D.me) return;
  const mine = D.myNotifications();
  const unread = mine.filter(n => !n.read).length;
  const b = $("#bellN"); b.textContent = unread > 9 ? "9+" : unread; b.hidden = !unread;
  if (unread > (updateChrome.last ?? unread)) { const bb = $("#bellBtn"); bb.classList.remove("is-ringing"); void bb.offsetWidth; bb.classList.add("is-ringing"); }
  updateChrome.last = unread;
  mod.nav.forEach(g => g.items.forEach(it => {
    const el = $(`[data-badge="${it.id}"]`);
    if (!el || !it.badge) return;
    const n = it.badge();
    el.hidden = !n; el.textContent = n; el.classList.toggle("is-urgent", !!it.urgent?.());
  }));
  // urgent strip: urgent notices for my classes + urgent unread notifications
  const urgent = mod.urgent ? mod.urgent() : [];
  const strip = $("#urgent");
  strip.hidden = !urgent.length;
  strip.innerHTML = urgent.slice(0, 3).map(u => `<div class="urg"><span class="urg__i">${icon("flag")}</span><span class="urg__t"><b>${esc(u.title)}</b>${u.text ? ` <span>${esc(u.text)}</span>` : ""}</span>${u.go ? `<a class="urg__go" href="#/${u.go}">View</a>` : ""}</div>`).join("");
  $("#liveDot").title = `Live · ${D.online().length} online`;
}

function openBell() {
  const list = D.myNotifications().slice(0, 40);
  const m = modal({
    title: "Notifications", kicker: `${list.filter(n => !n.read).length} unread`,
    body: list.length ? `<ul class="nlist">${list.map(n => `<li class="${n.read ? "" : "unread"} ${n.level === "urgent" ? "is-urgent" : ""}"><a href="#/${n.link}" data-nid="${n.id}"><span class="nlist__d"></span><span><span class="nlist__t">${esc(n.text)}</span><small>${ago(n.at)}</small></span></a></li>`).join("")}</ul>` : `<p class="muted">You're all caught up.</p>`,
    foot: `<button class="btn btn--ghost" id="readAll">Mark all as read</button><button class="btn btn--primary" data-close>Close</button>`,
    onMount(el, close) {
      $("#readAll", el).onclick = () => { D.markRead(true); close(); };
      $$("[data-nid]", el).forEach(a => a.addEventListener("click", () => { D.markRead(false, a.dataset.nid); close(); }));
    }
  });
  return m;
}

/* ---------------- routing ---------------- */
function parse() {
  const h = location.hash.replace(/^#\/?/, "");
  const [path, qs] = h.split("?");
  return { id: path || mod.home, params: Object.fromEntries(new URLSearchParams(qs || "")) };
}
export function go(id, params) {
  const q = params ? "?" + new URLSearchParams(params) : "";
  if (location.hash === `#/${id}${q}`) route(); else location.hash = `#/${id}${q}`;
}
function route() {
  if (!D.me) return;
  current = parse();
  if (!mod.views[current.id]) current = { id: mod.home, params: {} };
  $$(".nav__a[data-nav]").forEach(a => a.classList.toggle("on", a.dataset.nav === current.id));
  document.body.classList.remove("nav-open");
  const item = mod.nav.flatMap(g => g.items).find(i => i.id === current.id);
  $("#crumb").textContent = item ? item.label : current.id === "profile" ? "My profile" : "";
  renderView(false);
  $("#view").focus({ preventScroll: true });
  scrollTo({ top: 0 });
}
function renderView(soft) {
  if (!D.me || !current || D.me.sid !== modFor) return;
  const el = $("#view");
  const y = scrollY;
  try { cleanup?.(); } catch { /* ignore */ }
  dirty = false;
  $("#stale").hidden = true;
  try {
    el.classList.toggle("enter", !soft);
    cleanup = mod.views[current.id](el, current.params, { go, refresh: () => renderView(true), setDirty: v => (dirty = v) }) || null;
    if (soft) scrollTo({ top: y });
  } catch (e) {
    console.error(e);
    el.innerHTML = `<div class="card"><div class="card__b"><h3>Something went wrong on this page</h3><p class="muted">The error has been reported to the administrator automatically. Please try again.</p><button class="btn btn--primary" id="reloadBtn">Reload</button></div></div>`;
    $("#reloadBtn").onclick = () => location.reload();
    D.reportIncident({ level: "critical", message: `Page "${current.id}" failed for ${D.me.role}: ${e.message}` });
  }
}

/* ---------------- live updates from other tabs/devices ---------------- */
const rerender = debounce(() => {
  if (dirty) { $("#stale").hidden = false; return; }
  renderView(true);
}, 120);
function onData(evt) {
  if (!D.me || !mod) return;
  if (evt.type === "error") { toast(evt.error, "err"); return; }
  // was my access revoked (account disabled / year closed)?
  const u = D.userOf(D.me.role, D.me.ref);
  if (!u || u.status !== "active" || ((D.me.role === "parent" || D.me.role === "student") && !D.yearAccessOpen())) {
    D.logout(); alert("Your access has been changed by the administrator. Please sign in again."); location.reload(); return;
  }
  D.myNotifications().forEach(n => {
    if (!seen.has(n.id)) { seen.add(n.id); if (evt.remote || !evt.by || evt.by.ref !== D.me.ref) toast(n.text, n.level === "urgent" ? "urgent" : "info", 6500); }
  });
  updateChrome();
  rerender();
}
$("#stale")?.addEventListener("click", () => renderView(true));
$("#view")?.addEventListener("input", e => { if (e.target.closest("[data-keep]")) dirty = true; });

/* sign staff/admin out after 30 minutes of inactivity */
function idleGuard() {
  if (D.me.role !== "staff" && D.me.role !== "admin") return;
  let last = Date.now();
  ["pointerdown", "keydown", "scroll"].forEach(ev => addEventListener(ev, () => (last = Date.now()), { passive: true }));
  timers.push(setInterval(() => {
    if (Date.now() - last > 30 * 60e3) { D.logout(); alert("You were signed out after 30 minutes of inactivity."); location.reload(); }
  }, 30e3));
}
