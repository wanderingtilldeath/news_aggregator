"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { conceptId } from "@/lib/concepts";
import { useDismiss } from "./more-menu";

// A glossary term inside a sentence: a dotted-underlined button that opens its definition. The text is only ever
// rendered as text children, never as HTML.
export default function Term({ text, term, body }: { text: string; term: string; body: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const id = useId();
  useDismiss(open, setOpen, box);
  return (
    <span ref={box} className="term-wrap">
      <button type="button" className="term" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen((o) => !o)}>
        {text}
      </button>
      {open && (
        <span id={id} role="note" className="term-pop">
          <b>{term}</b>
          <span>{body}</span>
          <Link href={`/concepts#${conceptId(term)}`}>More in the glossary</Link>
        </span>
      )}
    </span>
  );
}
