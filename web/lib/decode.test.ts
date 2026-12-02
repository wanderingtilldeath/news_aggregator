import assert from "node:assert/strict";
import { decode } from "./decode.ts";

const glossary = [
  { term: "repo rate", body: "The rate at which the RBI lends." },
  { term: "Repo", body: "A repurchase agreement." },
  { term: "GST", body: "Goods and services tax." },
  { term: "empty", body: "" },
];
const join = (p: ReturnType<typeof decode>) => p.map((x) => (typeof x === "string" ? x : x.text)).join("");

const text = "The RBI held the Repo Rate steady while GST receipts rose; repo rate talk and GST again.";
const pieces = decode(text, glossary);
assert.equal(join(pieces), text, "the pieces give back the text");
const hits = pieces.filter((p) => typeof p !== "string").map((p) => (p as { text: string }).text);
assert.deepEqual(hits, ["Repo Rate", "GST"], "longest term wins, first mention only");

assert.deepEqual(decode("No jargon here", glossary), ["No jargon here"]);
assert.equal(decode("GST and repo rate and Repo", glossary, 1).filter((p) => typeof p !== "string").length, 1, "max respected");
assert.deepEqual(decode("GSTIN is not GST", [{ term: "GST", body: "tax" }]).filter((p) => typeof p !== "string").length, 1, "whole words only");
assert.equal(join(decode("", glossary)), "");
assert.deepEqual(decode("anything", []), ["anything"]);
assert.equal(decode("empty body", glossary).length, 1, "terms with no body are ignored");

console.log("decode: ok");
