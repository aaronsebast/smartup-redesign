/* Smart Up: runs first on every page, before anything is drawn.
   1. Refuses to be shown inside another site's frame (clickjacking). GitHub Pages can't send
      X-Frame-Options or frame-ancestors, and frame-ancestors is ignored in a <meta> CSP, so this is done here.
   2. Applies the saved light/dark theme so the page doesn't flash. */
(function () {
  "use strict";
  var d = document.documentElement;
  if (window.top !== window.self) {
    d.style.display = "none";
    try { window.top.location.replace(window.self.location.href); } catch (e) { /* the framing page blocked it: stay hidden */ }
    return;
  }
  d.classList.add("js");
  try { if (localStorage.getItem("su-theme") === "dark") d.setAttribute("data-theme", "dark"); } catch (e) { /* storage blocked */ }
})();
