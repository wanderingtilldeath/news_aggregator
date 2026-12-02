import type { Concept } from "./api";

export type Piece = string | { text: string; concept: Concept };

const cache = new WeakMap<Concept[], { re: RegExp; by: Map<string, Concept> } | null>();

// One regex for the whole glossary, longest term first so "repo rate" wins over "repo". Built once per list.
function matcher(concepts: Concept[]) {
  if (cache.has(concepts)) return cache.get(concepts)!;
  const by = new Map<string, Concept>();
  for (const c of concepts) {
    const key = c.term.toLowerCase().trim();
    if (key && c.body && !by.has(key)) by.set(key, c);
  }
  const terms = [...by.keys()].sort((a, b) => b.length - a.length).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const built = terms.length ? { re: new RegExp(`(?<![\\p{L}\\p{N}])(?:${terms.join("|")})(?![\\p{L}\\p{N}])`, "giu"), by } : null;
  cache.set(concepts, built);
  return built;
}

// Splits text into plain strings and glossary terms for the inline decoder. Only the first mention of a term is
// marked, and at most max terms per text, so a paragraph never turns into a wall of underlines. The pieces joined
// give back the original text exactly.
export function decode(text: string, concepts: Concept[], max = 2): Piece[] {
  const m = matcher(concepts);
  if (!m || !text) return [text];
  const out: Piece[] = [];
  const seen = new Set<string>();
  let last = 0;
  for (const hit of text.matchAll(m.re)) {
    const key = hit[0].toLowerCase();
    const concept = m.by.get(key);
    if (!concept || seen.has(key)) continue;
    if (seen.size >= max) break;
    seen.add(key);
    if (hit.index > last) out.push(text.slice(last, hit.index));
    out.push({ text: hit[0], concept });
    last = hit.index + hit[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
