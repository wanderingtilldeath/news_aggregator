// Reads the public widget feed (CORS-open) and lists the stories. Built with textContent only, never innerHTML.
const BASE = "https://www.postpaper.in";
const list = document.getElementById("list");
fetch(`${BASE}/api/widget?n=8`)
  .then((r) => r.json())
  .then(({ items }) => {
    list.replaceChildren(
      ...items.map((it) => {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = `${BASE}/story/${encodeURIComponent(it.id)}`;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = it.title;
        li.append(a);
        return li;
      }),
    );
  })
  .catch(() => {
    list.textContent = "Could not load today's stories. Try again in a minute.";
  });
