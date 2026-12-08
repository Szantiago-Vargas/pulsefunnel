import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-3xl font-bold tracking-tight">Página no encontrada</h1>
      <p className="max-w-md text-muted-foreground">
        La página que buscas no existe o ya no está disponible.
      </p>
      <Button asChild>
        <Link href="/dashboard">Volver al panel de control</Link>
      </Button>
    </main>
  );
}
