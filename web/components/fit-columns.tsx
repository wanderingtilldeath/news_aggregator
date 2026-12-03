"use client";

import { useEffect } from "react";

// Fills a column that CSS has cut to its row's height (size containment, see .front in globals.css). The CSS alone
// stops at the first story that does not fit, which can leave a gap as tall as that story. Here each item that
// fits is kept and each that does not is hidden, in order, so a shorter item further down can still fill the
// gap. Without JavaScript the CSS cut still applies. Below the one-column breakpoint nothing is hidden.
export default function FitColumns({ selector, below = 1000 }: { selector: string; below?: number }) {
  useEffect(() => {
    const cols = [...document.querySelectorAll<HTMLElement>(selector)];
    const one = matchMedia(`(max-width: ${below}px)`);
    const fit = () => {
      for (const col of cols) {
        const items = [...col.querySelectorAll<HTMLElement>(":scope > :not(.flat), :scope > .flat > *")];
        items.forEach((i) => (i.hidden = false));
        if (one.matches) continue;
        const room = col.clientHeight - parseFloat(getComputedStyle(col).paddingBottom);
        let used = 0;
        for (const i of items) {
          const s = getComputedStyle(i);
          const h = i.offsetHeight + parseFloat(s.marginTop) + parseFloat(s.marginBottom);
          if (used + h <= room) used += h;
          else i.hidden = true;
        }
      }
    };
    fit();
    // The row's height moves when the lead picture loads or the window is resized.
    const watch = new ResizeObserver(fit);
    cols.forEach((c) => c.parentElement && watch.observe(c.parentElement));
    document.fonts?.ready.then(fit);
    return () => watch.disconnect();
  }, [selector, below]);

  return null;
}
