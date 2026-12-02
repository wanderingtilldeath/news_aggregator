// Postpaper "Today's top stories" widget. Embed with:
//   <script async src="https://www.postpaper.in/widget.js" data-count="5" data-category="tech"></script>
// Both attributes are optional. The list is built with textContent only, never innerHTML.
(function () {
  var s = document.currentScript;
  if (!s) return;
  var base = new URL(s.src).origin;
  var box = document.createElement("div");
  box.style.cssText = "font:14px/1.4 system-ui,sans-serif;max-width:360px;border:1px solid #ccc;border-radius:8px;padding:12px";
  s.parentNode.insertBefore(box, s.nextSibling);
  var q = "?n=" + encodeURIComponent(s.dataset.count || "5") + (s.dataset.category ? "&category=" + encodeURIComponent(s.dataset.category) : "");
  fetch(base + "/api/widget" + q)
    .then(function (r) { return r.json(); })
    .then(function (d) {
      var h = document.createElement("strong");
      h.textContent = "Today's top stories";
      box.appendChild(h);
      var ul = document.createElement("ul");
      ul.style.cssText = "margin:8px 0;padding-left:18px";
      (d.items || []).forEach(function (it) {
        var li = document.createElement("li");
        var a = document.createElement("a");
        a.href = base + "/story/" + encodeURIComponent(it.id);
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = it.title;
        li.appendChild(a);
        ul.appendChild(li);
      });
      box.appendChild(ul);
      var f = document.createElement("a");
      f.href = base;
      f.target = "_blank";
      f.rel = "noopener";
      f.style.cssText = "font-size:12px;color:#666";
      f.textContent = "Powered by Postpaper";
      box.appendChild(f);
    })
    .catch(function () { box.remove(); });
})();
