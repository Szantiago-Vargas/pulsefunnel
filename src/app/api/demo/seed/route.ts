import { NextResponse } from "next/server";
import { seedDemoData } from "@/db/demo-seed";
import { isAdminRequest } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<NextResponse> {
  if (!isAdminRequest(request)) {
    return NextResponse.json(
      { error: "Debes iniciar sesión como administrador para cargar datos de ejemplo." },
      { status: 401 },
    );
  }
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
