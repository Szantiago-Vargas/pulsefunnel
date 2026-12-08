import { eq } from "drizzle-orm";
import { getDb } from "./index";
import { campaigns, variants } from "./schema";

try {
  // The seed script runs outside Next.js, so it must load the local env file
  // explicitly when DATABASE_URL was not injected by the shell or platform.
  process.loadEnvFile(".env.local");
} catch {
  // A missing local env file is fine when the environment already provides
  // DATABASE_URL, for example on Vercel.
}

async function seed(): Promise<void> {
  const db = getDb();

  const existing = await db
    .select({ id: campaigns.id })
    .from(campaigns)
    .where(eq(campaigns.slug, "ejemplo"))
    .limit(1);

  if (existing.length > 0) {
    console.log("Example campaign already exists; nothing to seed.");
    return;
  }

  await db.transaction(async (tx) => {
    const [campaign] = await tx
      .insert(campaigns)
      .values({
        name: "Campaña de ejemplo",
        slug: "ejemplo",
        status: "active",
      })
      .returning({ id: campaigns.id });

    if (!campaign) {
      throw new Error("Failed to create the example campaign.");
    }

    await tx.insert(variants).values([
      {
        campaignId: campaign.id,
        key: "A",
        headline: "Empieza hoy a captar más clientes",
        subheadline:
          "Crea tu cuenta y recibe una propuesta personalizada en minutos.",
        ctaText: "Quiero empezar",
      },
      {
        campaignId: campaign.id,
        key: "B",
        headline: "Más clientes, sin complicaciones",
        subheadline:
          "Déjanos tu correo y un especialista te contactará hoy mismo.",
        ctaText: "Solicitar información",
      },
    ]);
  });

  console.log("Seeded the example campaign with slug 'ejemplo'.");
}

seed()
  .then(async () => {
    process.exit(0);
  })
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
