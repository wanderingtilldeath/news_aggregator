import { Fragment } from "react";
import { getConcepts } from "@/lib/api";
import { decode } from "@/lib/decode";
import Term from "./term";

// Text with its glossary terms made tappable (the jargon decoder). The glossary comes from the same cached call
// the concepts page makes; if it is missing the text shows as it was.
export default async function Decoded({ text }: { text: string }) {
  const pieces = decode(text, await getConcepts().catch(() => []));
  return (
    <>
      {pieces.map((p, i) => (
        <Fragment key={i}>{typeof p === "string" ? p : <Term text={p.text} term={p.concept.term} body={p.concept.body} />}</Fragment>
      ))}
    </>
  );
}
