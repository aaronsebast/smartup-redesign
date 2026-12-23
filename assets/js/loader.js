/* =====================================================================
   Smart Up first-load splash: decides when the splash leaves.
   Loaded with a plain <script src> right after the splash markup, so it
   runs before the first paint of the page underneath.
   - First page of a visit: the full owl sequence (at least ~1.2 s).
   - Later pages in the same visit (sessionStorage): a short hello.
   - Leaves when the page has loaded, and never later than ~2.2 s
     (the portal: when it has finished starting, at most ~3.5 s).
   - If this script fails, loader.css hides the splash by itself.
   No libraries.
   ===================================================================== */
(function () {
  "use strict";
  var sp = document.getElementById("suSplash");
  if (!sp || sp.__su) return; sp.__su = true;
  var root = document.documentElement, t0 = Date.now();
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var KEY = "su-splash-seen", seen = false;
  try { seen = sessionStorage.getItem(KEY) === "1"; sessionStorage.setItem(KEY, "1"); } catch (e) { /* storage blocked: play the full one */ }
  var quick = seen && !reduce, portal = sp.hasAttribute("data-portal");
  if (quick) sp.classList.add("is-quick");
  root.classList.add("su-splashing");

  var MIN = reduce ? 350 : quick ? 160 : 1200, MAX = portal ? 3500 : 2200;
  var ready = false, left = false;

  function isReady() {
    if (!portal) return document.readyState === "complete";
    var b = document.body;
    if (b && !b.classList.contains("booting")) return true;
    var l = document.getElementById("login"), a = document.getElementById("app");
    return !!((l && !l.hidden) || (a && !a.hidden));
  }
  function check() {
    if (left) return;
    if (!ready && isReady()) ready = true;
    var age = Date.now() - t0;
    if ((ready && age >= MIN) || age >= MAX) leave();
    else setTimeout(check, ready ? Math.max(16, MIN - age) : 60);
  }

  function visible(el) {
    if (!el || !el.getBoundingClientRect) return null;
    var r = el.getBoundingClientRect();
    if (r.width < 8 || r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth) return null;
    var s = getComputedStyle(el);
    if (s.visibility === "hidden" || +s.opacity === 0) return null;
    var hdr = el.closest && el.closest(".hdr");
    if (hdr && hdr.classList.contains("is-hidden")) return null;
    return r;
  }

  function leave() {
    if (left) return; left = true;
    var owl = sp.querySelector(".su-splash__owl"), fill = sp.querySelector(".su-splash__bar i");
    // the progress line finishes from wherever it is
    if (fill) { var m = /matrix\(([^,]+)/.exec(getComputedStyle(fill).transform || ""); sp.style.setProperty("--su-p", m ? Math.min(1, Math.max(0, parseFloat(m[1]))) : .9); }
    var or = owl && owl.getBoundingClientRect();
    if (or) { sp.style.setProperty("--su-x", (or.left + or.width / 2) + "px"); sp.style.setProperty("--su-y", (or.top + or.height * .55) + "px"); }
    // the owl flies to the logo it belongs to (header, sign-in), or grows and fades if that is not in view
    var target = null, tr = null, list = (sp.getAttribute("data-land") || "").split(",");
    for (var i = 0; i < list.length && !tr; i++) {
      var els = list[i].trim() ? document.querySelectorAll(list[i].trim()) : [];
      for (var j = 0; j < els.length && !tr; j++) { tr = visible(els[j]); if (tr) target = els[j]; }
    }
    sp.classList.add("is-out");
    root.classList.remove("su-splashing"); root.classList.add("su-revealed");
    try { document.dispatchEvent(new CustomEvent("su:splash-out")); } catch (e) { /* very old browser */ }
    var dur = reduce ? 260 : quick ? 460 : 800;
    if (!reduce && owl && or) {
      if (tr && target) {
        target.setAttribute("data-su-landing", "");
        var s = tr.width / or.width, dx = (tr.left + tr.width / 2) - (or.left + or.width / 2), dy = (tr.top + tr.height / 2) - (or.top + or.height / 2);
        requestAnimationFrame(function () { owl.style.transform = "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px) scale(" + s.toFixed(3) + ")"; });
        setTimeout(function () { owl.classList.add("is-landed"); target.removeAttribute("data-su-landing"); }, quick ? 420 : 740);
      } else owl.classList.add("is-free");
    }
    requestAnimationFrame(function () { requestAnimationFrame(function () { sp.classList.add("is-gone"); }); });
    setTimeout(done, dur + 40);
  }
  function done() {
    var t = document.querySelector("[data-su-landing]"); if (t) t.removeAttribute("data-su-landing");
    if (sp.parentNode) sp.parentNode.removeChild(sp);
    root.classList.add("su-ready");
    try { document.dispatchEvent(new CustomEvent("su:ready")); } catch (e) { /* ignore */ }
  }

  if (portal && window.MutationObserver) {
    var mo = new MutationObserver(function () { if (isReady()) { mo.disconnect(); check(); } });
    var watch = function () { mo.observe(document.body, { attributes: true, subtree: true, attributeFilter: ["class", "hidden"] }); };
    if (document.body) watch(); else document.addEventListener("DOMContentLoaded", watch);
  }
  addEventListener("load", check);
  // a page restored from the back/forward cache never shows the splash again
  addEventListener("pageshow", function (e) { if (e.persisted && sp.parentNode) { left = true; done(); } });
  check();
})();
