"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { askNews } from "@/app/actions";
import { safeURL } from "@/lib/safe";

type Answer = { answer: string; sources: { title: string; url: string }[] };

// A question box for Pro members. The answer and the titles are shown as text, and each link goes through safeURL.
export default function AskNews() {
  const [question, setQuestion] = useState("");
  const [out, setOut] = useState<Answer | null>(null);
  const [problem, setProblem] = useState("");
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    start(async () => {
      const res = await askNews(q);
      setProblem(res.ok ? "" : res.message);
      setOut(res.ok ? res.data : null);
    });
  }

  return (
    <>
      <form className="ask-form" onSubmit={submit}>
        <label htmlFor="ask-q" className="sr-only">
          Your question
        </label>
        <input id="ask-q" type="text" value={question} maxLength={300} placeholder="What did the RBI decide on the repo rate?" onChange={(e) => setQuestion(e.target.value)} />
        <button type="submit" className="btn primary" disabled={pending || !question.trim()}>
          {pending ? "Reading the news…" : "Ask"}
        </button>
      </form>
      {problem && (
        <p role="alert" className="ask-problem">
          {problem} <Link href="/pro">About Pro</Link>
        </p>
      )}
      {out && (
        <section className="ask-answer" aria-live="polite">
          <p>{out.answer}</p>
          {out.sources.length > 0 && (
            <>
              <h2>Stories read</h2>
              <ol>
                {out.sources.map((s, i) => {
                  const href = safeURL(s.url);
                  return <li key={i}>{href ? <a href={href} target="_blank" rel="noopener noreferrer">{s.title}</a> : s.title}</li>;
                })}
              </ol>
            </>
          )}
        </section>
      )}
    </>
  );
}
