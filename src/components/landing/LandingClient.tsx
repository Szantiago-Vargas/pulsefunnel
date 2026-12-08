"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getApiErrorMessage } from "@/lib/http";

interface LandingClientProps {
  slug: string;
  ctaText: string;
}

export function LandingClient({ slug, ctaText }: LandingClientProps) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const emailInputRef = useRef<HTMLInputElement>(null);

  async function handleCtaClick(): Promise<void> {
    // Tracking failures must never block the visitor from reaching the form.
    try {
      await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "cta_click",
          slug,
          params: { placement: "hero" },
        }),
        keepalive: true,
      });
    } catch {
      // Intentionally ignored: conversion takes priority over analytics.
    }

    document
      .getElementById("registro")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
    emailInputRef.current?.focus({ preventScroll: true });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);

    const validity = emailInputRef.current?.validity;
    if (validity && (validity.valueMissing || validity.typeMismatch)) {
      // Native validity runs even with noValidate, so keyboard and screen
      // reader users get the same Spanish message as the server returns.
      setError("Ingresa un correo electrónico válido.");
      emailInputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, slug }),
      });
      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        setError(
          getApiErrorMessage(
            data,
            "No pudimos completar tu registro. Inténtalo de nuevo.",
          ),
        );
        return;
      }

      // The API answers 200 with duplicate=true for repeats. Showing the
      // same success message keeps the flow graceful and does not reveal
      // whether the address was already registered.
      setSuccess(true);
      setEmail("");
    } catch {
      setError("No pudimos completar tu registro. Inténtalo de nuevo.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-xl space-y-8">
      <div className="text-center sm:text-left">
        <Button type="button" size="lg" onClick={handleCtaClick} className="w-full sm:w-auto">
          {ctaText}
        </Button>
      </div>

      <form
        id="registro"
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border bg-card p-6 shadow-sm"
        noValidate
        aria-busy={isSubmitting}
      >
        <div className="space-y-2">
          <h2 className="text-lg font-semibold">Déjanos tu correo</h2>
          <p id="email-privacy-hint" className="text-sm text-muted-foreground">
            Tu correo solo se usa en esta demostración; no se enviará ningún
            mensaje.
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">Correo electrónico</Label>
          <Input
            ref={emailInputRef}
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="tu@ejemplo.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={
              error ? "email-error email-privacy-hint" : "email-privacy-hint"
            }
          />
          {error ? (
            <p id="email-error" role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
        </div>

        <div aria-live="polite">
          {isSubmitting ? (
            <p role="status" className="text-sm text-muted-foreground">
              Enviando tu registro…
            </p>
          ) : success ? (
            <p role="status" className="text-sm font-medium text-green-700">
              ¡Gracias! Tu registro fue recibido correctamente.
            </p>
          ) : null}
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Enviando…" : "Quiero registrarme"}
        </Button>
      </form>
    </div>
  );
}
