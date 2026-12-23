/* =====================================================================
   Smart Up website motion (with assets/css/motion.css).
   Scroll reveals, the hero headline, parallax, counters, button ripple
   and pull, card tilt, header and nav ink, reading progress, back to top,
   theme switch, window close, the enquiry cheer, syllabus chapters.
   One shared animation frame for everything driven from JavaScript.
   Nothing here hides content unless it can show it again; with "reduce
   motion" only the useful parts stay (counters land at once, no movement).
   No libraries.
   ===================================================================== */
(function () {
  "use strict";
  const doc = document.documentElement;
  if (doc.__suMotion) return; doc.__suMotion = true;
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ease = t => 1 - Math.pow(1 - t, 3);

  /* ---------- one shared frame loop ---------- */
  const jobs = new Set(); let raf = 0;
  function loop(t) { raf = 0; jobs.forEach(fn => { if (fn(t) === false) jobs.delete(fn); }); if (jobs.size && !document.hidden) raf = requestAnimationFrame(loop); }
  const run = fn => { jobs.add(fn); if (!raf && !document.hidden) raf = requestAnimationFrame(loop); };
  document.addEventListener("visibilitychange", () => { if (!document.hidden && jobs.size && !raf) raf = requestAnimationFrame(loop); });

  /* ---------- when the splash has gone (or there is none) ---------- */
  const afterSplash = fn => {
    if (!$("#suSplash") || doc.classList.contains("su-revealed")) return fn();
    let done = false; const go = () => { if (!done) { done = true; fn(); } };
    document.addEventListener("su:splash-out", go, { once: true });
    setTimeout(go, 3400); // the splash hides itself by then even without its script
  };

  /* ---------- counters ---------- */
  function countUp(el, from, ms = 1000, to) {
    const target = to || el.textContent, nums = target.match(/\d+/g); if (!nums) return;
    const start = (from || target.replace(/\d+/g, "0")).match(/\d+/g) || [];
    if (reduce) { el.textContent = target; return; }
    const t0 = performance.now();
    el.__mTarget = target;
    run(t => {
      if (el.__mTarget !== target) return false;
      const k = ease(clamp((t - t0) / ms, 0, 1)); let i = 0;
      const txt = target.replace(/\d+/g, n => { const a = +(start[i] || 0), v = Math.round(a + (+n - a) * k); i++; return String(v); });
      el.__mWrite = txt; if (el.textContent !== txt) el.textContent = txt;
      return k < 1;
    });
  }
  // numbers the page changes later count from the old value to the new one
  function liveCount(el) {
    let last = el.textContent;
    new MutationObserver(() => { const now = el.textContent; if (now === el.__mWrite) return; const from = last; last = now; if (from !== now && /\d/.test(now)) countUp(el, from, 700); }).observe(el, { childList: true, characterData: true, subtree: true });
  }

  /* ---------- scroll reveals ---------- */
  const narrow = innerWidth < 941; // stacked layout: sideways entrances become upward ones, so nothing pokes past the screen edge
  const tag = (els, kind, step = 0) => els.forEach((e, i) => { if (!e || e.hasAttribute("data-m")) return; e.setAttribute("data-m", narrow && (kind === "left" || kind === "right") ? "up" : kind); if (step) e.style.setProperty("--md", (i * step).toFixed(2) + "s"); });
  const lines = new Set();
  function show(e, delay) {
    if (e.classList.contains("m-in")) return;
    if (delay != null && !e.style.getPropertyValue("--md")) e.style.setProperty("--md", delay + "s");
    e.classList.add("m-in");
    const d = parseFloat(e.style.getPropertyValue("--md")) || 0;
    setTimeout(() => { e.removeAttribute("data-m"); e.classList.remove("m-in"); e.style.removeProperty("--md"); }, (d + 1.05) * 1000);
  }
  let rio = null;
  function reveal() {
    if (reduce || !("IntersectionObserver" in window)) return;
    const main = $("main"); if (!main) return;
    // what arrives, and how
    $$("main > section:not(.hero):not(.page-hero)").forEach(s => {
      tag($$(".lede > *", s), "up", .09);
      tag($$(":scope > .wrap > h2, .ask > div:first-child > h2, .ask > div:first-child > .btn", s), "up");
    });
    tag($$(".crs"), "flip");
    tag($$(".board thead"), "up");
    tag([$(".stage")], "left");
    tag($$(".step h3, .step p"), "up");
    tag($$("#roles .role"), "left", .08);
    tag([$(".peek > div:last-child")], "scale");
    tag($$(".qa"), "up");
    tag($$(".next li"), "up", .1);
    tag([$(".form")], "right");
    tag($$(".sx__side > div"), "left", .07);
    tag([$(".sx__top"), $(".sources")], "up");
    tag($$(".ftr__g > div"), "up", .08);
    $$(".qa, .ftr__b, .sources, .next li").forEach(e => lines.add(e));
    doc.classList.add("m-on");
    const pending = new Set($$("[data-m]").filter(e => !e.closest(".hero, .page-hero")));
    rio = new IntersectionObserver(es => {
      let n = 0;
      es.forEach(e => { if (!e.isIntersecting) return; rio.unobserve(e.target); pending.delete(e.target); show(e.target, e.target.style.getPropertyValue("--md") ? null : Math.min(n++, 6) * .07); });
    }, { rootMargin: "0px 0px -7%" });
    afterSplash(() => pending.forEach(e => rio.observe(e)));
    const lio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("m-line"); lio.unobserve(e.target); } }), { rootMargin: "0px 0px -10%" });
    afterSplash(() => lines.forEach(e => lio.observe(e)));
    // safety net: anything already above the bottom of the screen is shown, whatever happened to the observer
    const sweep = () => { pending.forEach(e => { const r = e.getBoundingClientRect(); if (r.top < innerHeight && (r.width || r.height)) { pending.delete(e); rio.unobserve(e); show(e, 0); } }); lines.forEach(e => { if (e.getBoundingClientRect().top < innerHeight) e.classList.add("m-line"); }); };
    let st; addEventListener("scroll", () => { clearTimeout(st); st = setTimeout(sweep, 400); }, { passive: true });
    afterSplash(() => setTimeout(sweep, 1600));
    addEventListener("beforeprint", () => { pending.forEach(e => show(e, 0)); lines.forEach(e => e.classList.add("m-line")); });
  }

  /* ---------- hero: words, then the rest ---------- */
  function split(h) {
    if (!h || reduce) return null;
    let wi = 0;
    const walk = node => {
      Array.from(node.childNodes).forEach(c => {
        if (c.nodeType === 3) {
          const frag = document.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(document.createTextNode(" ")); return; }
            const w = document.createElement("span"), i = document.createElement("span");
            w.className = "w"; i.textContent = part; i.style.setProperty("--wi", wi++); w.append(i); frag.append(w);
          });
          c.replaceWith(frag);
        } else if (c.nodeType === 1) walk(c);
      });
    };
    walk(h); h.classList.add("m-split");
    return h;
  }
  function hero() {
    const h1 = $(".hero h1, .page-hero h1"); if (!h1) return;
    const s = split(h1);
    const rest = $$(".hero__p, .hero__cta, .hero__note, .page-hero p, .page-hero .btn");
    const shelf = $("#shelf");
    if (!reduce) { tag(rest, "up"); if (shelf) tag([shelf], "scale"); }
    afterSplash(() => {
      if (s) requestAnimationFrame(() => s.classList.add("is-go"));
      const words = s ? $$(".w", s).length : 0;
      rest.forEach((e, i) => show(e, .25 + words * .045 + i * .1));
      if (shelf && !reduce) { show(shelf, .1); replayShelf(shelf); }
      countHero();
      const now = $(".shelf__now span"); if (now && !reduce) countUp(now, null, 1100);
    });
  }
  function replayShelf(shelf) {
    const books = $$(".spine", shelf); if (!books.length) return;
    shelf.classList.add("m-replay");
    const owl = $(".shelf__owl .su-owl", shelf);
    setTimeout(() => { shelf.classList.remove("m-replay"); if (owl) { owl.classList.remove("is-hop"); void owl.getBoundingClientRect(); owl.classList.add("is-hop"); } }, 900 + books.length * 70);
  }
  function countHero() { ["#kBooks", "#kChapters"].forEach(id => { const e = $(id); if (e) countUp(e, null, 1300); }); }

  /* ---------- scroll: progress line, header, parallax, back to top ---------- */
  function scrolling() {
    const hdr = $(".hdr"), heroEl = $(".hero"), shelf = $("#shelf");
    const bar = document.createElement("div"); bar.className = "m-prog"; bar.setAttribute("aria-hidden", "true"); document.body.append(bar);
    const top = document.createElement("button");
    top.type = "button"; top.className = "m-top"; top.setAttribute("aria-label", "Back to the top"); top.tabIndex = -1;
    top.innerHTML = '<svg class="m-ring" viewBox="0 0 50 50" aria-hidden="true"><circle class="t" cx="25" cy="25" r="23.5"/><circle class="p" cx="25" cy="25" r="23.5" pathLength="1"/></svg><svg class="m-up" width="20" height="20" aria-hidden="true"><use href="#i-arrow"/></svg>';
    document.body.append(top);
    top.addEventListener("click", () => {
      scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      const b = $(".hdr .brand"); if (b) setTimeout(() => b.focus({ preventScroll: true }), reduce ? 0 : 500);
    });
    let lastP = -1, small = null, on = null, py = -1;
    const frame = () => {
      const y = scrollY, max = Math.max(1, document.documentElement.scrollHeight - innerHeight), p = clamp(y / max, 0, 1);
      if (Math.abs(p - lastP) > .0005) { lastP = p; bar.style.transform = `scaleX(${p.toFixed(4)})`; top.style.setProperty("--p", (1 - p).toFixed(4)); }
      const sm = y > 24; if (hdr && sm !== small) { small = sm; hdr.classList.toggle("m-small", sm); }
      const o = y > innerHeight * 1.4; if (o !== on) { on = o; top.classList.toggle("is-on", o); top.tabIndex = o ? 0 : -1; }
      if (!reduce && heroEl && shelf) {
        const h = heroEl.offsetHeight;
        if (y < h + 50) { const v = Math.round(y * .1 * 10) / 10; if (v !== py) { py = v; shelf.style.translate = `0 ${v}px`; } }
      }
      return false;
    };
    addEventListener("scroll", () => run(frame), { passive: true });
    addEventListener("resize", () => run(frame), { passive: true });
    run(frame);
  }

  /* ---------- nav ink: one line that slides to the section you are reading ---------- */
  function navInk() {
    const nav = $(".nav"); if (!nav) return;
    const links = $$(":scope > a", nav); if (!links.length) return;
    const ink = document.createElement("span"); ink.className = "m-ink"; ink.setAttribute("aria-hidden", "true"); nav.append(ink); nav.classList.add("m-has-ink");
    let hover = null;
    const place = () => {
      const a = hover || links.find(l => l.classList.contains("is-here"));
      const on = !!(a && a.offsetWidth);
      if (on) { ink.style.setProperty("--x", (a.offsetLeft + 14) + "px"); ink.style.setProperty("--s", ((a.offsetWidth - 28) / 100).toFixed(3)); }
      if (ink.classList.contains("is-on") !== on) ink.classList.toggle("is-on", on); // only write when it changes
    };
    links.forEach(a => { a.addEventListener("pointerenter", () => { hover = a; place(); }); a.addEventListener("focus", () => { hover = a; place(); }); a.addEventListener("blur", () => { hover = null; place(); }); });
    nav.addEventListener("pointerleave", () => { hover = null; place(); });
    const mo = new MutationObserver(place); links.forEach(l => mo.observe(l, { attributes: true, attributeFilter: ["class"] }));
    addEventListener("resize", place); document.fonts && document.fonts.ready.then(place);
    place();
  }

  /* ---------- buttons: ripple and a gentle pull ---------- */
  function buttons() {
    document.addEventListener("pointerdown", e => {
      const b = e.target.closest && e.target.closest(".btn"); if (!b || reduce) return;
      const r = b.getBoundingClientRect(), d = Math.hypot(Math.max(e.clientX - r.left, r.right - e.clientX), Math.max(e.clientY - r.top, r.bottom - e.clientY)) * 2;
      const s = document.createElement("span"); s.className = "m-rip"; s.setAttribute("aria-hidden", "true");
      s.style.setProperty("--x", (e.clientX - r.left) + "px"); s.style.setProperty("--y", (e.clientY - r.top) + "px"); s.style.setProperty("--d", d + "px");
      b.append(s); setTimeout(() => s.remove(), 700);
    }, { passive: true });
    if (reduce || !fine) return;
    $$(".btn:not(.btn--line)").forEach(b => {
      b.classList.add("m-mag");
      b.addEventListener("pointermove", e => { const r = b.getBoundingClientRect(); const x = (e.clientX - r.left - r.width / 2) / r.width, y = (e.clientY - r.top - r.height / 2) / r.height; b.classList.add("is-near"); b.style.translate = `${(x * 8).toFixed(1)}px ${(y * 6).toFixed(1)}px`; });
      b.addEventListener("pointerleave", () => { b.classList.remove("is-near"); b.style.translate = ""; });
    });
  }

  /* ---------- cards: tilt and sheen ---------- */
  function tilt() {
    if (reduce || !fine) return;
    const max = { crs: 7, shot: 3.5 };
    let cur = null, tx = 0, ty = 0, x = 0, y = 0, mx = 50, my = 50;
    const frame = () => {
      if (!cur) return false;
      x += (tx - x) * .18; y += (ty - y) * .18;
      const settled = Math.abs(tx - x) < .02 && Math.abs(ty - y) < .02;
      if (cur.__leaving && settled && !tx && !ty) { cur.style.transform = ""; cur.classList.remove("is-tilt"); cur.__leaving = false; cur = null; return false; }
      cur.style.transform = `perspective(900px) rotateX(${y.toFixed(2)}deg) rotateY(${x.toFixed(2)}deg)`;
      cur.style.setProperty("--mx", mx + "%"); cur.style.setProperty("--my", my + "%");
      return !settled || !!cur.__leaving;
    };
    document.addEventListener("pointermove", e => {
      const el = e.target.closest && e.target.closest(".crs, .shot");
      if (el && el.hasAttribute("data-m")) return; // still arriving
      if (cur && cur !== el) { const old = cur; old.style.transform = ""; old.classList.remove("is-tilt"); old.__leaving = false; cur = null; x = y = 0; }
      if (!el) return;
      const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, pyv = (e.clientY - r.top) / r.height, k = max[el.classList.contains("shot") ? "shot" : "crs"];
      el.classList.add("m-tilt", "is-tilt"); el.__leaving = false; cur = el;
      tx = (px - .5) * 2 * k; ty = -(pyv - .5) * 2 * k * .8; mx = Math.round(px * 100); my = Math.round(pyv * 100);
      run(frame);
    }, { passive: true });
    document.addEventListener("pointerout", e => {
      if (!cur || (e.relatedTarget && cur.contains(e.relatedTarget))) return;
      if (e.target === cur || cur.contains(e.target)) { cur.__leaving = true; tx = ty = 0; run(frame); }
    }, { passive: true });
  }

  /* ---------- theme: a circle of the new colours grows from the switch ---------- */
  function themeSwitch() {
    let passing = false;
    document.addEventListener("click", e => {
      const b = e.target.closest && e.target.closest(".theme"); if (!b || passing || reduce) return;
      e.stopPropagation(); e.preventDefault();
      const flip = () => { passing = true; try { b.click(); } finally { passing = false; } };
      const r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      if (document.startViewTransition) {
        doc.classList.add("m-vt");
        const vt = document.startViewTransition(flip);
        vt.ready.then(() => {
          const R = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy));
          doc.animate({ clipPath: [`circle(0px at ${cx}px ${cy}px)`, `circle(${R}px at ${cx}px ${cy}px)`] }, { duration: 620, easing: "cubic-bezier(.4,0,.2,1)", pseudoElement: "::view-transition-new(root)" });
        }).catch(() => {});
        vt.finished.finally(() => doc.classList.remove("m-vt"));
      } else { doc.classList.add("m-theming"); flip(); setTimeout(() => doc.classList.remove("m-theming"), 500); }
    }, true);
  }

  /* ---------- windows close with a short fall instead of vanishing ---------- */
  function dialogs() {
    const wire = d => {
      if (d.__m) return; d.__m = true;
      const close = d.close.bind(d);
      d.close = v => {
        if (reduce || !d.open || d.classList.contains("m-closing")) return close(v);
        d.classList.add("m-closing");
        setTimeout(() => { d.classList.remove("m-closing"); close(v); }, 190);
      };
      d.addEventListener("cancel", e => { if (!reduce) { e.preventDefault(); d.close(); } });
    };
    $$("dialog").forEach(wire);
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeName === "DIALOG") wire(n); }))).observe(document.body, { childList: true });
    // search results arrive in a quick cascade
    const list = () => { const l = $(".srch__l"); if (!l) return; new MutationObserver(() => $$(":scope > a", l).forEach((a, i) => a.style.setProperty("--ri", Math.min(i, 14)))).observe(l, { childList: true }); };
    list();
  }

  /* ---------- the enquiry: owl cheer and a burst of paper ---------- */
  function cheer() {
    const form = $("#enquiry"); if (!form) return;
    form.addEventListener("submit", () => setTimeout(() => {
      const done = $("#formDone"); if (!done || done.hidden) return;
      const owl = $(".form__owl .su-owl"), host = $(".form__owl");
      if (owl) { owl.classList.remove("is-hop", "is-cheer"); void owl.getBoundingClientRect(); owl.classList.add("is-cheer", "is-happy"); setTimeout(() => owl.classList.remove("is-cheer", "is-happy"), 1600); }
      if (reduce || !host) return;
      const box = document.createElement("div"); box.className = "m-confetti"; box.setAttribute("aria-hidden", "true");
      box.style.left = (host.offsetLeft + host.offsetWidth / 2) + "px"; box.style.top = (host.offsetTop + host.offsetHeight / 2) + "px";
      const colours = ["#ede60f", "#5f2ea9", "#b190f3", "#2577a8", "#1a7446", "#d8901c", "#e85d75"];
      for (let i = 0; i < 26; i++) {
        const c = document.createElement("i"), a = -Math.PI / 2 + (Math.random() - .5) * Math.PI * 1.35, v = 70 + Math.random() * 110;
        c.style.setProperty("--c", colours[i % colours.length]);
        c.style.setProperty("--x", (Math.cos(a) * v).toFixed(0) + "px"); c.style.setProperty("--y", (Math.sin(a) * v * .9).toFixed(0) + "px");
        c.style.setProperty("--r", ((Math.random() - .5) * 720).toFixed(0) + "deg"); c.style.setProperty("--dl", (Math.random() * .12).toFixed(2) + "s");
        if (i % 3 === 0) { c.style.setProperty("--w", "7px"); c.style.setProperty("--h", "7px"); c.style.borderRadius = "50%"; }
        box.append(c);
      }
      form.append(box); setTimeout(() => box.remove(), 1600);
    }, 0));
  }

  /* ---------- the chapter story: percentages count with their bars ---------- */
  function story() {
    $$(".meters span").forEach(s => { s.__final = s.textContent; });
    $$(".sc").forEach(sc => {
      let was = sc.classList.contains("is-on");
      new MutationObserver(() => { const on = sc.classList.contains("is-on"); if (on && !was) $$(".meters span", sc).forEach((s, i) => { if (!reduce) s.textContent = "0%"; setTimeout(() => countUp(s, "0%", 1000, s.__final), 250 + i * 140); }); was = on; }).observe(sc, { attributes: true, attributeFilter: ["class"] });
    });
    const now = $(".shelf__now span"); if (now) liveCount(now);
  }

  /* ---------- syllabus: chapters slide in one after another ---------- */
  function syllabus() {
    const grid = $("#sxGrid"); if (!grid) return;
    const number = () => $$(".book ol", grid).forEach(ol => $$(":scope > li", ol).forEach((li, i) => li.style.setProperty("--li", Math.min(i, 24))));
    new MutationObserver(number).observe(grid, { childList: true }); number();
  }

  /* ---------- start ---------- */
  function start() {
    try {
      hero(); reveal(); scrolling(); navInk(); buttons(); tilt(); themeSwitch(); dialogs(); cheer(); story(); syllabus();
    } catch (err) {
      // never leave anything hidden because of a motion problem
      doc.classList.remove("m-on"); $$(".m-split").forEach(h => h.classList.add("is-go"));
      if (window.console) console.warn("Smart Up motion stopped:", err);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
