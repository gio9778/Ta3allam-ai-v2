/* Ta3allam AI — chat view and controller */
(function (g) {
  "use strict";
  var AI = (g.TA3ALLAM_AI = g.TA3ALLAM_AI || {});
  var esc = AI.esc;

  var S = {
    root: null,
    lessonId: "",
    subjectId: "",
    mode: "chat",
    streaming: false,
    abort: null,
    chat: null,
    live: null,
    els: {},
  };

  var QUICK = [
    { key: "explain", label: "اشرح الدرس", prompt: "اشرح لي هذا الدرس خطوة بخطوة.", mode: "explain" },
    { key: "summarize", label: "لخّص", prompt: "لخّص لي هذا الدرس في نقاط قصيرة.", mode: "summarize" },
    { key: "quiz", label: "اختبرني", prompt: "اختبرني في هذا الدرس. ابدأ بسؤال واحد فقط.", mode: "quiz" },
    { key: "exercise", label: "أعطني تمريناً", prompt: "أعطني تمريناً قصيراً من هذا الدرس.", mode: "exercise" },
    { key: "word", label: "اشرح كلمة صعبة", prompt: "اشرح لي كلمة صعبة من هذا الدرس، واسألني أولاً عن الكلمة التي أريدها.", mode: "explain" },
  ];

  var SUGGESTIONS = [
    { icon: "📖", text: "اشرح لي درساً" },
    { icon: "🎯", text: "اختبرني" },
    { icon: "✏️", text: "ساعدني في واجب" },
    { icon: "📝", text: "لخّص لي درساً" },
  ];

  function idx() {
    return g.TA3ALLAM_AI_INDEX || { subjects: [], lessons: [] };
  }

  function isMobile() {
    return g.matchMedia && (g.matchMedia("(max-width: 860px)").matches || g.matchMedia("(pointer: coarse)").matches);
  }

  function chatShellHtml() {
    return (
      '<div class="ai-chat-layout">' +
        '<aside class="ai-history-card" id="aiHistoryCard" aria-label="المحادثات السابقة">' +
          '<div class="ai-history-head">' +
            '<strong>💬 محادثاتي</strong>' +
            '<button type="button" class="ai-icon-btn ai-history-toggle" id="aiHistoryToggle" aria-expanded="true" aria-controls="aiHistoryBody" aria-label="إظهار أو إخفاء المحادثات">▾</button>' +
          "</div>" +
          '<div class="ai-history-body" id="aiHistoryBody">' +
            '<div class="ai-history-actions">' +
              '<button type="button" class="btn btn-primary btn-sm" id="aiNewChat">＋ محادثة جديدة</button>' +
              '<button type="button" class="btn btn-danger btn-sm" id="aiClearChats">مسح الكل</button>' +
            "</div>" +
            '<div class="ai-history-list" id="aiHistoryList"></div>' +
            '<p class="ai-history-note">محفوظة على جهازك فقط 🔒</p>' +
          "</div>" +
        "</aside>" +
        '<section class="ai-chat-card" aria-label="الدردشة مع تعلّومة">' +
          '<div class="ai-chat-head">' +
            '<img src="assets/logo-ai-64.png" alt="" class="ai-avatar" width="46" height="46">' +
            '<div class="ai-chat-title"><strong>تعلّومة</strong><small>مساعدتك الذكية في المدرسة 🤖💙</small></div>' +
            '<span class="ai-status-dot" id="aiStatusDot" title="جاهزة للمساعدة">●</span>' +
          "</div>" +
          '<div class="ai-offline" id="aiOffline" hidden>📴 لا يوجد اتصال بالإنترنت. ستشتغل الدردشة عندما يعود الاتصال.</div>' +
          '<div class="ai-context-bar" id="aiContextBar" hidden></div>' +
          '<div class="ai-messages" id="aiMessages" role="log" aria-live="polite" aria-label="رسائل المحادثة"></div>' +
          '<div class="ai-composer">' +
            '<div class="ai-input-row">' +
              '<textarea id="aiInput" class="ai-input" rows="1" maxlength="800" placeholder="اكتب سؤالك هنا..." aria-label="اكتب سؤالك لتعلّومة"></textarea>' +
              '<button type="button" class="btn btn-primary ai-send" id="aiSend" aria-label="إرسال الرسالة">إرسال ➤</button>' +
            "</div>" +
            '<p class="ai-safety-note">تعلّم AI قد يخطئ أحياناً، تأكد من معلمك. لا تكتب معلوماتك الشخصية 🔒</p>' +
          "</div>" +
        "</section>" +
      "</div>"
    );
  }

  function welcomeHtml() {
    var subjects = idx().subjects || [];
    var chips = subjects
      .map(function (s) {
        return '<button type="button" class="ai-chip' + (S.subjectId === s.id ? " active" : "") + '" data-subject="' + esc(s.id) + '" aria-pressed="' + (S.subjectId === s.id ? "true" : "false") + '">' + esc(s.icon + " " + s.name) + "</button>";
      })
      .join("");
    var sugg = SUGGESTIONS.map(function (x) {
      return '<button type="button" class="ai-suggest" data-suggest="' + esc(x.text) + '"><span aria-hidden="true">' + x.icon + "</span> " + esc(x.text) + "</button>";
    }).join("");
    return (
      '<div class="ai-welcome">' +
        '<img src="assets/logo-ai-192.png" alt="تعلّومة، مساعدة تعلّم AI" class="ai-welcome-logo" width="132" height="132">' +
        "<h1>أهلاً! أنا تعلّومة 🤖</h1>" +
        "<p>مساعدتك الذكية في المدرسة. اسألني عن درس، أو اطلب شرحاً، أو لخّصاً، أو تمريناً، أو اختباراً قصيراً.</p>" +
        '<div class="ai-suggestions" role="group" aria-label="أفكار للبدء">' + sugg + "</div>" +
        '<div class="ai-subject-pick"><span class="ai-mini-label">اختر مادة (اختياري):</span>' +
          '<div class="ai-chips" role="group" aria-label="اختيار المادة">' +
            '<button type="button" class="ai-chip' + (!S.subjectId ? " active" : "") + '" data-subject="" aria-pressed="' + (!S.subjectId ? "true" : "false") + '">الكل</button>' +
            chips +
          "</div>" +
        "</div>" +
      "</div>"
    );
  }

  function renderContext() {
    var bar = S.els.context;
    if (!bar) return;
    var lesson = S.lessonId ? AI.lessonById(S.lessonId) : null;
    var subject = S.subjectId ? AI.subjectById(S.subjectId) : null;
    if (!lesson && !subject) {
      bar.hidden = true;
      bar.innerHTML = "";
      return;
    }
    bar.hidden = false;
    var html = "";
    if (lesson) {
      html +=
        '<div class="ai-context-line">' +
          '<span class="ai-context-label">📘 درس: <strong>' + esc(lesson.title) + "</strong></span>" +
          '<button type="button" class="ai-icon-btn" data-context-close="lesson" aria-label="إلغاء اختيار الدرس" title="إلغاء الدرس">✕</button>' +
        "</div>";
    } else if (subject) {
      html +=
        '<div class="ai-context-line">' +
          '<span class="ai-context-label">📚 المادة: <strong>' + esc(subject.icon + " " + subject.name) + "</strong></span>" +
          '<button type="button" class="ai-icon-btn" data-context-close="subject" aria-label="إلغاء اختيار المادة" title="إلغاء المادة">✕</button>' +
        "</div>";
    }
    if (lesson || subject) {
      html +=
        '<div class="ai-context-actions" role="group" aria-label="إجراءات سريعة على الدرس">' +
          QUICK.map(function (q) {
            return '<button type="button" class="ai-tool-btn" data-quick="' + q.key + '">' + esc(q.label) + "</button>";
          }).join("") +
        "</div>";
    }
    bar.innerHTML = html;
  }

  function renderHistory() {
    var box = S.els.history;
    if (!box) return;
    var chats = AI.history.list();
    if (!chats.length) {
      box.innerHTML = '<p class="ai-history-empty">لا توجد محادثات بعد. ابدأ بسؤال تعلّومة 💙</p>';
    } else {
      box.innerHTML = chats
        .map(function (c) {
          var active = S.chat && c.id === S.chat.id;
          return (
            '<div class="ai-history-row' + (active ? " active" : "") + '">' +
              '<button type="button" class="ai-history-open" data-open-chat="' + esc(c.id) + '"' + (active ? ' aria-current="true"' : "") + ">" +
                "<span>" + esc(c.title || "محادثة") + "</span>" +
                "<small>" + c.messages.length + " رسالة</small>" +
              "</button>" +
              '<button type="button" class="ai-icon-btn ai-history-del" data-del-chat="' + esc(c.id) + '" aria-label="حذف المحادثة" title="حذف المحادثة">🗑</button>' +
            "</div>"
          );
        })
        .join("");
    }
    var clearBtn = S.els.clearChats;
    if (clearBtn) clearBtn.disabled = !chats.length;
  }

  function sourceChips(sources) {
    if (!Array.isArray(sources) || !sources.length) return "";
    return (
      '<div class="ai-sources" aria-label="الدروس المستعملة">' +
      sources
        .map(function (s) {
          var href = /^https?:\/\//.test(String(s.url || "")) ? s.url : "#/lessons";
          return '<a class="ai-source-chip" href="' + esc(href) + '" target="_blank" rel="noopener" title="افتح الدرس في موقع تعلّم">📘 ' + esc(s.title || s.id) + "</a>";
        })
        .join("") +
      "</div>"
    );
  }

  function actionButtons(msg, index, isLastModel) {
    var html =
      '<button type="button" class="ai-action" data-action="copy" data-index="' + index + '">📋 نسخ</button>';
    if (AI.speechSupported()) {
      html += '<button type="button" class="ai-action" data-action="read" data-index="' + index + '">🔊 اقرأ</button>';
    }
    if (isLastModel && !S.streaming) {
      html += '<button type="button" class="ai-action" data-action="retry" data-index="' + index + '">🔄 إعادة</button>';
    }
    html += '<button type="button" class="ai-action ai-report" data-action="report" data-index="' + index + '">🚩 تبليغ عن إجابة خاطئة</button>';
    return '<div class="ai-actions">' + html + "</div>";
  }

  function messageEl(msg, index, all) {
    var wrap = document.createElement("div");
    if (msg.role === "user") {
      wrap.className = "ai-msg ai-msg-user";
      var ub = document.createElement("div");
      ub.className = "ai-bubble ai-bubble-user";
      ub.textContent = msg.text || "";
      wrap.appendChild(ub);
      return wrap;
    }
    wrap.className = "ai-msg ai-msg-bot";
    var avatar = document.createElement("img");
    avatar.src = "assets/logo-ai-64.png";
    avatar.alt = "";
    avatar.className = "ai-msg-avatar";
    avatar.width = 36;
    avatar.height = 36;
    wrap.appendChild(avatar);

    var col = document.createElement("div");
    col.className = "ai-msg-body";
    var bubble = document.createElement("div");
    bubble.className = "ai-bubble ai-bubble-bot";
    if (msg.pending && !msg.text) {
      bubble.innerHTML = '<span class="ai-typing" aria-label="تعلّومة تكتب"><span></span><span></span><span></span></span>';
    } else if (msg.text) {
      bubble.innerHTML = AI.renderMarkdown(msg.text);
    }
    col.appendChild(bubble);

    if (msg.error) {
      var err = document.createElement("div");
      err.className = "ai-error";
      err.setAttribute("role", "alert");
      err.textContent = msg.error.message || "حدثت مشكلة صغيرة. جرّب مرة أخرى.";
      col.appendChild(err);
    }
    if (msg.stopped) {
      var stopped = document.createElement("div");
      stopped.className = "ai-stopped";
      stopped.textContent = "⏹ تم إيقاف الإجابة.";
      col.appendChild(stopped);
    }
    var lastModel = -1;
    for (var k = all.length - 1; k >= 0; k--) {
      if (all[k].role === "model" && all[k].text) {
        lastModel = k;
        break;
      }
    }
    if (!msg.pending && msg.text) {
      col.insertAdjacentHTML("beforeend", actionButtons(msg, index, index === lastModel));
    }
    if (msg.sources && msg.sources.length) col.insertAdjacentHTML("beforeend", sourceChips(msg.sources));
    wrap.appendChild(col);
    return wrap;
  }

  function scrollBottom(force) {
    var box = S.els.messages;
    if (!box) return;
    var near = box.scrollHeight - box.scrollTop - box.clientHeight < 160;
    if (force || near) box.scrollTop = box.scrollHeight;
  }

  function renderMessages(forceScroll) {
    var box = S.els.messages;
    if (!box) return;
    box.innerHTML = "";
    var msgs = S.chat ? S.chat.messages : [];
    if (!msgs.length) {
      box.innerHTML = welcomeHtml();
      S.live = null;
      return;
    }
    for (var i = 0; i < msgs.length; i++) box.appendChild(messageEl(msgs[i], i, msgs));
    var last = msgs[msgs.length - 1];
    S.live = last && last.role === "model" && last.pending ? { msg: last, bubble: box.querySelector(".ai-msg:last-child .ai-bubble-bot") } : null;
    scrollBottom(forceScroll !== false);
  }

  function renderAll(forceScroll) {
    renderHistory();
    renderContext();
    renderMessages(forceScroll);
    updateSend();
    updateOffline();
  }

  function updateSend() {
    var btn = S.els.send;
    if (!btn) return;
    if (S.streaming) {
      btn.textContent = "⏹ إيقاف";
      btn.classList.add("ai-stop");
      btn.setAttribute("aria-label", "إيقاف الإجابة");
      btn.disabled = false;
    } else {
      btn.textContent = "إرسال ➤";
      btn.classList.remove("ai-stop");
      btn.setAttribute("aria-label", "إرسال الرسالة");
      btn.disabled = false;
    }
    var dot = S.els.statusDot;
    if (dot) dot.classList.toggle("busy", S.streaming);
  }

  function updateOffline() {
    var off = typeof navigator !== "undefined" && navigator.onLine === false;
    if (S.els.offline) S.els.offline.hidden = !off;
  }

  function normalizeContext() {
    if (S.lessonId && !AI.lessonById(S.lessonId)) S.lessonId = "";
    if (S.subjectId && !AI.subjectById(S.subjectId)) S.subjectId = "";
    if (S.lessonId && !S.subjectId) {
      var l = AI.lessonById(S.lessonId);
      if (l) S.subjectId = l.subject;
    }
  }

  function applyPendingContext() {
    var p = AI.pendingContext;
    if (!p) return;
    AI.pendingContext = null;
    if (p.lessonId) S.lessonId = p.lessonId;
    if (p.subjectId && !p.lessonId) S.subjectId = p.subjectId;
    normalizeContext();
  }

  function setContext(ctx) {
    if (ctx.lessonId !== undefined) S.lessonId = ctx.lessonId || "";
    if (ctx.subjectId !== undefined) S.subjectId = ctx.subjectId || "";
    normalizeContext();
    if (S.chat) {
      S.chat.lessonId = S.lessonId;
      S.chat.subjectId = S.subjectId;
      AI.history.save();
    }
    renderContext();
    if (S.els.messages && (!S.chat || !S.chat.messages.length)) S.els.messages.innerHTML = welcomeHtml();
  }

  function quickAction(key) {
    if (S.streaming) return;
    var q = QUICK.filter(function (x) { return x.key === key; })[0];
    if (!q) return;
    if (!S.lessonId && !S.subjectId) {
      AI.toast("اختر درساً أو مادة أولاً 📚");
      location.hash = "#/lessons";
      return;
    }
    S.mode = q.mode;
    sendMessage(q.prompt);
  }

  function buildPayload() {
    var msgs = (S.chat.messages || [])
      .filter(function (m) { return (m.role === "user" || m.role === "model") && typeof m.text === "string" && m.text.trim() && !m.error; })
      .map(function (m) { return { role: m.role, text: m.text }; })
      .slice(-8);
    while (msgs.length && msgs[0].role === "model") msgs.shift();
    return {
      messages: msgs,
      lessonId: S.lessonId || undefined,
      subjectId: S.subjectId || undefined,
      mode: S.mode || "chat",
    };
  }

  function finishStream() {
    S.streaming = false;
    S.abort = null;
    S.mode = "chat";
    if (S.live && S.live.msg) S.live.msg.pending = false;
    S.live = null;
    if (S.chat) AI.history.touch(S.chat);
    renderAll(true);
  }

  async function runCompletion() {
    var chat = S.chat;
    if (!chat) return;
    var placeholder = chat.messages[chat.messages.length - 1];
    if (!placeholder || placeholder.role !== "model") {
      placeholder = { role: "model", text: "", pending: true, ts: Date.now(), sources: [] };
      chat.messages.push(placeholder);
    }
    placeholder.pending = true;
    placeholder.text = placeholder.text || "";
    placeholder.error = null;
    placeholder.stopped = false;
    placeholder.sources = placeholder.sources || [];
    S.streaming = true;
    S.abort = new AbortController();
    renderMessages(true);
    updateSend();

    var payload = buildPayload();
    var gotAny = false;
    var aborted = false;
    try {
      var result = await AI.api.sendChat(payload, {
        signal: S.abort.signal,
        onSources: function (items) {
          placeholder.sources = items;
        },
        onDelta: function (text) {
          if (!placeholder.text) {
            placeholder.error = null;
          }
          gotAny = true;
          placeholder.text += text;
          if (S.live && S.live.msg === placeholder && S.live.bubble) {
            S.live.bubble.innerHTML = AI.renderMarkdown(placeholder.text);
            scrollBottom(false);
          }
        },
        onDone: function () {
          placeholder.pending = false;
          if (!placeholder.text) placeholder.error = { code: "upstream", message: "لم تصل إجابة. جرّب مرة أخرى." };
        },
        onError: function (err) {
          placeholder.pending = false;
          placeholder.error = { code: err.code || "upstream", message: err.message || "حدثت مشكلة صغيرة. جرّب مرة أخرى." };
        },
      });
      aborted = !!(result && result.aborted);
      if (aborted) {
        placeholder.pending = false;
        placeholder.stopped = true;
        if (!placeholder.text) placeholder.text = "";
      }
    } catch (e) {
      placeholder.pending = false;
      placeholder.error = { code: "upstream", message: "حدثت مشكلة صغيرة. جرّب مرة أخرى." };
    }
    // If the user stopped before text arrived, remove the empty placeholder.
    if (aborted && !placeholder.text && !placeholder.error) {
      chat.messages = chat.messages.filter(function (m) { return m !== placeholder; });
    }
    finishStream();
  }

  function sendMessage(text) {
    var value = String(text == null ? "" : text).trim();
    if (!value || S.streaming) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      AI.toast("لا يوجد اتصال بالإنترنت 📴");
      updateOffline();
      return;
    }
    if (value.length > 800) {
      AI.toast("الرسالة طويلة جداً. اكتبها في أقل من 800 حرف.");
      return;
    }
    if (!S.chat) {
      S.chat = AI.history.create({ lessonId: S.lessonId, subjectId: S.subjectId });
    }
    S.chat.messages.push({ role: "user", text: value, ts: Date.now() });
    AI.history.touch(S.chat, value);
    S.chat.messages.push({ role: "model", text: "", pending: true, ts: Date.now(), sources: [] });
    AI.history.save();
    var input = S.els.input;
    if (input) {
      input.value = "";
      autoGrow();
    }
    renderAll(true);
    runCompletion();
  }

  function retryAt(index) {
    if (S.streaming || !S.chat) return;
    var msgs = S.chat.messages;
    var msg = msgs[index];
    if (!msg || msg.role !== "model") return;
    msgs.splice(index);
    msgs.push({ role: "model", text: "", pending: true, ts: Date.now(), sources: [] });
    AI.history.touch(S.chat);
    AI.history.save();
    renderAll(true);
    runCompletion();
  }

  function reportText(index) {
    var msgs = S.chat ? S.chat.messages : [];
    var msg = msgs[index];
    if (!msg) return "";
    var q = "";
    for (var i = index - 1; i >= 0; i--) {
      if (msgs[i].role === "user") {
        q = msgs[i].text;
        break;
      }
    }
    var lesson = S.lessonId ? AI.lessonById(S.lessonId) : null;
    var text =
      "تبليغ عن إجابة خاطئة في تعلّم AI\n" +
      "السؤال: " + q + "\n" +
      "الإجابة: " + AI.markdownToPlain(msg.text) + "\n" +
      (lesson ? "الدرس: " + lesson.title + "\n" : "") +
      "الرجاء مراجعة الإجابة مع المعلم.";
    return text.length > 1800 ? text.slice(0, 1800) + "…" : text;
  }

  function handleAction(action, index) {
    if (!S.chat) return;
    var msg = S.chat.messages[index];
    if (!msg) return;
    if (action === "copy") {
      AI.copyText(AI.markdownToPlain(msg.text)).then(function (ok) {
        AI.toast(ok ? "تم نسخ الإجابة 📋" : "تعذر النسخ. انسخها يدوياً.");
      });
    } else if (action === "read") {
      var ok = AI.speakArabic(AI.markdownToPlain(msg.text));
      if (!ok) AI.toast("القراءة الصوتية غير متاحة في هذا المتصفح.");
      else AI.toast("🔊 تعلّومة تقرأ الإجابة...");
    } else if (action === "report") {
      AI.copyText(reportText(index)).then(function (ok) {
        AI.toast(ok ? "تم نسخ التبليغ 🚩 اعرضه على معلمك." : "تعذر النسخ. اكتب السؤال والإجابة لمعلمك.");
      });
    } else if (action === "retry") {
      retryAt(index);
    }
  }

  function openChat(id) {
    if (S.streaming) S.abort && S.abort.abort();
    var chat = AI.history.setActive(id);
    S.chat = chat;
    S.lessonId = (chat && chat.lessonId) || "";
    S.subjectId = (chat && chat.subjectId) || "";
    normalizeContext();
    S.mode = "chat";
    renderAll(true);
  }

  function newChat() {
    if (S.streaming) S.abort && S.abort.abort();
    AI.history.setActive(null);
    S.chat = null;
    S.lessonId = "";
    S.subjectId = "";
    S.mode = "chat";
    renderAll(true);
    if (S.els.input) S.els.input.focus();
  }

  function bind() {
    var e = S.els;
    e.send.addEventListener("click", function () {
      if (S.streaming) {
        if (S.abort) S.abort.abort();
        return;
      }
      sendMessage(e.input.value);
    });
    e.input.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" && !ev.shiftKey && !isMobile()) {
        ev.preventDefault();
        if (!S.streaming) sendMessage(e.input.value);
      }
    });
    e.input.addEventListener("input", autoGrow);

    e.messages.addEventListener("click", function (ev) {
      var t = ev.target;
      var sug = t.closest ? t.closest("[data-suggest]") : null;
      if (sug) {
        sendMessage(sug.getAttribute("data-suggest"));
        return;
      }
      var sub = t.closest ? t.closest("[data-subject]") : null;
      if (sub) {
        setContext({ subjectId: sub.getAttribute("data-subject") || "", lessonId: "" });
        return;
      }
      var act = t.closest ? t.closest("[data-action]") : null;
      if (act) {
        handleAction(act.getAttribute("data-action"), Number(act.getAttribute("data-index")));
      }
    });

    e.context.addEventListener("click", function (ev) {
      var t = ev.target;
      var close = t.closest ? t.closest("[data-context-close]") : null;
      if (close) {
        var what = close.getAttribute("data-context-close");
        if (what === "lesson") setContext({ lessonId: "" });
        else setContext({ subjectId: "", lessonId: "" });
        return;
      }
      var q = t.closest ? t.closest("[data-quick]") : null;
      if (q) quickAction(q.getAttribute("data-quick"));
    });

    e.historyCard.addEventListener("click", function (ev) {
      var t = ev.target;
      var open = t.closest ? t.closest("[data-open-chat]") : null;
      if (open) {
        openChat(open.getAttribute("data-open-chat"));
        if (isMobile()) e.historyCard.classList.add("is-collapsed");
        return;
      }
      var del = t.closest ? t.closest("[data-del-chat]") : null;
      if (del) {
        var id = del.getAttribute("data-del-chat");
        var wasActive = S.chat && S.chat.id === id;
        AI.history.remove(id);
        if (wasActive) {
          S.chat = null;
          S.lessonId = "";
          S.subjectId = "";
        }
        renderAll(true);
      }
    });
    e.newChat.addEventListener("click", newChat);
    e.clearChats.addEventListener("click", function () {
      if (!AI.history.list().length) return;
      if (g.confirm("هل تريد مسح كل المحادثات المحفوظة على هذا الجهاز؟")) {
        if (S.streaming) S.abort && S.abort.abort();
        AI.history.clearAll();
        S.chat = null;
        S.lessonId = "";
        S.subjectId = "";
        renderAll(true);
        AI.toast("تم مسح كل المحادثات 🧹");
      }
    });
    e.historyToggle.addEventListener("click", function () {
      var collapsed = e.historyCard.classList.toggle("is-collapsed");
      e.historyToggle.setAttribute("aria-expanded", collapsed ? "false" : "true");
    });
    g.addEventListener("online", updateOffline);
    g.addEventListener("offline", updateOffline);
  }

  function autoGrow() {
    var ta = S.els.input;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(170, Math.max(50, ta.scrollHeight)) + "px";
  }

  function mount(root) {
    S.root = root;
    root.innerHTML = chatShellHtml();
    S.els = {
      historyCard: AI.byId("aiHistoryCard"),
      historyToggle: AI.byId("aiHistoryToggle"),
      history: AI.byId("aiHistoryList"),
      newChat: AI.byId("aiNewChat"),
      clearChats: AI.byId("aiClearChats"),
      context: AI.byId("aiContextBar"),
      messages: AI.byId("aiMessages"),
      input: AI.byId("aiInput"),
      send: AI.byId("aiSend"),
      offline: AI.byId("aiOffline"),
      statusDot: AI.byId("aiStatusDot"),
    };
    bind();
    applyPendingContext();
    S.chat = AI.history.active();
    if (S.chat) {
      S.lessonId = S.chat.lessonId || S.lessonId || "";
      S.subjectId = S.chat.subjectId || S.subjectId || "";
      normalizeContext();
      S.chat.lessonId = S.lessonId;
      S.chat.subjectId = S.subjectId;
      AI.history.save();
    }
    if (isMobile()) {
      S.els.historyCard.classList.add("is-collapsed");
      S.els.historyToggle.setAttribute("aria-expanded", "false");
    }
    renderAll(true);
    setTimeout(function () {
      if (S.els.input && !isMobile()) S.els.input.focus();
    }, 0);
  }

  function openLesson(id) {
    AI.pendingContext = { lessonId: id };
    if (location.hash === "#/chat" || !location.hash || location.hash === "#/") {
      applyPendingContext();
      if (S.root) {
        if (S.chat) {
          S.chat.lessonId = S.lessonId;
          S.chat.subjectId = S.subjectId;
          AI.history.save();
        }
        renderAll(false);
        AI.toast("اخترنا الدرس 📘 اسأل تعلّومة الآن.");
      }
      return;
    }
    location.hash = "#/chat";
  }

  function leave() {
    if (S.streaming && S.abort) {
      try {
        S.abort.abort();
      } catch (e) {}
    }
    S.streaming = false;
    S.abort = null;
    S.live = null;
    if (S.chat && S.chat.messages && S.chat.messages.length) {
      var last = S.chat.messages[S.chat.messages.length - 1];
      if (last.role === "model" && last.pending) {
        last.pending = false;
        if (last.text) last.stopped = true;
        else S.chat.messages.pop();
      }
      AI.history.save();
    }
  }

  AI.chat = { mount: mount, openLesson: openLesson, leave: leave };
})(window);
