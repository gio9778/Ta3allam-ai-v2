/* Ta3allam AI — app shell, router, theme, navigation */
(function (g) {
  "use strict";
  var AI = (g.TA3ALLAM_AI = g.TA3ALLAM_AI || {});
  var official = "https://gio9778.github.io/Ta3allam/";
  var app = null;

  function aboutHtml() {
    return (
      '<article class="about-card ai-about-card">' +
        '<div class="about-hero">' +
          '<img src="assets/logo-ai-192.png" alt="شعار تعلّم AI" width="84" height="84">' +
          '<div><h1>عن تعلّم AI</h1><p>مساعدك الذكي في المدرسة 🤖💙</p></div>' +
        "</div>" +
        "<p><strong>تعلّم AI</strong> هو مساعد مدرسي ذكي لتلاميذ المرحلة الابتدائية، وخاصة المستوى السادس. صُنع لموقع <strong>تعلّم</strong> حتى يساعد التلميذ على فهم الدروس: شرح، تلخيص، تمارين، وأسئلة قصيرة، بأسلوب بسيط ومشجع.</p>" +
        "<h2>كيف يعمل؟</h2>" +
        '<ul class="about-list">' +
          "<li>تختار درساً من دروس موقع تعلّم، أو تسأل سؤالاً عادياً.</li>" +
          "<li>يبحث المساعد في نصوص دروس الموقع، ثم يستعملها للإجابة أولاً.</li>" +
          "<li>يرسل السؤال إلى خدمة Gemini من Google لتكوين الإجابة، ثم تظهر لك الإجابة جزءاً بجزء.</li>" +
          "<li>يعرض الدروس التي استعملها على شكل روابط صغيرة، لتفتح الدرس الأصلي في موقع تعلّم.</li>" +
        "</ul>" +
        "<h2>للآباء والمعلمين</h2>" +
        '<div class="ai-parents-card">' +
          '<ul class="about-list">' +
            "<li>المحادثات محفوظة على هذا الجهاز فقط، في متصفحك. لا توجد حسابات ولا إعلانات.</li>" +
            "<li>تُرسل الرسائل إلى خدمة Gemini من Google لإنشاء الإجابة.</li>" +
            "<li>لا تكتب معلومات شخصية: الاسم الكامل، العنوان، الهاتف، المدرسة، أو الصور.</li>" +
            "<li>المساعد قد يخطئ. تأكد من الإجابة مع المعلم، واستعمل الموقع مع شخص بالغ قريب عند الحاجة.</li>" +
            "<li>يمكن للشخص البالغ إيقاف المساعد مؤقتاً من إعدادات الموقع.</li>" +
          "</ul>" +
        "</div>" +
        '<div class="credit-box">' +
          '<div class="label">من صنع هذا الموقع؟</div>' +
          '<p class="name">Rayane Belfatmi</p>' +
          '<p>صُنع بـ 💙 بواسطة <strong>Rayane Belfatmi</strong>، تلميذ في المستوى السادس ابتدائي بمدرسة جوهرة دروة.</p>' +
        "</div>" +
        '<div class="ai-thanks-card">' +
          '<div class="ai-thanks-icon" aria-hidden="true">🌟</div>' +
          "<div><strong>شكر خاص</strong><p>شكراً للأستاذ <strong>إسماعيل</strong> على الدروس. 💙</p></div>" +
        "</div>" +
        '<div class="ai-about-actions">' +
          '<a class="btn btn-primary" href="' + official + '" rel="noopener">🏠 زيارة موقع تعلّم الرئيسي</a>' +
          '<a class="btn btn-ghost" href="#/chat">💬 ابدأ الدردشة</a>' +
          '<a class="btn btn-outline" href="#/lessons">📚 تصفح الدروس</a>' +
        "</div>" +
      "</article>"
    );
  }

  function parseRoute() {
    var h = (location.hash || "#/chat").replace(/^#/, "");
    if (!h || h === "/") return "chat";
    if (h.indexOf("/lessons") === 0) return "lessons";
    if (h.indexOf("/about") === 0) return "about";
    return "chat";
  }

  function setActiveNav(route) {
    document.querySelectorAll(".main-nav a[data-nav]").forEach(function (a) {
      var on = a.getAttribute("data-nav") === route;
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    document.querySelectorAll(".ai-tabbar a[data-tab]").forEach(function (a) {
      var on = a.getAttribute("data-tab") === route;
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
  }

  function closeNav() {
    var nav = AI.byId("mainNav");
    var toggle = AI.byId("navToggle");
    if (nav) nav.classList.remove("open");
    if (toggle) toggle.setAttribute("aria-expanded", "false");
  }

  function render() {
    if (!app) return;
    var route = parseRoute();
    if (AI.chat && AI.chat.leave) AI.chat.leave();
    try {
      if (route === "lessons" && AI.lessonsView) {
        AI.lessonsView.mount(app);
      } else if (route === "about") {
        app.innerHTML = aboutHtml();
      } else {
        route = "chat";
        if (AI.chat) {
          AI.chat.mount(app);
        } else {
          app.innerHTML = '<div class="empty-state"><div class="big">🤖</div><h3>جاري التحميل...</h3></div>';
        }
      }
    } catch (e) {
      app.innerHTML = '<div class="empty-state"><div class="big">🤖</div><h3>حدث خطأ صغير</h3><p>أعد تحميل الصفحة من فضلك.</p></div>';
    }
    setActiveNav(route);
    var titles = { chat: "الدردشة", lessons: "دروس الموقع", about: "عن تعلّم AI" };
    document.title = (titles[route] || "الدردشة") + " | تعلّم AI";
    closeNav();
  }

  function readDeepLink() {
    try {
      var q = new URLSearchParams(location.search);
      var lessonId = q.get("lesson") || "";
      var subjectId = q.get("subject") || "";
      if (lessonId && AI.lessonById(lessonId)) AI.pendingContext = { lessonId: lessonId };
      else if (subjectId && AI.subjectById(subjectId)) AI.pendingContext = { subjectId: subjectId };
    } catch (e) {}
  }

  function boot() {
    app = AI.byId("app");
    AI.theme.init();
    readDeepLink();

    if (!location.hash || location.hash === "#/" || location.hash === "#") {
      try {
        history.replaceState(null, "", location.pathname + location.search + "#/chat");
      } catch (e) {
        location.hash = "#/chat";
      }
    }
    render();

    var navToggle = AI.byId("navToggle");
    var mainNav = AI.byId("mainNav");
    if (navToggle && mainNav) {
      navToggle.addEventListener("click", function () {
        var open = mainNav.classList.toggle("open");
        navToggle.setAttribute("aria-expanded", open ? "true" : "false");
      });
      mainNav.addEventListener("click", function (ev) {
        var a = ev.target.closest ? ev.target.closest("a") : null;
        if (a) closeNav();
      });
    }

    window.addEventListener("hashchange", function () {
      render();
      window.scrollTo(0, 0);
      if (app) app.focus({ preventScroll: true });
    });

    var toTop = AI.byId("toTop");
    if (toTop) {
      window.addEventListener(
        "scroll",
        function () {
          toTop.classList.toggle("show", (window.scrollY || 0) > 420);
        },
        { passive: true },
      );
      toTop.addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})(window);
