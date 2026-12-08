import { ImageResponse } from "next/og";

export const alt = "PulseFunnel — Páginas de captación y pruebas A/B";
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
          padding: "72px",
          backgroundColor: "#2563eb",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 28, fontWeight: 700, opacity: 0.85 }}>
          PulseFunnel
        </div>
        <div
          style={{
            marginTop: 20,
            fontSize: 64,
            fontWeight: 800,
            lineHeight: 1.08,
          }}
        >
          Páginas de captación y pruebas A/B
        </div>
        <div style={{ marginTop: 24, fontSize: 30, opacity: 0.9 }}>
          Compara variantes y descubre cuál convierte más.
        </div>
      </div>
    ),
    size,
  );
}
