/* ============================================================
   Smart Up — Portal demo logic (vanilla JS, no deps)
   Views, role switching, SVG charts, live countdown.
   ============================================================ */
(function () {
  "use strict";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  /* Theme */
  const root = document.documentElement;
  try { const t = localStorage.getItem("su-theme"); if (t) root.setAttribute("data-theme", t); } catch (e) {}
  const tt = $("#themeToggle");
  if (tt) tt.addEventListener("click", () => {
    const n = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", n);
    try { localStorage.setItem("su-theme", n); } catch (e) {}
    drawCharts();
  });

  /* Sidebar (mobile) */
  const side = $("#side"), sideBtn = $("#sideBtn");
  if (sideBtn) sideBtn.addEventListener("click", () => side.classList.toggle("is-open"));

  /* View routing */
  const navLinks = $$("#sideNav a");
  const panels = $$(".panel");
  function show(view) {
    panels.forEach(p => p.classList.toggle("is-active", p.dataset.panel === view));
    navLinks.forEach(a => a.classList.toggle("is-active", a.dataset.view === view));
    if (side) side.classList.remove("is-open");
    if (view === "tests" || view === "attendance") drawCharts();
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  }
  navLinks.forEach(a => a.addEventListener("click", (e) => { e.preventDefault(); const v = a.dataset.view; history.replaceState(null, "", "#" + v); show(v); }));
  $$("[data-jump]").forEach(b => b.addEventListener("click", (e) => { e.preventDefault(); show(b.dataset.jump); history.replaceState(null, "", "#" + b.dataset.jump); }));
  const initial = (location.hash || "#dashboard").slice(1);
  show($$("#sideNav a").some(a => a.dataset.view === initial) ? initial : "dashboard");

  /* Role switching */
  const ROLES = {
    student: { name: "Aarav", av: "AN", greet: "Here’s what’s happening in your learning today.",
      kpis: [
        ["Attendance", "96%", "ic1", "up", "+2% this month"],
        ["Avg. test score", "87%", "ic2", "up", "+5% vs last term"],
        ["Pending homework", "3", "ic3", "down", "2 due this week"],
        ["Doubts answered", "12", "ic4", "up", "this month"],
      ] },
    parent: { name: "Mr. Menon", av: "PM", greet: "Here’s how Aarav is doing this week.",
      kpis: [
        ["Aarav’s attendance", "96%", "ic1", "up", "Present 96/100"],
        ["Avg. test score", "87%", "ic2", "up", "+5% vs last term"],
        ["Fees status", "1 due", "ic3", "down", "₹6,000 by 15 Jan"],
        ["Teacher notes", "2", "ic4", "up", "new this week"],
      ] },
    staff: { name: "Mrs. Anjali", av: "AA", greet: "You have 3 classes and 18 submissions to review today.",
      kpis: [
        ["Classes today", "3", "ic1", "up", "next at 10:30"],
        ["Submissions", "18", "ic2", "down", "to grade"],
        ["Open doubts", "7", "ic3", "down", "awaiting reply"],
        ["Batch avg.", "82%", "ic4", "up", "Class 10 CBSE"],
      ] },
    admin: { name: "Admin", av: "AD", greet: "Institute overview for December 2026.",
      kpis: [
        ["Active students", "412", "ic1", "up", "+23 this month"],
        ["Live batches", "28", "ic2", "up", "across 2 boards"],
        ["Revenue (MTD)", "₹7.4L", "ic3", "up", "+12% MoM"],
        ["Fee collection", "94%", "ic4", "up", "on-time rate"],
      ] },
  };
  const ICONS = {
    ic1: ['var(--tint-brand)', 'var(--color-brand)', '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'],
    ic2: ['#e7f6ec', 'var(--color-success)', '<path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 5-6"/>'],
    ic3: ['#fdeccf', 'var(--color-warning)', '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>'],
    ic4: ['var(--tint-accent)', 'var(--color-accent)', '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z"/>'],
  };
  function renderKpis(role) {
    const box = $("#kpiCards"); if (!box) return;
    box.innerHTML = ROLES[role].kpis.map(([label, val, ic, dir, delta]) => {
      const [bg, fg, path] = ICONS[ic];
      return `<div class="kpi"><div class="ic" style="background:${bg};color:${fg}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${path}</svg></div>
        <b>${val}</b><span>${label}</span> · <span class="delta ${dir}">${delta}</span></div>`;
    }).join("");
  }
  function setRole(role) {
    const r = ROLES[role];
    $("#greeting").textContent = `Good morning, ${r.name} 👋`;
    $("#greetingSub").textContent = r.greet;
    $("#avatar").textContent = r.av;
    renderKpis(role);
    $$("#roleSwitch button").forEach(b => b.classList.toggle("is-active", b.dataset.role === role));
  }
  $$("#roleSwitch button").forEach(b => b.addEventListener("click", () => { setRole(b.dataset.role); show("dashboard"); history.replaceState(null,"","#dashboard"); }));
  const qRole = new URLSearchParams(location.search).get("role");
  setRole(["student", "parent", "staff", "admin"].includes(qRole) ? qRole : "student");

  /* Live countdown */
  let total = 42 * 60 + 30;
  const cd = $("#countdown");
  if (cd && !reduced) {
    setInterval(() => {
      if (total <= 0) return;
      total--;
      const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
      cd.querySelector('[data-cd="h"]').textContent = String(h).padStart(2, "0");
      cd.querySelector('[data-cd="m"]').textContent = String(m).padStart(2, "0");
      cd.querySelector('[data-cd="s"]').textContent = String(s).padStart(2, "0");
    }, 1000);
  }

  /* Ring animation */
  const ring = $("#ring");
  if (ring && !reduced) {
    let v = 0; const target = 72;
    const t = setInterval(() => { v += 2; if (v >= target) { v = target; clearInterval(t); } ring.style.setProperty("--v", v); ring.querySelector("b").textContent = v + "%"; }, 18);
  } else if (ring) { ring.style.setProperty("--v", 72); }

  /* ---------- Courses list ---------- */
  const courseData = [
    ["Mathematics", "MA", "#5f2ea8", 78], ["Physics", "PH", "#7a45c4", 84],
    ["Chemistry", "CH", "#1f9d55", 69], ["Biology", "BI", "#e0a500", 61],
    ["English", "EN", "#e02a44", 90], ["Social Science", "SS", "#1366d6", 74],
  ];
  const cl = $("#coursesList");
  if (cl) cl.innerHTML = courseData.map(([name, ab, col, pct]) => `
    <div class="pcourse">
      <div class="pcourse__top"><div class="pcourse__ic" style="background:${col}">${ab}</div><div><b>${name}</b><br><small>Class 10 · CBSE</small></div></div>
      <div class="pbar"><i style="width:${pct}%"></i></div>
      <small>${pct}% complete · ${Math.round(pct/100*40)} of 40 lessons</small>
    </div>`).join("");
  const rl = $("#resList");
  if (rl) rl.innerHTML = courseData.map(([name, ab, col]) => `
    <div class="pcourse"><div class="pcourse__top"><div class="pcourse__ic" style="background:${col}">${ab}</div><div><b>${name}</b><br><small>Notes · Worksheets · Recordings</small></div></div>
    <small>24 files · updated this week</small></div>`).join("");

  /* ---------- SVG charts ---------- */
  function css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }
  function lineChart(el, data, color, area) {
    if (!el) return;
    const w = el.clientWidth || 560, h = 220, pad = 30;
    const max = 100, min = 50;
    const stepX = (w - pad * 2) / (data.length - 1);
    const y = v => h - pad - ((v - min) / (max - min)) * (h - pad * 2);
    const pts = data.map((v, i) => [pad + i * stepX, y(v)]);
    const path = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
    const areaPath = path + ` L${pts[pts.length-1][0]} ${h-pad} L${pad} ${h-pad} Z`;
    const grid = [60, 70, 80, 90, 100].map(v => `<line x1="${pad}" y1="${y(v)}" x2="${w-pad}" y2="${y(v)}" stroke="${css('--color-border')}" stroke-width="1"/><text x="4" y="${y(v)+4}" font-size="10" fill="${css('--color-muted')}">${v}</text>`).join("");
    const dots = pts.map((p,i) => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${color}" stroke="${css('--color-surface')}" stroke-width="2"><title>${data[i]}%</title></circle>`).join("");
    el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}">
      <defs><linearGradient id="ag_${el.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity="0.25"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
      ${grid}
      ${area ? `<path d="${areaPath}" fill="url(#ag_${el.id})"/>` : ""}
      <path d="${path}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" ${reduced?"":`stroke-dasharray="1400" stroke-dashoffset="1400"`}>
        ${reduced?"":`<animate attributeName="stroke-dashoffset" from="1400" to="0" dur="1.2s" fill="freeze" calcMode="spline" keySplines="0.16 1 0.3 1" keyTimes="0;1"/>`}
      </path>
      ${dots}
    </svg>`;
  }
  function barChart(el, data) {
    if (!el) return;
    const w = el.clientWidth || 560, h = 220, pad = 30;
    const bw = (w - pad * 2) / data.length;
    const max = 100;
    const bars = data.map((d, i) => {
      const bh = (d.v / max) * (h - pad * 2);
      const x = pad + i * bw + bw * 0.18, bwi = bw * 0.64, yy = h - pad - bh;
      return `<rect x="${x}" y="${reduced?yy:h-pad}" width="${bwi}" height="${reduced?bh:0}" rx="6" fill="${d.c}">
        ${reduced?"":`<animate attributeName="y" to="${yy}" dur="0.8s" begin="${i*0.08}s" fill="freeze" calcMode="spline" keySplines="0.16 1 0.3 1" keyTimes="0;1"/><animate attributeName="height" to="${bh}" dur="0.8s" begin="${i*0.08}s" fill="freeze" calcMode="spline" keySplines="0.16 1 0.3 1" keyTimes="0;1"/>`}
        <title>${d.l}: ${d.v}%</title></rect>
        <text x="${x+bwi/2}" y="${h-10}" font-size="10" text-anchor="middle" fill="${css('--color-muted')}">${d.l}</text>
        <text x="${x+bwi/2}" y="${yy-6}" font-size="11" font-weight="600" text-anchor="middle" fill="${css('--color-fg')}">${d.v}</text>`;
    }).join("");
    el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}">${bars}</svg>`;
  }
  function drawCharts() {
    const brand = css("--color-brand"), accent = css("--color-accent");
    lineChart($("#miniLine"), [74, 68, 82, 79, 88, 85, 92, 87], brand, true);
    lineChart($("#bigLine"), [70, 65, 78, 74, 82, 80, 88, 85, 90, 87], brand, true);
    barChart($("#barChart"), [
      { l: "Math", v: 82, c: brand }, { l: "Phys", v: 94, c: accent }, { l: "Chem", v: 90, c: css("--color-success") },
      { l: "Bio", v: 76, c: css("--color-warning") }, { l: "Eng", v: 91, c: "#1366d6" },
    ]);
    barChart($("#attBar"), [
      { l: "Math", v: 98, c: brand }, { l: "Phys", v: 96, c: accent }, { l: "Chem", v: 94, c: css("--color-success") },
      { l: "Bio", v: 92, c: css("--color-warning") }, { l: "Eng", v: 99, c: "#1366d6" },
    ]);
  }
  drawCharts();
  let rt; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(drawCharts, 200); });
})();
