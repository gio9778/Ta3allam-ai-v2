/* Ta3allam AI — shared browser helpers */
(function (g) {
  "use strict";
  var AI = (g.TA3ALLAM_AI = g.TA3ALLAM_AI || {});

  AI.esc = function (str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };

  AI.normalizeArabic = function (input) {
    var s = String(input == null ? "" : input);
    s = s.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "");
    s = s.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, function (d) {
      var c = d.charCodeAt(0);
      return String(c >= 0x0660 && c <= 0x0669 ? c - 0x0660 : c - 0x06f0);
    });
    s = s.replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/ء/g, "");
    s = s.toLowerCase();
    s = s.replace(/[\u200c-\u200f\u202a-\u202e\u2066-\u2069]/g, " ");
    s = s.replace(/[^\p{L}\p{N}\s]+/gu, " ");
    return s.replace(/\s+/g, " ").trim();
  };

  AI.byId = function (id) {
    return document.getElementById(id);
  };

  AI.storage = {
    get: function (key, fallback) {
      try {
        var raw = g.localStorage.getItem(key);
        return raw == null ? fallback : JSON.parse(raw);
      } catch (e) {
        return fallback;
      }
    },
    set: function (key, value) {
      try {
        g.localStorage.setItem(key, JSON.stringify(value));
        return true;
      } catch (e) {
        return false;
      }
    },
    remove: function (key) {
      try {
        g.localStorage.removeItem(key);
      } catch (e) {}
    },
  };

  AI.uid = function () {
    return "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  };

  AI.toast = function (message) {
    var el = AI.byId("toast");
    if (!el) return;
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(AI._toastTimer);
    AI._toastTimer = setTimeout(function () {
      el.classList.remove("show");
    }, 2600);
  };

  AI.copyText = function (text) {
    var value = String(text == null ? "" : text);
    if (navigator.clipboard && g.isSecureContext) {
      return navigator.clipboard.writeText(value).then(
        function () {
          return true;
        },
        function () {
          return fallbackCopy(value);
        },
      );
    }
    return Promise.resolve(fallbackCopy(value));
  };

  function fallbackCopy(value) {
    try {
      var ta = document.createElement("textarea");
      ta.value = value;
      ta.setAttribute("readonly", "");
      ta.className = "ai-sr-only";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) {
      return false;
    }
  }

  AI.speechSupported = function () {
    return typeof g.speechSynthesis !== "undefined" && typeof g.SpeechSynthesisUtterance !== "undefined";
  };

  AI.speakArabic = function (text) {
    if (!AI.speechSupported()) return false;
    try {
      g.speechSynthesis.cancel();
      var u = new g.SpeechSynthesisUtterance(String(text || ""));
      u.lang = "ar-SA";
      var voices = g.speechSynthesis.getVoices() || [];
      var ar = voices.filter(function (v) {
        return String(v.lang || "").toLowerCase().indexOf("ar") === 0;
      });
      if (ar.length) u.voice = ar[0];
      u.rate = 0.95;
      g.speechSynthesis.speak(u);
      return true;
    } catch (e) {
      return false;
    }
  };

  AI.subjectById = function (id) {
    var idx = g.TA3ALLAM_AI_INDEX || { subjects: [], lessons: [] };
    for (var i = 0; i < idx.subjects.length; i++) if (idx.subjects[i].id === id) return idx.subjects[i];
    return null;
  };

  AI.lessonById = function (id) {
    var idx = g.TA3ALLAM_AI_INDEX || { subjects: [], lessons: [] };
    for (var i = 0; i < idx.lessons.length; i++) if (idx.lessons[i].id === id) return idx.lessons[i];
    return null;
  };

  AI.pluralLessons = function (n) {
    return n + " درساً";
  };
})(window);
