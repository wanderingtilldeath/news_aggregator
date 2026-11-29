import { getDigest } from "@/lib/api";
import { cleanTitle } from "@/lib/view";

const CATEGORY = /^[a-z0-9-]{1,24}$/;

// The top stories of the day for the embeddable widget (public/widget.js) and the browser extension. Public data
// only, from the same cached read the front page makes, so a busy site embedding it costs the origin nothing.
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const category = p.get("category") ?? "";
  const n = Math.min(Math.max(Number(p.get("n")) || 5, 1), 10);
  const page = await getDigest({ days: "1", category: CATEGORY.test(category) ? category : undefined, pageSize: n }).catch(() => null);
  const items = (page?.items ?? []).slice(0, n).map((it) => ({ id: it.id, title: cleanTitle(it.title || it.url), source: it.source, why: it.why ?? "" }));
  return Response.json({ items }, { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=600" } });
}
