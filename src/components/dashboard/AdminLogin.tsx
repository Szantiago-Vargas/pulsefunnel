"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LogIn, LogOut, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getApiErrorMessage } from "@/lib/http";

interface AdminLoginProps {
  isAdmin: boolean;
}

export function AdminLogin({ isAdmin }: AdminLoginProps) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleLogin(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        setError(
          getApiErrorMessage(data, "No se pudo iniciar sesión."),
        );
        return;
      }
      setPassword("");
      router.refresh();
    } catch {
      setError("No se pudo iniciar sesión. Inténtalo de nuevo.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleLogout(): Promise<void> {
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } catch {
      // The cookie is cleared on the next successful request regardless.
    }
    router.refresh();
  }

  if (isAdmin) {
    return (
      <div className="flex items-center gap-2">
        <span className="flex items-center gap-1.5 text-sm font-medium text-green-700">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          Sesión de administrador activa
        </span>
        <Button type="button" variant="outline" size="sm" onClick={handleLogout}>
          <LogOut aria-hidden="true" />
          Cerrar sesión
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleLogin}
      className="flex items-end gap-2"
      aria-label="Acceso de administrador"
    >
      <div className="space-y-1.5">
        <Label htmlFor="admin-password">Contraseña de administrador</Label>
        <Input
          id="admin-password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "admin-password-error" : undefined}
          className="w-48"
        />
      </div>
      <Button type="submit" size="sm" disabled={isSubmitting}>
        <LogIn aria-hidden="true" />
        {isSubmitting ? "Entrando…" : "Iniciar sesión"}
      </Button>
      {error ? (
        <span id="admin-password-error" role="alert" className="text-sm text-destructive">
          {error}
        </span>
      ) : null}
    </form>
  );
}
