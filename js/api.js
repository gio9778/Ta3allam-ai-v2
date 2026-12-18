/* Ta3allam AI — streaming client with JSON fallback */
(function (g) {
  "use strict";
  var AI = (g.TA3ALLAM_AI = g.TA3ALLAM_AI || {});

  function parseErrorPayload(obj, status) {
    if (obj && obj.error && typeof obj.error === "object") {
      return { code: obj.error.code || "upstream", message: obj.error.message || "حدثت مشكلة صغيرة." };
    }
    if (status === 429) return { code: "rate_limited", message: "تعلّومة تعبت قليلاً 😴 جرّب بعد دقيقة." };
    if (status === 503) return { code: "disabled", message: "المساعد في صيانة قصيرة الآن 🔧 جرّب بعد قليل." };
    return { code: "upstream", message: "حدثت مشكلة صغيرة في الاتصال. جرّب مرة أخرى بعد قليل." };
  }

  async function readJson(res, status) {
    try {
      return await res.json();
    } catch (e) {
      return parseErrorPayload(null, status);
    }
  }

  async function sendJson(payload, handlers) {
    var res;
    try {
      res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
        signal: handlers.signal,
      });
    } catch (e) {
      if (e && e.name === "AbortError") return { aborted: true };
      handlers.onError({ code: "network", message: "لا يوجد اتصال بالإنترنت. تحقق من الشبكة وحاول مرة أخرى." });
      return { error: true };
    }
    var data = await readJson(res, res.status);
    if (!res.ok) {
      handlers.onError(parseErrorPayload(data, res.status));
      return { error: true };
    }
    if (data.error) {
      handlers.onError(parseErrorPayload(data, res.status));
      return { error: true };
    }
    if (handlers.onSources) handlers.onSources(Array.isArray(data.sources) ? data.sources : []);
    if (data.reply) handlers.onDelta(String(data.reply));
    if (handlers.onDone) handlers.onDone();
    return { ok: true };
  }

  async function sendChat(payload, handlers) {
    if (!g.fetch || !g.ReadableStream) return sendJson(payload, handlers);
    var res;
    try {
      res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify(payload),
        signal: handlers.signal,
      });
    } catch (e) {
      if (e && e.name === "AbortError") return { aborted: true };
      handlers.onError({ code: "network", message: "لا يوجد اتصال بالإنترنت. تحقق من الشبكة وحاول مرة أخرى." });
      return { error: true };
    }

    var ct = String(res.headers.get("content-type") || "");
    if (!res.ok) {
      var err = await readJson(res, res.status);
      handlers.onError(parseErrorPayload(err, res.status));
      return { error: true };
    }
    if (!ct.includes("text/event-stream") || !res.body) {
      var data = await readJson(res, res.status);
      if (data.error) {
        handlers.onError(parseErrorPayload(data, res.status));
        return { error: true };
      }
      if (handlers.onSources) handlers.onSources(Array.isArray(data.sources) ? data.sources : []);
      if (data.reply) handlers.onDelta(String(data.reply));
      if (handlers.onDone) handlers.onDone();
      return { ok: true };
    }

    var reader = res.body.getReader();
    var decoder = new TextDecoder();
    var buffer = "";
    var gotDelta = false;
    var gotDone = false;
    var streamError = null;

    function handleEvent(ev) {
      if (!ev || !ev.type) return;
      if (ev.type === "sources") {
        if (handlers.onSources) handlers.onSources(Array.isArray(ev.items) ? ev.items : []);
      } else if (ev.type === "delta") {
        if (typeof ev.text === "string" && ev.text) {
          gotDelta = true;
          handlers.onDelta(ev.text);
        }
      } else if (ev.type === "done") {
        gotDone = true;
        if (handlers.onDone) handlers.onDone();
      } else if (ev.type === "error") {
        streamError = { code: ev.code || "upstream", message: ev.message || "حدثت مشكلة صغيرة." };
        handlers.onError(streamError);
      }
    }

    try {
      while (true) {
        var r = await reader.read();
        if (r.done) break;
        buffer += decoder.decode(r.value, { stream: true });
        var idx;
        while ((idx = buffer.indexOf("\n")) !== -1) {
          var line = buffer.slice(0, idx).replace(/\r$/, "");
          buffer = buffer.slice(idx + 1);
          if (line.indexOf("data:") === 0) {
            var payloadText = line.slice(5).trim();
            if (!payloadText) continue;
            try {
              handleEvent(JSON.parse(payloadText));
            } catch (e) {
              // Ignore malformed keep-alive lines.
            }
          }
        }
      }
      buffer += decoder.decode();
      if (buffer.indexOf("data:") === 0) {
        try {
          handleEvent(JSON.parse(buffer.slice(5).trim()));
        } catch (e) {}
      }
    } catch (e) {
      if (e && e.name === "AbortError") return { aborted: true };
      if (!gotDelta && !gotDone) {
        // Streaming failed before any text: try the normal JSON reply once.
        return sendJson(payload, handlers);
      }
      handlers.onError({ code: "network", message: "انقطع الاتصال أثناء الإجابة. جرّب مرة أخرى." });
      return { error: true };
    }
    if (gotDone) return { ok: true };
    if (streamError) return { error: true };
    if (!gotDelta) {
      handlers.onError({ code: "upstream", message: "لم تصل إجابة. جرّب مرة أخرى." });
      return { error: true };
    }
    if (handlers.onDone) handlers.onDone();
    return { ok: true };
  }

  AI.api = { sendChat: sendChat, sendJson: sendJson };
})(window);
