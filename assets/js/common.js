/* =====================================================================
   Smart Up — shared behaviour: loader, smooth scroll, cursor, magnetic
   buttons, reveals, header, mega menu, drawer, theme, toast.
   Requires: gsap, ScrollTrigger, Lenis (all vendored, optional at runtime).
   ===================================================================== */
(function () {
  "use strict";
  const doc = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const hasGSAP = typeof window.gsap !== "undefined";
  if (hasGSAP && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

  const SU = (window.SU = window.SU || {});
  SU.$ = $; SU.$$ = $$; SU.reduce = reduce; SU.hasGSAP = hasGSAP;

  /* ---------- theme (persisted, respects OS) ---------- */
  const THEME_KEY = "su-theme";
  function applyTheme(t) {
    if (t === "dark") doc.setAttribute("data-theme", "dark"); else doc.removeAttribute("data-theme");
    $$(".theme-btn").forEach(b => b.setAttribute("aria-pressed", t === "dark" ? "true" : "false"));
  }
  let stored = null;
  try { stored = localStorage.getItem(THEME_KEY); } catch (e) { /* storage blocked */ }
  applyTheme(stored || "light");
  document.addEventListener("click", e => {
    const b = e.target.closest(".theme-btn"); if (!b) return;
    const next = doc.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(next);
    try { localStorage.setItem(THEME_KEY, next); } catch (err) { /* ignore */ }
  });

  /* ---------- toast ---------- */
  SU.toast = function (msg, ms = 3800) {
    let t = $(".toast");
    if (!t) {
      t = document.createElement("div");
      t.className = "toast"; t.setAttribute("role", "status"); t.setAttribute("aria-live", "polite");
      document.body.appendChild(t);
    }
    t.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
    const span = document.createElement("span"); span.textContent = msg; t.appendChild(span);
    requestAnimationFrame(() => t.classList.add("is-on"));
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("is-on"), ms);
  };

  /* ---------- smooth scroll (Lenis) ---------- */
  let lenis = null;
  if (!reduce && typeof window.Lenis !== "undefined") {
    lenis = new Lenis({ duration: 1.15, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
    SU.lenis = lenis;
    if (hasGSAP && window.ScrollTrigger) {
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(time => lenis.raf(time * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = time => { lenis.raf(time); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }
  SU.scrollTo = function (target) {
    const el = typeof target === "string" ? $(target) : target;
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset: -90 });
    else el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };
  document.addEventListener("click", e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute("href");
    if (id.length < 2) return;
    const el = document.getElementById(id.slice(1));
    if (!el) return;
    e.preventDefault();
    closeDrawer();
    SU.scrollTo(el);
    history.replaceState(null, "", id);
  });

  /* ---------- header: hide on scroll down, solid after hero ---------- */
  const hdr = $(".hdr");
  const bar = $(".scroll-bar");
  let lastY = window.scrollY;
  function onScroll() {
    const y = window.scrollY;
    if (hdr) {
      hdr.classList.toggle("is-scrolled", y > (hdr.dataset.solidAt ? +hdr.dataset.solidAt : window.innerHeight * 0.7));
      const goingDown = y > lastY && y > 300;
      const anyOpen = $(".nav__drop.is-open");
      hdr.classList.toggle("is-hidden", goingDown && !anyOpen);
    }
    if (bar) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = "scaleX(" + (max > 0 ? Math.min(1, y / max) : 0) + ")";
    }
    const m = $(".mcta");
    if (m) m.classList.toggle("is-on", y > window.innerHeight * 0.9 && !m.dataset.hide);
    lastY = y;
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- mega menus ---------- */
  $$(".nav__drop").forEach(drop => {
    const btn = $("button", drop);
    let timer;
    const open = v => {
      $$(".nav__drop").forEach(d => { if (d !== drop) { d.classList.remove("is-open"); $("button", d).setAttribute("aria-expanded", "false"); } });
      drop.classList.toggle("is-open", v); btn.setAttribute("aria-expanded", v ? "true" : "false");
    };
    btn.addEventListener("click", () => open(!drop.classList.contains("is-open")));
    if (finePointer) {
      drop.addEventListener("mouseenter", () => { clearTimeout(timer); open(true); });
      drop.addEventListener("mouseleave", () => { timer = setTimeout(() => open(false), 180); });
    }
    drop.addEventListener("keydown", e => { if (e.key === "Escape") { open(false); btn.focus(); } });
  });
  document.addEventListener("click", e => { if (!e.target.closest(".nav__drop")) $$(".nav__drop.is-open").forEach(d => { d.classList.remove("is-open"); $("button", d).setAttribute("aria-expanded", "false"); }); });

  /* ---------- drawer (mobile) ---------- */
  const drawer = $(".drawer");
  let lastFocus = null;
  function openDrawer() {
    if (!drawer) return;
    lastFocus = document.activeElement;
    drawer.classList.add("is-open"); drawer.setAttribute("aria-hidden", "false");
    $$(".menu-btn").forEach(b => b.setAttribute("aria-expanded", "true"));
    if (lenis) lenis.stop();
    setTimeout(() => { const f = $("a, button", $(".drawer__panel")); f && f.focus(); }, 60);
  }
  function closeDrawer() {
    if (!drawer || !drawer.classList.contains("is-open")) return;
    drawer.classList.remove("is-open"); drawer.setAttribute("aria-hidden", "true");
    $$(".menu-btn").forEach(b => b.setAttribute("aria-expanded", "false"));
    if (lenis) lenis.start();
    lastFocus && lastFocus.focus && lastFocus.focus();
  }
  SU.closeDrawer = closeDrawer;
  $$(".menu-btn").forEach(b => b.addEventListener("click", openDrawer));
  $$("[data-close-drawer]").forEach(b => b.addEventListener("click", closeDrawer));
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeDrawer(); });
  if (drawer) $$("a", drawer).forEach(a => a.addEventListener("click", () => { if (!a.getAttribute("href").startsWith("#")) closeDrawer(); }));

  /* ---------- custom cursor ---------- */
  if (finePointer && !reduce) {
    const c = document.createElement("div"); c.className = "cursor"; c.setAttribute("aria-hidden", "true");
    const d = document.createElement("div"); d.className = "cursor-dot"; d.setAttribute("aria-hidden", "true");
    document.body.append(c, d); doc.classList.add("has-cursor");
    let x = innerWidth / 2, y = innerHeight / 2, cx = x, cy = y;
    window.addEventListener("pointermove", e => { x = e.clientX; y = e.clientY; d.style.transform = `translate(${x}px,${y}px)`; }, { passive: true });
    (function loop() { cx += (x - cx) * 0.18; cy += (y - cy) * 0.18; c.style.transform = `translate(${cx}px,${cy}px)`; requestAnimationFrame(loop); })();
    const hov = "a, button, select, summary, label, [data-cursor]";
    document.addEventListener("pointerover", e => { if (e.target.closest(hov)) c.classList.add("is-hover"); });
    document.addEventListener("pointerout", e => { if (e.target.closest(hov)) c.classList.remove("is-hover"); });
    document.addEventListener("mouseleave", () => { c.style.opacity = d.style.opacity = "0"; });
    document.addEventListener("mouseenter", () => { c.style.opacity = d.style.opacity = ""; });
  }

  /* ---------- magnetic buttons ---------- */
  SU.magnetic = function (root = document) {
    if (!finePointer || reduce) return;
    $$("[data-magnetic]", root).forEach(el => {
      if (el._mag) return; el._mag = true;
      const k = +el.dataset.magnetic || 0.35;
      el.addEventListener("pointermove", e => {
        const r = el.getBoundingClientRect();
        const mx = e.clientX - (r.left + r.width / 2), my = e.clientY - (r.top + r.height / 2);
        el.style.transform = `translate(${mx * k}px, ${my * k}px)`;
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    });
  };
  SU.magnetic();

  /* ---------- 3D tilt + spotlight ---------- */
  SU.tilt = function (sel, max = 8, root = document) {
    if (!finePointer || reduce) return;
    $$(sel, root).forEach(el => {
      if (el._tilt) return; el._tilt = true;
      el.addEventListener("pointermove", e => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        el.style.setProperty("--mx", px * 100 + "%"); el.style.setProperty("--my", py * 100 + "%");
        el.style.transform = `perspective(900px) rotateX(${(0.5 - py) * max}deg) rotateY(${(px - 0.5) * max}deg) translateY(-4px)`;
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    });
  };

  /* ---------- reveals ---------- */
  SU.reveal = function (root = document) {
    const els = $$("[data-r]", root).filter(el => !el._rev);
    if (!els.length) return;
    els.forEach(el => (el._rev = true));
    if (reduce || !hasGSAP || !window.ScrollTrigger) { els.forEach(el => { el.style.opacity = 1; el.style.transform = "none"; }); return; }
    ScrollTrigger.batch(els, {
      start: "top 88%",
      once: true,
      onEnter: batch => gsap.to(batch, { opacity: 1, x: 0, y: 0, scale: 1, duration: 1.1, ease: "expo.out", stagger: 0.08, overwrite: true, clearProps: "transform" })
    });
  };

  /* ---------- split headline words for reveal ---------- */
  SU.splitWords = function (el) {
    if (!el || el._split) return [];
    el._split = true;
    const out = [];
    const walk = node => {
      Array.from(node.childNodes).forEach(n => {
        if (n.nodeType === 3) {
          const parts = n.textContent.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          parts.forEach(p => {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
            const w = document.createElement("span"); w.className = "w";
            const i = document.createElement("span"); i.className = "wi"; i.textContent = p;
            w.appendChild(i); frag.appendChild(w); out.push(i);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && !n.classList.contains("w")) walk(n);
      });
    };
    walk(el);
    return out;
  };

  /* ---------- loader ---------- */
  SU.ready = new Promise(resolve => {
    const loader = $(".loader");
    const curtain = $(".loader__curtain");
    const finish = () => { if (loader) loader.remove(); if (curtain) curtain.remove(); doc.classList.add("is-loaded"); resolve(); };
    if (!loader) { doc.classList.add("is-loaded"); resolve(); return; }
    const seen = (() => { try { return sessionStorage.getItem("su-seen") === "1"; } catch (e) { return false; } })();
    try { sessionStorage.setItem("su-seen", "1"); } catch (e) { /* ignore */ }
    if (reduce || !hasGSAP) { finish(); return; }

    const pct = $(".loader__pct"), barI = $(".loader__bar i");
    const letters = $$(".loader__word span");
    const arc = $$(".loader__mark .arc");
    const counter = { v: 0 };
    const fast = seen ? 0.45 : 1;
    let loaded = document.readyState === "complete";
    window.addEventListener("load", () => { loaded = true; });

    const tl = gsap.timeline();
    tl.to(arc, { strokeDashoffset: 0, duration: 1.3 * fast, ease: "power3.inOut", stagger: 0.12 }, 0)
      .to(letters, { y: 0, duration: 0.8 * fast, ease: "expo.out", stagger: 0.04 }, 0.15)
      .to(counter, {
        v: 100, duration: 1.6 * fast, ease: "power2.inOut",
        onUpdate: () => { const v = Math.round(counter.v); if (pct) pct.textContent = String(v).padStart(3, "0") + "%"; if (barI) barI.style.transform = `scaleX(${v / 100})`; }
      }, 0.1);

    const exit = () => {
      const out = gsap.timeline({ onComplete: finish });
      out.to(".loader__inner", { y: -40, opacity: 0, duration: 0.5, ease: "power3.in" })
        .set(curtain, { transformOrigin: "bottom", scaleY: 0 })
        .to(curtain, { scaleY: 1, duration: 0.55, ease: "expo.inOut" }, "-=0.1")
        .set(loader, { autoAlpha: 0 })
        .add(() => resolve(), "+=0.05")
        .set(curtain, { transformOrigin: "top" })
        .to(curtain, { scaleY: 0, duration: 0.7, ease: "expo.inOut" });
    };
    // Exit once the animation has played and the page has loaded (max 4.5s).
    const start = performance.now();
    tl.eventCallback("onComplete", function wait() {
      if (loaded || performance.now() - start > 4500) exit();
      else setTimeout(wait, 120);
    });
  });

  /* ---------- year ---------- */
  $$("[data-year]").forEach(el => (el.textContent = new Date().getFullYear()));

  /* ---------- init reveals after load ---------- */
  SU.ready.then(() => { SU.reveal(); if (window.ScrollTrigger) ScrollTrigger.refresh(); });
})();
