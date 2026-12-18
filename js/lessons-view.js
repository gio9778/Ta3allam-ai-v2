/* Ta3allam AI — lessons browser (#/lessons) */
(function (g) {
  "use strict";
  var AI = (g.TA3ALLAM_AI = g.TA3ALLAM_AI || {});
  var esc = AI.esc;
  var S = { root: null, subject: "", query: "", selected: "" };

  function index() {
    return g.TA3ALLAM_AI_INDEX || { subjects: [], lessons: [] };
  }

  function subjectOf(id) {
    return AI.subjectById(id) || { id: id, name: id, icon: "📘", color: "#2563eb" };
  }

  function filterLessons() {
    var data = index();
    var q = AI.normalizeArabic(S.query);
    var list = data.lessons || [];
    if (q) {
      return list.filter(function (l) {
        var s = subjectOf(l.subject);
        return AI.normalizeArabic(l.title).indexOf(q) !== -1 || AI.normalizeArabic(s.name).indexOf(q) !== -1;
      });
    }
    if (S.subject) return list.filter(function (l) { return l.subject === S.subject; });
    return list;
  }

  function shellHtml() {
    var data = index();
    var subjects = data.subjects || [];
    var total = (data.lessons || []).length;
    return (
      '<div class="page-head ai-lessons-head">' +
        '<div class="title-wrap"><div class="big-icon" aria-hidden="true">📚</div>' +
          '<div><h1>دروس موقع تعلّم</h1><p class="sub">' + esc(total + " درساً في " + subjects.length + " مواد. اختر مادة، ثم درساً، واسأل تعلّومة عنه.") + "</p></div>" +
        "</div>" +
      "</div>" +
      '<div class="section ai-lessons-section">' +
        '<div class="search-box ai-lesson-search"><span class="icon" aria-hidden="true">🔍</span>' +
          '<input type="search" id="aiLessonSearch" placeholder="ابحث عن درس... مثال: الكسور، الهواء، الفعل الصحيح" aria-label="البحث عن درس" autocomplete="off">' +
        "</div>" +
        '<div class="ai-filter-row" role="group" aria-label="اختيار المادة">' +
          '<button type="button" class="ai-chip' + (!S.subject ? " active" : "") + '" data-pick-subject="" aria-pressed="' + (!S.subject ? "true" : "false") + '">كل المواد</button>' +
          subjects.map(function (s) {
            return '<button type="button" class="ai-chip' + (S.subject === s.id ? " active" : "") + '" data-pick-subject="' + esc(s.id) + '" aria-pressed="' + (S.subject === s.id ? "true" : "false") + '">' + esc(s.icon + " " + s.name) + "</button>";
          }).join("") +
        "</div>" +
        '<div class="section-head ai-lesson-list-head"><div><h2 id="aiLessonListTitle">كل الدروس</h2><p id="aiLessonListSub">اختر درساً لتسأل عنه تعلّومة.</p></div></div>' +
        '<div class="lessons-list" id="aiLessonList"></div>' +
      "</div>" +
      '<div class="ai-lesson-cta" id="aiLessonCta" hidden></div>'
    );
  }

  function renderList() {
    var box = AI.byId("aiLessonList");
    var title = AI.byId("aiLessonListTitle");
    var sub = AI.byId("aiLessonListSub");
    if (!box) return;
    var list = filterLessons();
    var q = S.query.trim();
    if (title) {
      if (q) title.textContent = "نتائج البحث";
      else if (S.subject) title.textContent = subjectOf(S.subject).name;
      else title.textContent = "كل الدروس";
    }
    if (sub) {
      if (q) sub.textContent = list.length + " نتيجة عن «" + q + "».";
      else if (S.subject) sub.textContent = list.length + " درساً. اختر درساً لتسأل عنه تعلّومة.";
      else sub.textContent = list.length + " درساً. اختر مادة أو ابحث، ثم اختر درساً.";
    }
    if (!list.length) {
      box.innerHTML =
        '<div class="empty-state"><div class="big">🔍</div><h3>لا يوجد درس بهذا الاسم</h3><p>جرّب كلمة أخرى، أو اختر مادة مختلفة.</p></div>';
      return;
    }
    box.innerHTML = list
      .map(function (l) {
        var s = subjectOf(l.subject);
        var on = S.selected === l.id;
        return (
          '<button type="button" class="ai-lesson-btn' + (on ? " active" : "") + '" data-pick-lesson="' + esc(l.id) + '" aria-pressed="' + (on ? "true" : "false") + '">' +
            '<span class="ai-lesson-ico" aria-hidden="true">' + esc(s.icon) + "</span>" +
            '<span class="ai-lesson-info"><strong>' + esc(l.title) + "</strong><small>" + esc(s.name) + "</small></span>" +
            '<span class="ai-lesson-arrow" aria-hidden="true">←</span>' +
          "</button>"
        );
      })
      .join("");
  }

  function renderCta() {
    var cta = AI.byId("aiLessonCta");
    if (!cta) return;
    var lesson = S.selected ? AI.lessonById(S.selected) : null;
    if (!lesson) {
      cta.hidden = true;
      cta.innerHTML = "";
      return;
    }
    var s = subjectOf(lesson.subject);
    cta.hidden = false;
    cta.innerHTML =
      '<div class="ai-lesson-cta-info"><span class="ai-lesson-cta-ico" aria-hidden="true">' + esc(s.icon) + "</span>" +
        "<div><small>الدرس المختار</small><strong>" + esc(lesson.title) + "</strong></div></div>" +
      '<button type="button" class="btn btn-primary btn-lg" id="aiAskLesson">اسأل عن هذا الدرس 🤖</button>';
  }

  function mount(root) {
    S.root = root;
    S.selected = "";
    root.innerHTML = shellHtml();
    renderList();
    renderCta();
    var search = AI.byId("aiLessonSearch");
    if (search) {
      search.addEventListener("input", function () {
        S.query = search.value || "";
        S.selected = "";
        renderList();
        renderCta();
      });
    }
    root.addEventListener("click", function (ev) {
      var t = ev.target;
      var subj = t.closest ? t.closest("[data-pick-subject]") : null;
      if (subj) {
        S.subject = subj.getAttribute("data-pick-subject") || "";
        S.selected = "";
        if (search) search.value = "";
        S.query = "";
        root.querySelectorAll("[data-pick-subject]").forEach(function (b) {
          var on = b.getAttribute("data-pick-subject") === S.subject;
          b.classList.toggle("active", on);
          b.setAttribute("aria-pressed", on ? "true" : "false");
        });
        renderList();
        renderCta();
        return;
      }
      var lesson = t.closest ? t.closest("[data-pick-lesson]") : null;
      if (lesson) {
        var id = lesson.getAttribute("data-pick-lesson");
        S.selected = S.selected === id ? "" : id;
        root.querySelectorAll("[data-pick-lesson]").forEach(function (b) {
          var on = b.getAttribute("data-pick-lesson") === S.selected;
          b.classList.toggle("active", on);
          b.setAttribute("aria-pressed", on ? "true" : "false");
        });
        renderCta();
        var cta = AI.byId("aiLessonCta");
        if (S.selected && cta && cta.scrollIntoView) {
          try {
            cta.scrollIntoView({ behavior: "smooth", block: "nearest" });
          } catch (e) {}
        }
        return;
      }
      if (t.closest && t.closest("#aiAskLesson")) {
        if (S.selected) AI.chat.openLesson(S.selected);
      }
    });
  }

  AI.lessonsView = { mount: mount };
})(window);
