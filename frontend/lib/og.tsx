import { ImageResponse } from "next/og";

export function renderEditorialOG({
  eyebrow,
  title,
  subtitle,
  meta,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  meta?: string;
}) {
  const safeTitle = (title || "PayTrizz Research").slice(0, 110);
  const safeSubtitle = (subtitle || "Open-weight AI models, applied engineering, and research notes.").slice(0, 160);

  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#1D2023",
          color: "#FFFFFF",
          padding: "64px 72px",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "8px",
                backgroundColor: "#FCCF00",
                display: "flex",
              }}
            />
            <span style={{ fontSize: "26px", fontWeight: 700, letterSpacing: "-0.02em" }}>
              PayTrizz Research
            </span>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              border: "1px solid rgba(252,207,0,0.45)",
              borderRadius: "999px",
              padding: "8px 18px",
              fontSize: "16px",
              color: "#FCCF00",
              textTransform: "uppercase",
              letterSpacing: "0.12em",
            }}
          >
            {eyebrow}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "1020px" }}>
          <div
            style={{
              fontSize: safeTitle.length > 52 ? "54px" : "68px",
              fontWeight: 700,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              color: "#FFFFFF",
            }}
          >
            {safeTitle}
          </div>
          {safeSubtitle ? (
            <div
              style={{
                fontSize: "24px",
                lineHeight: 1.4,
                color: "rgba(255,255,255,0.72)",
              }}
            >
              {safeSubtitle}
            </div>
          ) : null}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.14)",
            paddingTop: "24px",
          }}
        >
          <span style={{ fontSize: "18px", color: "rgba(255,255,255,0.58)" }}>
            {meta || "paytrizz.com"}
          </span>
          <div
            style={{
              width: "120px",
              height: "6px",
              backgroundColor: "#FCCF00",
              borderRadius: "999px",
              display: "flex",
            }}
          />
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
      },
    }
  );
}
