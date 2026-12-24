/* Smart Up portal — app shell: sign-in, navigation, live updates. */
import * as D from "./db.js";
import { $, $$, esc, fmtTime, today, toMin, nowHM, debounce } from "./util.js";
import { icon, toast, modal, avatarImg, popover, centre, confirm1 } from "./ui.js";
import { openPalette, remember } from "./palette.js";
import { openInbox, drawInbox } from "./inbox.js";
import { actionsFor } from "./actions.js";
import { dayBoard, boardDay, tickBoards } from "./board.js";
import { countUp, snapshot, showChanges, slideMarker } from "./motion.js";
import { initAssistant } from "./assistant.js";
import { initSentinel } from "./sentinel.js";
import { loginDone, swapView, flipBefore } from "./anim.js";
import { checkUrgent, drawUrgent, setHomeCheck, urgentOpen } from "./urgent.js";
import { mountWidgets, widgetPrefs, setWidget } from "./widgets.js";

const ROLE_MOD = { parent: "./views/parent.js", student: "./views/student.js", staff: "./views/staff.js", admin: "./views/admin.js" };
const ROLE_NAME = { parent: "Parent", student: "Student", staff: "Staff", admin: "Admin" };
let own = null; // set by a page that updates itself (for example while someone is typing a message)
let mod = null, modFor = null, current = null, dirty = false, cleanup = null, seen = new Set(), timers = [];

const root = document.documentElement;
root.dataset.theme = localStorage.getItem("su-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
if (localStorage.getItem("su-portal-large") === "1") root.classList.add("large");
if (localStorage.getItem("su-calm") === "1") root.classList.add("calm");
if (localStorage.getItem("su-side") === "min") document.body.classList.add("side-min");

boot().catch(err => {
  console.error(err);
  document.body.innerHTML = `<div class="fatal"><img src="../assets/img/smartup-logo.png" alt="" width="64"><h1>The portal could not start</h1><p>${esc(err.message)}</p><p>Please refresh the page. If it keeps happening, call the office on +91 88919 10919.</p></div>`;
});

async function boot() {
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
  await D.init();
  syncCentre();
  initSentinel();
  D.onChange(onData);
  addEventListener("hashchange", () => D.me && route());
  addEventListener("online", net); addEventListener("offline", net); net();
  setInterval(tickBoards, 15e3);
  const s = await D.restore();
  if (s && ((s.role !== "parent" && s.role !== "student") || D.yearAccessOpen())) await enter();
  else showLogin();
  document.body.classList.remove("booting");
}

const syncCentre = () => ["name", "branch", "city", "phone"].forEach(k => (centre[k] = D.db.settings[k] || ""));

/* ---------------- sign-in ---------------- */
function showLogin() {
  $("#app").hidden = true;
  const L = $("#login");
  L.hidden = false;
  const params = new URLSearchParams(location.search);
  const role = ["parent", "student", "staff", "admin"].includes(params.get("role")) ? params.get("role") : "parent";
  const demo = { parent: ["parent1", "parent123"], student: ["student1", "student123"], staff: ["staff1", "staff123"], admin: ["admin1", "admin123"] };
  const y = D.db.settings.year;
  $("#yearLbl").textContent = `Academic year ${y.label}`;
  $("#lgBoard").innerHTML = dayBoard(boardDay(), { who: "batch" }); $$("#lgBoard button").forEach(b => { b.tabIndex = -1; b.disabled = true; });
  tickBoards($("#lgBoard"));
  const setRole = r => {
    $$(".lg__role").forEach(b => { b.classList.toggle("on", b.dataset.role === r); b.setAttribute("aria-pressed", b.dataset.role === r); });
    $("#lgForm").dataset.role = r;
    $("#lgHello").textContent = { parent: "Welcome, parents", student: "Hello, learner", staff: "Staff sign-in", admin: "Administrator sign-in" }[r];
    $("#lgSub").textContent = { parent: "Attendance, results, fees and messages for your child, all in one place.", student: "Your classes, notes, exams and help from teachers.", staff: "Attendance, classes, marks, materials and requests.", admin: "Approvals, people, finance, reports and system health." }[r];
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
  $("#forgot").onclick = () => modal({ title: "Forgot your password?", body: `<p>For your security, passwords are reset only by the Smart Up office after confirming who you are.</p><p style="margin-top:10px">Call or WhatsApp <b>${esc(centre.phone)}</b> (Mon–Sat, 9 AM – 7 PM). You'll receive a temporary password and will be asked to set a new one at your next sign-in.</p>` });
  $("#lgForm").onsubmit = async e => {
    e.preventDefault();
    const err = $("#lgErr"), btn = $("#lgBtn");
    err.hidden = true; btn.disabled = true; btn.classList.add("busy");
    try {
      const s = await D.login($("#lgU").value, $("#lgP").value, $("#lgRem").checked);
      const chosen = $("#lgForm").dataset.role;
      if (s.role !== chosen) toast(`Signed in as ${s.role === "staff" && D.deptOf() !== "teaching" ? D.DEPTS[D.deptOf()] + " staff" : ROLE_NAME[s.role]}.`, "info");
      $("#lgP").value = "";
      await loginDone(btn, enter);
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
    setInterval(() => { D.sweep(); if (!dirty && !own) renderView(true); updateChrome(); remindClasses(); }, 60e3) // keeps "live now", countdowns and 3-day escalations fresh
  ];
  D.heartbeat();
  setHomeCheck(() => !current || current.id === mod.home);
  drawUrgent(); checkUrgent(900);
  idleGuard(); remindClasses(); offerTour();
  const u = D.userOf(D.me.role, D.me.ref);
  if (u?.mustChange) setTimeout(() => toast("You're using a temporary password. Please change it in My profile.", "urgent", 7000), 800);
}

function signOut() { D.logout(); location.hash = ""; location.reload(); }
const GK = () => `su-groups-${D.me.role}`;
const closedGroups = () => { try { return JSON.parse(localStorage.getItem(GK())) || mod.nav.filter(g => g.closed).map(g => g.group); } catch { return []; } };
const refresh = () => renderView(true);
function renderChrome() {
  const p = D.personOf(D.me), shut = closedGroups();
  $("#side").innerHTML = `
    <a class="brand" href="#/${mod.home}" aria-label="Smart Up portal home"><img src="../assets/img/smartup-logo.png" alt="" width="40" height="35"><span><b>Smart Up</b><small>${esc(portalName())} portal</small></span></a><button type="button" class="icon-btn side__x" id="sideX" aria-label="Close menu">${icon("x")}</button>
    <nav class="nav" aria-label="Portal sections">${mod.nav.map((g, i) => `<div class="nav__s ${g.group && shut.includes(g.group) ? "is-shut" : ""}">${g.group ? `<button type="button" class="nav__g" data-grp="${esc(g.group)}" aria-expanded="${!shut.includes(g.group)}" aria-controls="grp${i}"><span>${esc(g.group)}</span><b class="nav__n" hidden></b>${icon("chevron")}</button>` : ""}<div class="nav__l" id="grp${i}"><div>${g.items.map(it => `<a class="nav__a" href="#/${it.id}" data-nav="${it.id}" title="${esc(it.label)}">${icon(it.icon)}<span>${esc(it.label)}</span><b class="nav__n" data-badge="${it.id}" hidden></b></a>`).join("")}</div></div></div>`).join("")}</nav>
    <div class="side__foot"><a class="nav__a" href="../index.html" title="Back to website">${icon("back")}<span>Back to website</span></a><button type="button" class="nav__a nav__out" data-signout title="Sign out">${icon("logout")}<span>Sign out</span></button></div>`;
  $$("[data-grp]").forEach(b => b.onclick = () => {
    const box = b.parentElement, now = !box.classList.contains("is-shut"); box.classList.toggle("is-shut", now); b.setAttribute("aria-expanded", !now);
    const l = closedGroups().filter(x => x !== b.dataset.grp); if (now) l.push(b.dataset.grp); localStorage.setItem(GK(), JSON.stringify(l));
    updateChrome(); setTimeout(() => slideMarker($(".nav")), 260);
  });
  // phones: the four most used pages stay under the thumb
  const four = mod.nav.flatMap(g => g.items).filter(i => (TABS[D.deptOf()] || TABS[D.me.role] || []).includes(i.id)).sort((x, y) => { const o = TABS[D.deptOf()] || TABS[D.me.role]; return o.indexOf(x.id) - o.indexOf(y.id); });
  $("#tabbar").innerHTML = four.map(i => `<a href="#/${i.id}" data-tabn="${i.id}">${icon(i.icon)}<span>${esc(SHORT[i.id] || i.label)}</span><b hidden></b></a>`).join("") + `<button type="button" id="tabMenu">${icon("menu")}<span>Menu</span></button>`;
  $("#tabMenu").onclick = () => document.body.classList.toggle("nav-open");
  $("#who").innerHTML = `${avatarImg(p, 34)}<span class="who__t"><b>${esc(p?.name || D.me.name)}</b><small>${D.me.role === "staff" ? esc(p?.designation || "Staff") : ROLE_NAME[D.me.role]}</small></span>`;
  $("#who").onclick = () => popover($("#who"), `<div class="pop__h">${avatarImg(p, 40)}<div><b>${esc(p?.name || D.me.name)}</b><small>${esc(portalName())} account</small></div></div>
    <a class="pop__i" href="#/profile" data-p>${icon("user")} My profile and password</a>
    <button type="button" class="pop__i" data-s="large" role="switch" aria-checked="${root.classList.contains("large")}">${icon("eye")} Larger text <i class="tgl"></i></button>
    <button type="button" class="pop__i" data-dark role="switch" aria-checked="${root.dataset.theme === "dark"}">${icon("moon")} Dark colours <i class="tgl"></i></button>
    <button type="button" class="pop__i" data-w role="switch" aria-checked="${widgetPrefs().sky}">${icon("sun")} Time and weather <i class="tgl"></i></button>
    <button type="button" class="pop__i" data-s="calm" role="switch" aria-checked="${root.classList.contains("calm")}">${icon("pulse")} Less movement <i class="tgl"></i></button>
    <button type="button" class="pop__i" data-tour>${icon("help")} Show me around</button><button type="button" class="pop__i" data-keys>${icon("bolt")} Keyboard shortcuts</button><button type="button" class="pop__i is-out" data-signout>${icon("logout")} Sign out</button>`, (el, close) => {
    $("[data-p]", el).onclick = close; $("[data-tour]", el).onclick = () => { close(); tour(); }; $("[data-keys]", el).onclick = () => { close(); shortcuts(); };
    $("[data-dark]", el).onclick = e => { $("#themeBtn").click(); e.currentTarget.setAttribute("aria-checked", root.dataset.theme === "dark"); };
    $("[data-w]", el).onclick = e => { const on = !widgetPrefs().sky; setWidget("sky", on); e.currentTarget.setAttribute("aria-checked", on); if (on && current?.id !== mod.home) toast("It is on your home page.", "info"); };
    $$("[data-s]", el).forEach(b => b.onclick = () => { const k = b.dataset.s, on = root.classList.toggle(k); localStorage.setItem(k === "large" ? "su-portal-large" : "su-calm", on ? "1" : "0"); b.setAttribute("aria-checked", on); });
  });
  $("#themeBtn").onclick = () => { root.classList.add("theming"); root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark"; localStorage.setItem("su-theme", root.dataset.theme); setTimeout(() => root.classList.remove("theming"), 400); };
  $("#menuBtn").onclick = () => { if (innerWidth <= 960) { document.body.classList.toggle("nav-open"); return; } const min = document.body.classList.toggle("side-min"); localStorage.setItem("su-side", min ? "min" : "full"); setTimeout(() => slideMarker($(".nav")), 320); };
  $("#sideX").onclick = () => { document.body.classList.remove("nav-open"); $("#tabMenu")?.focus({ preventScroll: true }); };
  $("#pageX").onclick = closePage;
  $("#scrim").onclick = () => document.body.classList.remove("nav-open");
  $("#bellBtn").onclick = () => openInbox(go);
  $("#findBtn").onclick = search;
  $("#newBtn").onclick = openNew;
  $("#liveDot").onclick = () => { const on = D.online(); popover($("#liveDot"), `<div class="pop__h"><div><b>${navigator.onLine ? "Live" : "Offline"}</b><small>${navigator.onLine ? "Changes appear here the moment they are made" : "You can keep reading. Changes made elsewhere appear when you reconnect"}</small></div></div>${D.me.role === "admin" ? on.map(o => `<div class="pop__i pop__i--t">${avatarImg(D.personOf(o) || o, 26)} ${esc(o.name)}<small>${ROLE_NAME[o.role] || ""}</small></div>`).join("") : ""}`); };
  if (!document.body.dataset.wired) {
    document.body.dataset.wired = "1";
    document.addEventListener("click", e => { if (e.target.closest("[data-signout]")) signOut(); });
    document.addEventListener("keydown", keys);
    addEventListener("resize", debounce(() => slideMarker($(".nav")), 150));
  }
  updateChrome();
}
const TABS = { admin: ["home", "people", "send", "calendar"], teaching: ["home", "attendance", "schedule", "students"], finance: ["home", "approvals", "fees", "payroll"], it: ["home", "tickets", "calendar", "messages"], marketing: ["home", "leads", "requests", "messages"], parent: ["home", "attendance", "results", "fees"], student: ["home", "schedule", "materials", "results"] };
const SHORT = { home: "Home", schedule: "Classes", materials: "Notes", results: "Results", send: "Message", leads: "Enquiries", students: "Students", fees: "Fees", approvals: "Approvals", tickets: "Tickets", requests: "Requests" };
const search = () => openPalette({ nav: mod.nav, go, refresh });
/** The X beside a page's name: back to the list it came from, or home. */
async function closePage() {
  if (dirty && !(await confirm1("Close without saving?", "What you typed on this page will be lost.", "Close page", true))) return;
  dirty = false;
  current?.id === "student" ? go(D.me.role === "admin" ? "people" : "students") : go(mod.home);
}
function openNew() {
  const list = actionsFor(go, refresh);
  popover($("#newBtn"), `<div class="pop__h"><b>Start something new</b></div><div class="pop__g ${list.length > 5 ? "two" : ""}">${list.map((a, i) => `<button type="button" class="pop__i" data-a="${i}">${icon(a.icon)}<span>${esc(a.label)}${a.hint ? `<small>${esc(a.hint)}</small>` : ""}</span></button>`).join("")}</div>`, (el, close) => $$("[data-a]", el).forEach(b => b.onclick = () => { close(); list[+b.dataset.a].run(); }));
}
function keys(e) {
  if (!D.me || !mod) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); search(); return; }
  if (e.key === "Enter" && e.target.matches?.("tr.click")) { e.target.click(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test(document.activeElement?.tagName) || $(".mdl, .pal, .pop, .ibx, .tour")) return;
  if (e.key === "n") { e.preventDefault(); openNew(); }
  if (e.key === "b") { e.preventDefault(); openInbox(go); }
  if (e.key === "[") $("#menuBtn").click();
  if (e.key === "?") shortcuts();
}
function shortcuts() {
  const k = [["Ctrl K", "Search people, pages and actions"], ["/", "Ask Smart Up AI"], ["N", "Open the New menu"], ["B", "Open notifications"], ["[", "Make the side menu narrow or wide"], ["Esc", "Close what is open"], ["?", "Show this list"]];
  modal({ title: "Keyboard shortcuts", body: `<dl class="keys">${k.map(([a, b]) => `<dt>${a.split(" ").map(x => `<kbd>${esc(x)}</kbd>`).join(" ")}</dt><dd>${esc(b)}</dd>`).join("")}</dl>`, foot: `<button class="btn btn--primary" data-close>Done</button>` });
}
function net() {
  const off = !navigator.onLine; document.body.classList.toggle("is-off", off);
  const d = $("#liveDot"); if (d) d.lastChild.textContent = off ? "Offline" : "Live";
  if (net.was !== undefined && net.was !== off && D.me) toast(off ? "You are offline. You can keep reading; reconnect to see new updates." : "Back online.", off ? "info" : "ok");
  net.was = off;
}
/* "Physics starts in 15 minutes": once per class, on the screen that is open */
function remindClasses() {
  const r = D.me?.role; if (!r || r === "admin" || (r === "staff" && D.deptOf() !== "teaching") || D.me.actor) return;
  const n = toMin(nowHM());
  D.sessions(r === "staff" ? { staffId: D.me.ref } : { batchIds: D.myBatchIds() }, today(), today()).forEach(s => {
    const left = toMin(s.start) - n, k = "su-soon-" + s.key + s.start;
    if (s.cancelled || left < 0 || left > 15 || sessionStorage.getItem(k)) return;
    sessionStorage.setItem(k, "1"); toast(`${s.subject} (${D.batch(s.batchId).short}) starts ${left ? `in ${left} minute${left === 1 ? "" : "s"}` : "now"}, ${s.mode === "online" ? "online" : s.room || "at the centre"}.`, "info", 9000);
  });
}

/* ---------------- a short tour of the frame, offered once ---------------- */
const TK = () => `su-tour-${D.me.role}`;
function offerTour() {
  $(".hint")?.remove();
  if (D.me.actor || localStorage.getItem(TK())) return;
  const el = document.createElement("div"); el.className = "hint";
  el.innerHTML = `<span>First time here? See where everything is in 20 seconds.</span><button type="button" class="btn btn--sm btn--primary" data-y>Show me around</button><button type="button" class="icon-btn" data-n aria-label="Not now">${icon("x")}</button>`;
  $("#urgent").after(el);
  const done = () => { localStorage.setItem(TK(), "1"); el.remove(); };
  $("[data-y]", el).onclick = () => { done(); tour(); }; $("[data-n]", el).onclick = done;
}
function tour() {
  const small = innerWidth <= 960;
  const steps = [[small ? "#tabbar" : ".nav", "Your pages", small ? "The pages you use most are here. Menu shows the rest." : "Everything is in this menu. A number means something is waiting for you."], ["#findBtn", "Find anything", "Type a name, a class or what you want to do. On a computer, press Ctrl K."], ["#newBtn", "Start something new", "Every action you can take, in one list."], ["#bellBtn", "Notifications", "Updates arrive here the moment they happen."], ["#askBtn", "Ask Smart Up AI", "Ask in your own words and get answers from your records."]].filter(([q]) => $(q)?.offsetParent !== null || q === "#tabbar");
  let i = 0; const el = document.createElement("div"); el.className = "tour"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Tour"); document.body.append(el);
  const end = () => { el.remove(); removeEventListener("keydown", k); }; const k = e => { if (e.key === "Escape") end(); }; addEventListener("keydown", k);
  const show = () => {
    const [q, t, d] = steps[i], r = $(q).getBoundingClientRect(), last = i === steps.length - 1;
    const w = Math.min(300, innerWidth - 24), tall = r.height > innerHeight / 2, below = !tall && r.bottom + 190 < innerHeight;
    const top = tall ? Math.max(20, r.top + 40) : below ? r.bottom + 14 : r.top - 180, left = tall ? r.right + 16 : Math.max(12, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 12));
    el.innerHTML = `<div class="tour__o" style="left:${r.left - 6}px;top:${r.top - 6}px;width:${r.width + 12}px;height:${r.height + 12}px"></div><div class="tour__c" style="left:${left}px;top:${top}px;width:${w}px"><button type="button" class="icon-btn tour__x" data-ex aria-label="Close the tour">${icon("x")}</button><b>${esc(t)}</b><p>${esc(d)}</p><div><small>${i + 1} of ${steps.length}</small><button type="button" class="btn btn--ghost btn--sm" data-e>Close</button>${last ? "" : `<button type="button" class="btn btn--primary btn--sm" data-g>Next</button>`}</div></div>`;
    $("[data-e]", el).onclick = $("[data-ex]", el).onclick = end; if (!last) $("[data-g]", el).onclick = () => { i++; show(); }; ($("[data-g]", el) || $("[data-e]", el)).focus();
  };
  show();
}

/* A red strip can be closed until the next sign-in. It comes back sooner if what it says changes. */
const HK = () => `su-strips-${D.me?.sid || ""}`;
const hiddenStrips = () => { try { const l = JSON.parse(sessionStorage.getItem(HK()) || "[]"); return Array.isArray(l) ? l : []; } catch { return []; } };
function updateChrome() {
  if (!D.me) return;
  const unread = D.myNotifications().filter(n => !n.read).length;
  const b = $("#bellN"); b.textContent = unread > 9 ? "9+" : unread; b.hidden = !unread;
  document.title = `${unread ? `(${unread}) ` : ""}${portalName()} portal · Smart Up`;
  if (unread > (updateChrome.last ?? unread)) { const bb = $("#bellBtn"); bb.classList.remove("is-ringing"); void bb.offsetWidth; bb.classList.add("is-ringing"); }
  updateChrome.last = unread;
  mod.nav.forEach(g => {
    let sum = 0, hot = false;
    g.items.forEach(it => {
      const el = $(`[data-badge="${it.id}"]`); if (!el || !it.badge) return;
      const n = it.badge(), u = !!n && !!it.urgent?.(); sum += n; hot ||= u;
      if (el.textContent !== String(n) && n) { el.classList.remove("pop-in"); void el.offsetWidth; el.classList.add("pop-in"); }
      el.hidden = !n; el.textContent = n; el.classList.toggle("is-urgent", u);
      const tb = $(`[data-tabn="${it.id}"] b`); if (tb) { tb.hidden = !n; tb.textContent = n > 9 ? "9+" : n; }
    });
    const gb = g.group && $(`[data-grp="${CSS.escape(g.group)}"] .nav__n`); if (gb) { gb.hidden = !sum; gb.textContent = sum; gb.classList.toggle("is-urgent", hot); }
  });
  const urgent = (mod.urgent ? mod.urgent() : []).filter(u => !hiddenStrips().includes(u.title + (u.text || ""))), strip = $("#urgent");
  strip.hidden = !urgent.length;
  const html = urgent.slice(0, 3).map(u => `<div class="urg"><span class="urg__i">${icon("flag")}</span><span class="urg__t"><b>${esc(u.title)}</b>${u.text ? ` <span>${esc(u.text)}</span>` : ""}</span>${u.go ? `<a class="urg__go" href="#/${u.go}">Open</a>` : ""}<button type="button" class="icon-btn urg__x" aria-label="Hide this for now">${icon("x")}</button></div>`).join("");
  if (strip._h !== html) { strip._h = html; strip.innerHTML = html; $$(".urg__x", strip).forEach((b, i) => b.onclick = () => { const u = urgent[i]; try { sessionStorage.setItem(HK(), JSON.stringify([...hiddenStrips(), u.title + (u.text || "")].slice(-30))); } catch { /* fine */ } updateChrome(); }); }
  drawUrgent();
  drawInbox();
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
  own = null;
  const shown = current.id === "student" ? (D.me.role === "admin" ? "people" : "students") : current.id; // a student's page belongs to its list
  $$(".nav__a[data-nav]").forEach(a => { const on = a.dataset.nav === shown; a.classList.toggle("on", on); on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"); });
  $$("[data-tabn]").forEach(a => a.classList.toggle("on", a.dataset.tabn === shown));
  document.body.classList.remove("nav-open");
  const g = mod.nav.find(g => g.items.some(i => i.id === shown)), item = g?.items.find(i => i.id === shown);
  const grp = $(".nav__a.on")?.closest(".nav__s"); if (grp?.classList.contains("is-shut")) { grp.classList.remove("is-shut"); $(".nav__g", grp)?.setAttribute("aria-expanded", "true"); }
  slideMarker($(".nav")); setTimeout(() => slideMarker($(".nav")), 280);
  $("#crumb").textContent = item ? item.label : current.id === "profile" ? "My profile" : "";
  { const x = $("#pageX"), nm = $("#crumb").textContent; x.hidden = current.id === mod.home; x.setAttribute("aria-label", `Close ${nm || "this page"}`); x.title = "Close this page"; }
  if (item) remember(item.id, item.label);
  const hint = $(".hint"); if (hint) hint.hidden = current.id !== mod.home;
  drawUrgent();
  swapView(() => { renderView(false); $("#view").focus({ preventScroll: true }); scrollTo({ top: 0 }); });
}
function renderView(soft) {
  if (!D.me || !current || D.me.sid !== modFor) return;
  const el = $("#view");
  const y = scrollY, before = soft ? snapshot(el) : null;
  if (soft) flipBefore(el);
  try { cleanup?.(); } catch { /* ignore */ }
  dirty = false;
  $("#stale").hidden = true;
  try {
    el.classList.toggle("enter", !soft); el.classList.toggle("soft", soft);
    cleanup = mod.views[current.id](el, current.params, { go, refresh, setDirty: v => (dirty = v), own: fn => (own = fn) }) || null;
    if (current.id === mod.home) mountWidgets(el);
    if (soft) { scrollTo({ top: y }); showChanges(el, before); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove("soft"))); } else countUp(el);
    if (current.params.q) { const f = $("[data-tsearch]", el); if (f) { f.value = current.params.q; f.dispatchEvent(new Event("input")); } }
  } catch (e) {
    console.error(e);
    el.innerHTML = `<div class="card"><div class="card__b"><h3>Something went wrong on this page</h3><p class="muted">The error has been reported to the administrator automatically. Please try again.</p><button class="btn btn--primary" id="reloadBtn">Reload</button></div></div>`;
    $("#reloadBtn").onclick = () => location.reload();
    D.reportIncident({ level: "critical", message: `Page "${current.id}" failed for ${D.me.role}: ${e.message}` });
  }
}

/* ---------------- live updates from other tabs/devices ---------------- */
const rerender = debounce(() => {
  if (own) { own(); return; }
  if (dirty) { $("#stale").hidden = false; return; }
  renderView(true);
}, 120);
function onData(evt) {
  syncCentre();
  if (!D.me || !mod) return;
  if (evt.type === "error") { toast(evt.error, "err"); return; }
  // was my access revoked (account disabled / year closed)?
  const u = D.userOf(D.me.role, D.me.ref);
  if (!u || u.status !== "active" || ((D.me.role === "parent" || D.me.role === "student") && !D.yearAccessOpen())) {
    D.logout(); alert("Your access has been changed by the administrator. Please sign in again."); location.reload(); return;
  }
  const loud = new Set(D.urgentForMe().filter(u => !u.seen).map(u => u.id)); // these open full screen, so no toast as well
  D.myNotifications().forEach(n => {
    if (!seen.has(n.id)) { seen.add(n.id); if (loud.has(n.bc) || loud.has(n.nt)) return; if (evt.remote || !evt.by || evt.by.ref !== D.me.ref) toast(n.text, n.level === "urgent" ? "urgent" : "info", 6500); }
  });
  updateChrome();
  if (loud.size) checkUrgent(150);
  if (!urgentOpen()) rerender(); else setTimeout(rerender, D.urgentSecs() * 1000 + 700);
}
$("#stale")?.addEventListener("click", () => renderView(true));
$("#view")?.addEventListener("input", e => { if (e.target.closest("[data-keep]")) dirty = true; });

/* sign staff/admin out after 30 minutes of inactivity */
function idleGuard() {
  if (D.me.role !== "staff" && D.me.role !== "admin") return;
  let last = Date.now();
  D.touch();
  ["pointerdown", "keydown", "scroll"].forEach(ev => addEventListener(ev, () => { last = Date.now(); D.touch(); }, { passive: true }));
  timers.push(setInterval(() => {
    if (Date.now() - last > 30 * 60e3) { D.logout(); alert("You were signed out after 30 minutes of inactivity."); location.reload(); }
  }, 30e3));
}
