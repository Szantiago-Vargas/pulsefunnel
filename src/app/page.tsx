import Link from "next/link";
import type { Metadata } from "next";
import { BarChart3, Link2, MousePointerClick, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSiteUrl } from "@/lib/site";

const PAGE_TITLE = "PulseFunnel — Páginas de captación y pruebas A/B";
const PAGE_DESCRIPTION =
  "Crea páginas de captación, ejecuta pruebas A/B y analiza tu embudo de conversión en tiempo real.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    type: "website",
    url: "/",
    siteName: "PulseFunnel",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "PulseFunnel — Páginas de captación y pruebas A/B",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    images: ["/opengraph-image"],
  },
};

function jsonLdString(data: unknown): string {
  // Escaping "<" prevents campaign copy from ever closing the script tag.
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

const features = [
  {
    icon: Sparkles,
    title: "Páginas listas para convertir",
    description:
      "Crea variantes A y B con titulares, subtítulos y botones a tu medida.",
  },
  {
    icon: MousePointerClick,
    title: "Pruebas A/B automáticas",
    description:
      "Cada visitante recibe una variante al azar y queda registrado sin fricción.",
  },
  {
    icon: Link2,
    title: "Seguimiento con UTM",
    description:
      "Genera enlaces con utm_source, utm_medium y utm_campaign en un solo clic.",
  },
  {
    icon: BarChart3,
    title: "Embudo siempre visible",
    description:
      "Consulta visitas, clics y registros por variante para decidir con datos.",
  },
];

export default function HomePage() {
  const siteUrl = getSiteUrl();
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: PAGE_TITLE,
      description: PAGE_DESCRIPTION,
      url: `${siteUrl}/`,
    },
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "PulseFunnel",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      description: PAGE_DESCRIPTION,
      url: `${siteUrl}/`,
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
    },
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }}
      />
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 py-10 sm:px-6 lg:px-8">
      <header className="flex items-center justify-between gap-4">
        <p className="text-lg font-bold tracking-tight">PulseFunnel</p>
        <Button asChild>
          <Link href="/dashboard">Ir al panel de control</Link>
        </Button>
      </header>

      <section className="py-16 text-center sm:py-24">
        <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
          Convierte más visitas en clientes
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">
          Crea páginas de captación, prueba dos versiones con visitantes reales
          y descubre cuál convierte mejor con datos claros.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button asChild size="lg">
            <Link href="/dashboard">Crear mi primera campaña</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/c/lanzamiento-saas">Ver una página de ejemplo</Link>
          </Button>
        </div>
      </section>

      <section
        aria-label="Características principales"
        className="grid gap-4 pb-16 sm:grid-cols-2 lg:grid-cols-4"
      >
        {features.map((feature) => (
          <Card key={feature.title}>
            <CardHeader>
              <feature.icon className="mb-2 h-6 w-6 text-primary" aria-hidden="true" />
              <CardTitle className="text-base">{feature.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{feature.description}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <footer className="mt-auto border-t pt-6 text-center text-sm text-muted-foreground">
        PulseFunnel — Captación, pruebas A/B y analítica de conversión.
      </footer>
    </main>
    </>
  );
}
