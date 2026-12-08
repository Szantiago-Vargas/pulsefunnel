"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DatabaseZap, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/http";

type ActionStatus = "idle" | "success" | "error";
type DemoAction = "seed" | "reset";

interface DemoSeedButtonProps {
  isAdmin: boolean;
}

export function DemoSeedButton({ isAdmin }: DemoSeedButtonProps) {
  const router = useRouter();
  const [activeAction, setActiveAction] = useState<DemoAction | null>(null);
  const [status, setStatus] = useState<ActionStatus>("idle");
  const [message, setMessage] = useState<string | null>(null);

  async function runAction(action: DemoAction): Promise<void> {
    setActiveAction(action);
    setStatus("idle");
    setMessage(null);
    const isReset = action === "reset";
    try {
      const response = await fetch(
        isReset ? "/api/demo/reset" : "/api/demo/seed",
        { method: "POST" },
      );
      const data: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        setStatus("error");
        setMessage(
          getApiErrorMessage(
            data,
            isReset
              ? "No se pudieron restablecer los datos de ejemplo."
              : "No se pudieron cargar los datos de ejemplo.",
          ),
        );
        return;
      }
      setStatus("success");
      setMessage(
        isReset
          ? "Datos de ejemplo restablecidos correctamente."
          : "Datos de ejemplo cargados correctamente.",
      );
      router.refresh();
    } catch {
      setStatus("error");
      setMessage(
        isReset
          ? "No se pudieron restablecer los datos de ejemplo."
          : "No se pudieron cargar los datos de ejemplo.",
      );
    } finally {
      setActiveAction(null);
    }
  }

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          onClick={() => void runAction("seed")}
          disabled={activeAction !== null || !isAdmin}
        >
          <DatabaseZap aria-hidden="true" />
          {activeAction === "seed"
            ? "Cargando datos…"
            : "Cargar datos de ejemplo"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => void runAction("reset")}
          disabled={activeAction !== null || !isAdmin}
        >
          <Trash2 aria-hidden="true" />
          {activeAction === "reset"
            ? "Restableciendo…"
            : "Restablecer datos de ejemplo"}
        </Button>
      </div>
      {!isAdmin ? (
        <p className="text-xs text-muted-foreground">
          Inicia sesión como administrador para usar estas acciones.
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
