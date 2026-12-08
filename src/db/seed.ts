import { seedDemoData } from "./demo-seed";

try {
  // The seed script runs outside Next.js, so it must load the local env file
  // explicitly when DATABASE_URL was not injected by the shell or platform.
  process.loadEnvFile(".env.local");
} catch {
  // A missing local env file is fine when the environment already provides
  // DATABASE_URL, for example on Vercel.
}

async function seed(): Promise<void> {
  const result = await seedDemoData();
  console.log(
    `Seeded ${result.campaigns} demo campaigns with ${result.visitors} visitors, ${result.leads} leads, and ${result.events} events.`,
  );
}

seed()
  .then(() => {
    process.exit(0);
  })
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
