import type { Metadata } from "next";
import AskNews from "@/components/ask-news";

export const metadata: Metadata = {
  title: "Ask the news · Postpaper",
  description: "Ask a question and get an answer drawn only from the stories Postpaper has read, with links to them.",
  robots: { index: false },
};

export default function Page() {
  return (
    <main className="page" id="view">
      <h1>Ask the news</h1>
      <p className="lead-in">Ask about anything in the recent news. The answer comes only from the stories we have read, and each one is linked. For Pro members.</p>
      <AskNews />
    </main>
  );
}
