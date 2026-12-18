/* Ta3allam AI — local chat history (localStorage only, max 20 chats) */
(function (g) {
  "use strict";
  var AI = (g.TA3ALLAM_AI = g.TA3ALLAM_AI || {});
  var KEY = "ta3allam-ai:chats:v1";
  var MAX = 20;
  var state = null;

  function blank() {
    return { activeId: null, chats: [] };
  }

  function load() {
    if (state) return state;
    var data = AI.storage.get(KEY, null);
    if (!data || typeof data !== "object" || !Array.isArray(data.chats)) data = blank();
    data.chats = data.chats.filter(function (c) {
      return c && typeof c.id === "string" && Array.isArray(c.messages);
    });
    if (data.chats.length > MAX) data.chats = data.chats.slice(0, MAX);
    if (data.activeId && !data.chats.some(function (c) { return c.id === data.activeId; })) data.activeId = null;
    state = data;
    return state;
  }

  function save() {
    if (!state) return;
    AI.storage.set(KEY, state);
  }

  function list() {
    return load().chats.slice().sort(function (a, b) {
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
  }

  function active() {
    var s = load();
    if (!s.activeId) return null;
    return s.chats.filter(function (c) { return c.id === s.activeId; })[0] || null;
  }

  function create(context) {
    var s = load();
    var now = Date.now();
    var chat = {
      id: AI.uid(),
      title: "محادثة جديدة",
      createdAt: now,
      updatedAt: now,
      lessonId: (context && context.lessonId) || "",
      subjectId: (context && context.subjectId) || "",
      messages: [],
    };
    s.chats.unshift(chat);
    if (s.chats.length > MAX) s.chats = s.chats.slice(0, MAX);
    s.activeId = chat.id;
    save();
    return chat;
  }

  function setActive(id) {
    var s = load();
    s.activeId = id && s.chats.some(function (c) { return c.id === id; }) ? id : null;
    save();
    return active();
  }

  function touch(chat, firstUserText) {
    if (!chat) return;
    chat.updatedAt = Date.now();
    if (firstUserText && (!chat.title || chat.title === "محادثة جديدة")) {
      var t = String(firstUserText).replace(/\s+/g, " ").trim();
      chat.title = t.length > 42 ? t.slice(0, 42).trimEnd() + "…" : t;
    }
    save();
  }

  function remove(id) {
    var s = load();
    s.chats = s.chats.filter(function (c) { return c.id !== id; });
    if (s.activeId === id) s.activeId = null;
    save();
  }

  function clearAll() {
    state = blank();
    save();
  }

  AI.history = {
    list: list,
    active: active,
    create: create,
    setActive: setActive,
    touch: touch,
    remove: remove,
    clearAll: clearAll,
    save: save,
  };
})(window);
