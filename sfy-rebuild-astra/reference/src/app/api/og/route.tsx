import { ImageResponse } from "next/og";
import { LINK_PREVIEW_DESCRIPTION } from "@/lib/site";

// Branded Open Graph card (audit D5.5, and the share mechanic in D1.5).
//
// No params -> the site card. With ?score= and ?age= -> a real youthspan result
// card, which is what /snapshot/card shares. Generated rather than a static PNG
// so a shared score is the person's actual number, not a stock graphic.
//
// Satori (what ImageResponse renders with) requires an explicit display on any
// element with more than one child. Every div here sets display: "flex" on
// purpose — drop one and the route 500s at request time, not at build time.
export const runtime = "nodejs";

const GOLD = "#FFD84A";
const LIME = "#A7F432";
const INK = "#062417";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const rawScore = searchParams.get("score");
  const rawAge = searchParams.get("age");
  const label = (searchParams.get("label") || "").slice(0, 60);

  const score = rawScore != null && Number.isFinite(Number(rawScore)) ? Number(rawScore) : null;
  const age = rawAge != null && Number.isFinite(Number(rawAge)) ? Number(rawAge) : null;

  const heading = score != null ? "My Youthspan score" : "Stronger. Faster. Younger.";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 72,
          background: INK,
          color: "#fff",
        }}
      >
        <div style={{ display: "flex", fontSize: 26, letterSpacing: 4, opacity: 0.6 }}>SFY COACH</div>

        {score != null ? (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 30, opacity: 0.7, marginTop: 28 }}>{heading}</div>
            <div style={{ display: "flex", alignItems: "flex-end", marginTop: 6 }}>
              <div style={{ display: "flex", fontSize: 190, fontWeight: 800, color: LIME, lineHeight: 1 }}>
                {String(score)}
              </div>
              {age != null ? (
                <div style={{ display: "flex", fontSize: 40, opacity: 0.75, marginLeft: 28, marginBottom: 26 }}>
                  {`I'm ${age}`}
                </div>
              ) : null}
            </div>
            {label ? (
              <div style={{ display: "flex", fontSize: 38, fontWeight: 700, marginTop: 10 }}>{label}</div>
            ) : null}
            <div style={{ display: "flex", fontSize: 28, opacity: 0.65, marginTop: 26 }}>
              Five tests. Retested at Week 22.
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 76, fontWeight: 800, marginTop: 24, lineHeight: 1.1 }}>
              {heading}
            </div>
            <div style={{ display: "flex", fontSize: 34, opacity: 0.8, marginTop: 22, lineHeight: 1.35 }}>
              {LINK_PREVIEW_DESCRIPTION}
            </div>
            <div style={{ display: "flex", fontSize: 30, color: GOLD, marginTop: 26 }}>
              Five tests give you a Youthspan score. Retested at Week 22.
            </div>
          </div>
        )}
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
