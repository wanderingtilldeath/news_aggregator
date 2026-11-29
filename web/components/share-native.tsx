"use client";

import { useState } from "react";

// One button that opens the phone's own share sheet, or copies the text and link where there is none.
export default function ShareNative({ text, url, label = "Share…", className }: { text: string; url: string; label?: string; className?: string }) {
  const [note, setNote] = useState("");
  async function go() {
    try {
      if (navigator.share) await navigator.share({ text, url });
      else {
        await navigator.clipboard.writeText(`${text}\n${url}`);
        setNote("Copied");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setNote("Could not share");
    }
  }
  return (
    <button type="button" className={className} onClick={go} aria-live="polite">
      {note || label}
    </button>
  );
}
