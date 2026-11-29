import { ImageResponse } from "next/og";
import { getGraph } from "@/lib/api";

export const alt = "Who is in the news on Postpaper";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The share card of the graph page: the five names in the news most.
export default async function Image() {
  const top = ((await getGraph().catch(() => null))?.entities ?? []).slice(0, 5);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#f6f1e7", color: "#111", padding: "56px 64px", borderTop: "14px solid #111" }}>
        <div style={{ fontSize: 26, letterSpacing: 4, textTransform: "uppercase", fontWeight: 700 }}>Postpaper</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 68, fontWeight: 800, lineHeight: 1.1 }}>Who is in the news</div>
          <div style={{ display: "flex", flexWrap: "wrap", marginTop: 28 }}>
            {top.map((e) => (
              <div key={e.name} style={{ fontSize: 34, marginRight: 24, marginBottom: 12, padding: "6px 18px", border: "2px solid #111", borderRadius: 999 }}>
                {`${e.name} · ${e.count}`}
              </div>
            ))}
          </div>
        </div>
        <div style={{ fontSize: 24, color: "#666" }}>The people, places and laws named most in the last two weeks.</div>
      </div>
    ),
    { ...size },
  );
}
