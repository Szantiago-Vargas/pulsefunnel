import { NextResponse } from "next/server";
import { seedDemoData } from "@/db/demo-seed";

export const dynamic = "force-dynamic";

export async function POST(): Promise<NextResponse> {
  try {
    const result = await seedDemoData();
    return NextResponse.json({ ok: true, ...result });
  } catch {
    return NextResponse.json(
      { error: "No se pudieron cargar los datos de ejemplo." },
      { status: 500 },
    );
  }
}
