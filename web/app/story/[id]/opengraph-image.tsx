import { ImageResponse } from "next/og";
import { getStory } from "@/lib/api";
import { cleanTitle, hostName } from "@/lib/view";

export const alt = "A story on Postpaper";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

// The share card of a story: headline, the why-it-matters line and the publisher, on the paper look.
// shortcut: the default font is Latin only, so a non-Latin headline shows boxes; bundle a font file if that matters.
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const it = await getStory(id).catch(() => null);
  const title = clip(cleanTitle(it?.title || it?.url || "Postpaper"), 130);
  const why = clip(it?.why || it?.summary?.[0] || "", 170);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#f6f1e7", color: "#111", padding: "56px 64px", borderTop: "14px solid #111" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, letterSpacing: 4, textTransform: "uppercase", fontWeight: 700 }}>
          <span>Postpaper</span>
          <span>{it?.source ? hostName(it.source) : ""}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: title.length > 90 ? 52 : 64, lineHeight: 1.12, fontWeight: 800 }}>{title}</div>
          {why && <div style={{ marginTop: 28, fontSize: 30, lineHeight: 1.35, color: "#444" }}>{why}</div>}
        </div>
        <div style={{ fontSize: 24, color: "#666" }}>The news in five minutes.</div>
      </div>
    ),
    { ...size },
  );
}
