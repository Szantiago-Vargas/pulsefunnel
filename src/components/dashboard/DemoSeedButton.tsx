"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DatabaseZap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/http";

type SeedStatus = "idle" | "success" | "error";

interface DemoSeedButtonProps {
  isAdmin: boolean;
}

export function DemoSeedButton({ isAdmin }: DemoSeedButtonProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState<SeedStatus>("idle");
  const [message, setMessage] = useState<string | null>(null);

  async function handleSeed(): Promise<void> {
    setIsLoading(true);
    setStatus("idle");
    setMessage(null);
    try {
      const response = await fetch("/api/demo/seed", { method: "POST" });
      const data: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        setStatus("error");
        setMessage(
          getApiErrorMessage(
            data,
            "No se pudieron cargar los datos de ejemplo.",
          ),
        );
        return;
      }
      setStatus("success");
      setMessage("Datos de ejemplo cargados correctamente.");
      router.refresh();
    } catch {
      setStatus("error");
      setMessage("No se pudieron cargar los datos de ejemplo.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant="secondary"
        onClick={handleSeed}
        disabled={isLoading || !isAdmin}
      >
        <DatabaseZap aria-hidden="true" />
        {isLoading ? "Cargando datos…" : "Cargar datos de ejemplo"}
      </Button>
      {!isAdmin ? (
        <p className="text-xs text-muted-foreground">
          Inicia sesión como administrador para usar esta acción.
        </p>
      ) : null}
      {message ? (
        <p
          role={status === "error" ? "alert" : "status"}
          className={
            status === "error"
              ? "text-sm text-destructive"
              : "text-sm font-medium text-green-700"
          }
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
