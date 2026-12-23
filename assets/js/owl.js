/* Smart Up — living owl logo.
   Every <img src="…smartup-logo.png"> on the page becomes the same owl drawn in SVG,
   whose eyes follow the pointer, blink, glance around when idle, look at the field you
   type in, close shyly while you type a password, and go cross-eyed if you come too close.
   Works on the website, the syllabus page, the portal and the second site. No libraries.
   Respects "reduce motion" (the owl stays still). */
(function () {
  "use strict";
  if (window.__suOwl) return; window.__suOwl = true;

  var FACE = "M361 161C360 175.8 356.8 190.3 352 204C347.2 217.7 340.3 231.3 332 243C323.7 254.7 312.8 265.2 302 274C291.2 282.8 279.2 290.2 267 296C254.8 301.8 242 305.8 229 309C216 312.2 202.5 314.3 189 315C175.5 315.7 161.5 315.3 148 313C134.5 310.7 121 306.7 108 301C95 295.3 81.3 288.2 70 279C58.7 269.8 48.2 258.2 40 246C31.8 233.8 25.8 220.2 21 206C16.2 191.8 11.3 176.2 11 161C10.7 145.8 13.7 129 19 115C24.3 101 33.3 88.2 43 77C52.7 65.8 65.3 56 77 48C88.7 40 100.7 34 113 29C125.3 24 138.3 20.8 151 18C163.7 15.2 176 12.8 189 12C202 11.2 215.5 11.5 229 13C242.5 14.5 256.7 16.3 270 21C283.3 25.7 297.2 32.3 309 41C320.8 49.7 332.8 60.7 341 73C349.2 85.3 354.7 100.3 358 115C361.3 129.7 362 146.2 361 161Z";
  var EYE = { l: { cx: 136.8, cy: 174.8, r: 90, px: 125, py: 176.5 }, r: { cx: 240.1, cy: 156.1, r: 91, px: 253.1, py: 154.4 } };
  var PR = 26.5, MAX = 24;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var coarse = window.matchMedia && matchMedia("(pointer: coarse)").matches;
  var uid = 0, owls = [], pointer = null, lastMove = 0, raf = 0, focusEl = null, shy = false;

  /* ---------- styles (one small sheet; CSP-safe because it is a <style> element added by script) ---------- */
  var css = ".su-owl{display:inline-block;overflow:visible;flex:none;vertical-align:middle}" +
    ".su-owl .o-eye{transform-box:fill-box;transform-origin:center;transition:transform .09s ease-in}" +
    ".su-owl.is-blink .o-eye,.su-owl.is-shy .o-eye{transform:scaleY(.08)}" +
    ".su-owl.is-wink .o-eye--l{transform:scaleY(.08)}" +
    ".su-owl.is-shy .o-eye{transition-duration:.22s}" +
    ".su-owl .o-pup{transform-box:fill-box;transform-origin:center;transition:transform .25s cubic-bezier(.3,1.6,.5,1)}" +
    ".su-owl.is-happy .o-pup{transform:scale(1.16)}" +
    ".su-owl .o-shine{opacity:.9}" +
    ".su-owl .o-face{transition:transform .5s cubic-bezier(.3,1.6,.5,1);transform-box:fill-box;transform-origin:center}" +
    ".su-owl.is-happy .o-face{transform:rotate(-4deg) scale(1.03)}" +
    "@keyframes suOwlHop{0%,100%{transform:translateY(0)}40%{transform:translateY(-8%)}70%{transform:translateY(2%)}}" +
    ".su-owl.is-hop{animation:suOwlHop .55s cubic-bezier(.3,1.5,.5,1)}" +
    "@media (prefers-reduced-motion:reduce){.su-owl *{transition:none!important}.su-owl.is-hop{animation:none}}";
  var st = document.createElement("style"); st.textContent = css; (document.head || document.documentElement).appendChild(st);

  function svg(label) {
    var id = "suo" + (++uid);
    return '<svg class="su-owl" viewBox="0 0 374 328" role="img" aria-label="' + String(label || "Smart Up").replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }) + '" focusable="false">' +
      '<defs><clipPath id="' + id + 'l"><circle cx="' + EYE.l.cx + '" cy="' + EYE.l.cy + '" r="' + (EYE.l.r - 2) + '"/></clipPath>' +
      '<clipPath id="' + id + 'r"><circle cx="' + EYE.r.cx + '" cy="' + EYE.r.cy + '" r="' + (EYE.r.r - 2) + '"/></clipPath></defs>' +
      '<g class="o-face"><path d="' + FACE + '" fill="#5f2ea9" stroke="#fff" stroke-width="22" stroke-linejoin="round" paint-order="stroke"/>' +
      eye("l", id) + eye("r", id) +
      '<path d="M184.6 192A9 9 0 1 1 201.8 191L198 212Z" fill="#5f2ea9"/></g></svg>';
  }
  function eye(k, id) {
    var e = EYE[k];
    return '<g class="o-eye o-eye--' + k + '"><circle cx="' + e.cx + '" cy="' + e.cy + '" r="' + e.r + '" fill="#fff"/>' +
      '<g clip-path="url(#' + id + k + ')"><g class="o-move"><g class="o-pup"><circle cx="' + e.px + '" cy="' + e.py + '" r="' + PR + '" fill="#5f2ea9"/>' +
      '<circle class="o-shine" cx="' + (e.px - 9) + '" cy="' + (e.py - 10) + '" r="6.5" fill="#fff"/></g></g></g></g>';
  }

  /* ---------- turn logo images into owls ---------- */
  var SKIP = ".docv,.pdfsrc,[data-owl-skip],noscript";
  function upgrade(img) {
    if (img.__owl || (img.closest && img.closest(SKIP))) return;
    img.__owl = true;
    var w = img.getAttribute("width"), h = img.getAttribute("height");
    var wrap = document.createElement("span");
    wrap.innerHTML = svg(img.getAttribute("alt") || "");
    var s = wrap.firstChild;
    if (img.className && typeof img.className === "string") s.setAttribute("class", "su-owl " + img.className);
    if (img.id) s.id = img.id;
    var cs = img.getAttribute("style"); if (cs) s.setAttribute("style", cs);
    if (w) s.setAttribute("width", w); if (h) s.setAttribute("height", h || Math.round(w * 328 / 374));
    if (!img.getAttribute("alt")) s.setAttribute("aria-hidden", "true");
    img.replaceWith(s);
    add(s);
  }
  function add(s) {
    var o = { el: s, mv: [].slice.call(s.querySelectorAll(".o-move")), x: 0, y: 0, tx: 0, ty: 0, cross: 0, tc: 0, nextBlink: now() + 800 + Math.random() * 3000, glance: 0 };
    owls.push(o);
    if (!reduce) {
      s.addEventListener("pointerenter", function () { s.classList.add("is-happy"); });
      s.addEventListener("pointerleave", function () { s.classList.remove("is-happy"); });
      s.addEventListener("click", function () { s.classList.remove("is-hop"); void s.getBoundingClientRect(); s.classList.add("is-hop"); wink(s); });
      s.addEventListener("animationend", function () { s.classList.remove("is-hop"); });
    }
    kick();
  }
  function scan(root) {
    var list = (root || document).querySelectorAll ? (root || document).querySelectorAll('img[src*="smartup-logo"]') : [];
    for (var i = 0; i < list.length; i++) upgrade(list[i]);
  }
  function now() { return performance.now(); }

  /* ---------- eyes ---------- */
  function blink(s, dbl) {
    if (s.classList.contains("is-shy")) return;
    s.classList.add("is-blink");
    setTimeout(function () { s.classList.remove("is-blink"); if (dbl) setTimeout(function () { blink(s, false); }, 170); }, 120);
  }
  function wink(s) { s.classList.add("is-wink"); setTimeout(function () { s.classList.remove("is-wink"); }, 260); }

  function aimAt(o, x, y, r) {
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2, dx = x - cx, dy = y - cy;
    var d = Math.hypot(dx, dy) || 1, near = r.width * 0.6;
    if (d < near) { o.tx = dx / near * MAX * 0.5; o.ty = dy / near * MAX * 0.5; o.tc = 1 - d / near; return; }
    var k = Math.min(1, d / 260);
    o.tx = dx / d * MAX * k; o.ty = dy / d * MAX * k; o.tc = 0;
  }

  function tick() {
    raf = 0;
    var t = now(), busy = false, idle = !pointer || t - lastMove > 2600;
    for (var i = owls.length - 1; i >= 0; i--) {
      var o = owls[i];
      if (!o.el.isConnected) { owls.splice(i, 1); continue; }
      var r = o.el.getBoundingClientRect();
      if (r.bottom < -50 || r.top > innerHeight + 50 || !r.width) { continue; }
      o.el.classList.toggle("is-shy", shy || o.el.hasAttribute("data-sleep") || !!(o.el.parentNode && o.el.parentNode.closest && o.el.parentNode.closest("[data-owl-sleep]")));
      if (focusEl && !shy) {
        var fr = focusEl.getBoundingClientRect();
        var caret = Math.min(fr.width - 8, 12 + (focusEl.value ? focusEl.value.length : 0) * 7.5);
        aimAt(o, fr.left + caret, fr.top + fr.height / 2, r);
      } else if (!idle) {
        aimAt(o, pointer.x, pointer.y, r);
      } else if (t > o.glance) {
        var back = Math.random() < 0.35;
        var a = Math.random() * Math.PI * 2, k = 0.35 + Math.random() * 0.65;
        o.tx = back ? 0 : Math.cos(a) * MAX * k; o.ty = back ? 0 : Math.sin(a) * MAX * k * 0.8; o.tc = 0;
        o.glance = t + 1100 + Math.random() * 2400;
      }
      if (t > o.nextBlink) { blink(o.el, Math.random() < 0.18); o.nextBlink = t + 2600 + Math.random() * 4200; }
      var e = 0.16;
      o.x += (o.tx - o.x) * e; o.y += (o.ty - o.y) * e; o.cross += (o.tc - o.cross) * e;
      var c = o.cross * 14, key = (o.x + c).toFixed(1) + "," + o.y.toFixed(1) + "," + c.toFixed(1);
      busy = true;
      if (key === o.key) continue;
      o.key = key;
      o.mv[0].setAttribute("transform", "translate(" + (o.x + c).toFixed(2) + " " + o.y.toFixed(2) + ")");
      o.mv[1].setAttribute("transform", "translate(" + (o.x - c).toFixed(2) + " " + o.y.toFixed(2) + ")");
    }
    if (busy) raf = requestAnimationFrame(tick); else setTimeout(kick, 500);
  }
  function kick() { if (!reduce && !raf) raf = requestAnimationFrame(tick); }

  /* ---------- inputs ---------- */
  if (!reduce) {
    addEventListener("pointermove", function (e) { pointer = { x: e.clientX, y: e.clientY }; lastMove = now(); kick(); }, { passive: true });
    addEventListener("pointerdown", function (e) { pointer = { x: e.clientX, y: e.clientY }; lastMove = now(); kick(); }, { passive: true });
    if (coarse) addEventListener("scroll", function () { lastMove = 0; }, { passive: true });
    document.addEventListener("focusin", function (e) {
      var el = e.target;
      if (!el || !el.matches || !el.matches("input,textarea")) return;
      var type = (el.getAttribute("type") || "text").toLowerCase();
      if (["checkbox", "radio", "range", "button", "submit", "file", "color"].indexOf(type) > -1) return;
      shy = type === "password" && !el.dataset.shown;
      focusEl = el; kick();
    });
    document.addEventListener("focusout", function () { setTimeout(function () { var a = document.activeElement; if (!a || !a.matches || !a.matches("input,textarea")) { focusEl = null; shy = false; } }, 0); });
    document.addEventListener("input", function (e) { if (e.target === focusEl) kick(); });
    /* "show password" buttons usually switch the type to text: open the eyes again */
    new MutationObserver(function () { if (focusEl) shy = (focusEl.getAttribute("type") || "").toLowerCase() === "password"; })
      .observe(document.documentElement, { attributes: true, attributeFilter: ["type"], subtree: true });
  }

  /* ---------- start + watch for logos added later (the portal renders pages on the fly) ---------- */
  function start() {
    scan(document);
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) for (var j = 0; j < muts[i].addedNodes.length; j++) {
        var n = muts[i].addedNodes[j];
        if (n.nodeType !== 1) continue;
        if (n.tagName === "IMG" && /smartup-logo/.test(n.getAttribute("src") || "")) upgrade(n); else if (n.querySelector) scan(n);
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  }
  window.SmartUpOwl = { svg: svg, add: add, scan: scan };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
