/* Old login.html / portal.html links: send people to the portal, keeping only a known role. */
(function () {
  "use strict";
  if (window.top !== window.self) { document.documentElement.style.display = "none"; return; }
  var r = new URLSearchParams(location.search).get("role");
  var ok = ["parent", "student", "staff", "admin"].indexOf(r) > -1;
  location.replace("portal/" + (ok ? "?role=" + r : ""));
})();
