/* Ta3allam AI — small safe Markdown-lite renderer.
   Model text is ALWAYS HTML-escaped first. Only this renderer adds tags. */
(function (g) {
  "use strict";
  var AI = (g.TA3ALLAM_AI = g.TA3ALLAM_AI || {});
  var esc = AI.esc;

  function renderInline(escaped) {
    var s = escaped;
    // Fractions: {{a/b}} -> stacked fraction (a and b are already escaped).
    var fracs = [];
    s = s.replace(/\{\{\s*([^{}<>]{1,24}?)\s*\/\s*([^{}<>]{1,24}?)\s*\}\}/g, function (_, a, b) {
      var idx = fracs.length;
      fracs.push('<span class="ai-frac" dir="ltr" aria-label="' + a + ' على ' + b + '"><span class="ai-frac-n">' + a + "</span><span class=\"ai-frac-d\">" + b + "</span></span>");
      return "\u0001F" + idx + "\u0001";
    });
    // Code spans.
    s = s.replace(/`([^`\n]{1,200})`/g, "<code>$1</code>");
    // Bold and italic.
    s = s.replace(/\*\*([^*\n]{1,300})\*\*/g, "<strong>$1</strong>");
    s = s.replace(/__([^_\n]{1,300})__/g, "<strong>$1</strong>");
    // Math-like runs in LTR bidi isolation (numbers, operators, simple equations).
    s = s.replace(/(^|[\s(])((?:[0-9][0-9\s+\-×÷*/=().,%]*[0-9%)]|[0-9]))(?=$|[\s).,،؛:!؟])/g, function (m, pre, math) {
      if (!/[0-9]/.test(math) || !/[+\-×÷*/=]/.test(math)) return m;
      return pre + '<bdi dir="ltr">' + math + "</bdi>";
    });
    // Restore fractions.
    s = s.replace(/\u0001F(\d+)\u0001/g, function (_, i) {
      return fracs[Number(i)] || "";
    });
    return s;
  }

  function renderMarkdown(text) {
    var raw = String(text == null ? "" : text).replace(/\r\n?/g, "\n");
    var escaped = esc(raw);
    var lines = escaped.split("\n");
    var out = [];
    var listType = null;
    var para = [];

    function closeList() {
      if (listType) {
        out.push("</" + listType + ">");
        listType = null;
      }
    }
    function flushPara() {
      if (para.length) {
        out.push("<p>" + para.map(renderInline).join("<br>") + "</p>");
        para = [];
      }
    }

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].replace(/\s+$/, "");
      var trimmed = line.trim();
      if (!trimmed) {
        flushPara();
        closeList();
        continue;
      }
      var h = trimmed.match(/^(#{1,3})\s+(.{1,200})$/);
      if (h) {
        flushPara();
        closeList();
        var level = Math.min(4, h[1].length + 1);
        out.push("<h" + level + ">" + renderInline(h[2]) + "</h" + level + ">");
        continue;
      }
      if (/^([-*_]){3,}$/.test(trimmed)) {
        flushPara();
        closeList();
        out.push("<hr>");
        continue;
      }
      var ul = trimmed.match(/^[-*•]\s+(.{1,600})$/);
      var ol = trimmed.match(/^([0-9٠-٩]+)[.)\-]\s+(.{1,600})$/);
      if (ul || ol) {
        flushPara();
        var wanted = ul ? "ul" : "ol";
        if (listType && listType !== wanted) closeList();
        if (!listType) {
          out.push("<" + wanted + ">");
          listType = wanted;
        }
        out.push("<li>" + renderInline(ul ? ul[1] : ol[2]) + "</li>");
        continue;
      }
      closeList();
      para.push(trimmed);
    }
    flushPara();
    closeList();
    return out.join("\n");
  }

  function toPlain(text) {
    return String(text == null ? "" : text)
      .replace(/\{\{\s*([^{}]{1,24}?)\s*\/\s*([^{}]{1,24}?)\s*\}\}/g, "$1 على $2")
      .replace(/[*_`#>]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  AI.renderMarkdown = renderMarkdown;
  AI.markdownToPlain = toPlain;
})(window);
