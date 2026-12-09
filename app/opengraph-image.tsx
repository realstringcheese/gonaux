import { ImageResponse } from "next/og";

export const alt = "gonaux — Underground Music Community";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#09090b",
          color: "#ffffff",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: -80,
            left: 180,
            width: 360,
            height: 360,
            borderRadius: 999,
            background: "rgba(251, 113, 133, 0.22)",
            filter: "blur(90px)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: -80,
            right: 180,
            width: 360,
            height: 360,
            borderRadius: 999,
            background: "rgba(56, 189, 248, 0.22)",
            filter: "blur(90px)",
          }}
        />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 18,
            padding: "48px 64px",
            borderRadius: 28,
            border: "1px solid rgba(255,255,255,0.12)",
            backgroundColor: "rgba(20, 20, 24, 0.9)",
          }}
        >
          <div style={{ fontSize: 78, fontWeight: 800, letterSpacing: "-0.04em" }}>
            gonaux
          </div>
          <div style={{ fontSize: 26, color: "#a1a1aa", textAlign: "center" }}>
            Local Files Vault • Drop Polls • Fan Music • Live Chat
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}