import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getMetadataBase } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: getMetadataBase(),
  title: "PulseFunnel — Páginas de captación y pruebas A/B",
  description:
    "Crea páginas de captación, ejecuta pruebas A/B y analiza tu embudo de conversión en tiempo real.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
