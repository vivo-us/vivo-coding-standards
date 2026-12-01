// Applies the stored (or the system's) theme before the first paint, so a
// dark theme doesn't flash light. A file rather than an inline script: the
// server's content security policy allows only its own scripts.
/* global window, document, localStorage */
(function () {
  var theme = "light";
  try {
    var stored = JSON.parse(localStorage.getItem("exampleo-theme") || "null");
    theme =
      stored === "light" || stored === "dark"
        ? stored
        : window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
  } catch (_err) {
    // Storage unavailable: light.
  }
  document.documentElement.setAttribute("data-theme", theme);
})();
