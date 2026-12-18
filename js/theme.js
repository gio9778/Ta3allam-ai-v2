/* Ta3allam AI — light/dark theme (same storage key as the official site) */
(function (g) {
  "use strict";
  var AI = (g.TA3ALLAM_AI = g.TA3ALLAM_AI || {});
  var KEY = "ta3allam:theme:v1";

  function readSaved() {
    try {
      var v = g.localStorage.getItem(KEY);
      return v === "dark" || v === "light" ? v : null;
    } catch (e) {
      return null;
    }
  }

  function apply(theme) {
    var dark = theme === "dark";
    if (dark) document.documentElement.setAttribute("data-theme", "dark");
    else document.documentElement.removeAttribute("data-theme");
    var btn = document.getElementById("themeToggle");
    if (btn) {
      btn.textContent = dark ? "☀️" : "🌙";
      btn.setAttribute("aria-pressed", dark ? "true" : "false");
      btn.setAttribute("aria-label", dark ? "تفعيل الوضع النهاري" : "تفعيل الوضع الليلي");
      btn.setAttribute("title", dark ? "الوضع النهاري" : "الوضع الليلي");
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#0b1220" : "#2563eb");
  }

  function init() {
    var saved = readSaved();
    if (!saved) saved = g.matchMedia && g.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    apply(saved);
    var btn = document.getElementById("themeToggle");
    if (btn) {
      btn.addEventListener("click", function () {
        var dark = document.documentElement.getAttribute("data-theme") === "dark";
        var next = dark ? "light" : "dark";
        apply(next);
        try {
          g.localStorage.setItem(KEY, next);
        } catch (e) {}
      });
    }
  }

  // Apply before first paint when this file is loaded in <head>.
  var early = readSaved();
  if (!early) early = g.matchMedia && g.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  apply(early);

  AI.theme = { init: init, apply: apply };
})(window);
