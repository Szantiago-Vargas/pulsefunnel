"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Save } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { CampaignData, CampaignStatus, VariantKey } from "@/lib/campaigns";
import { getApiErrorMessage } from "@/lib/http";
import {
  createCampaignSchema,
  type VariantInput,
} from "@/lib/schemas";

const STATUS_LABELS: Record<CampaignStatus, string> = {
  draft: "Borrador",
  active: "Activa",
  paused: "Pausada",
};

const STATUS_VALUES: CampaignStatus[] = ["draft", "active", "paused"];

interface VariantCopy {
  headline: string;
  subheadline: string;
  ctaText: string;
}

type VariantCopyByKey = Record<VariantKey, VariantCopy>;

const EMPTY_COPY: VariantCopy = { headline: "", subheadline: "", ctaText: "" };

function isCampaignData(value: unknown): value is CampaignData {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof (value as { id: unknown }).id === "string" &&
    "slug" in value &&
    typeof (value as { slug: unknown }).slug === "string" &&
    "variants" in value &&
    Array.isArray((value as { variants: unknown }).variants)
  );
}

function copyFromCampaign(campaign: CampaignData): VariantCopyByKey {
  const variantA =
    campaign.variants.find((variant) => variant.key === "A") ?? EMPTY_COPY;
  const variantB =
    campaign.variants.find((variant) => variant.key === "B") ?? EMPTY_COPY;
  return {
    A: {
      headline: variantA.headline,
      subheadline: variantA.subheadline,
      ctaText: variantA.ctaText,
    },
    B: {
      headline: variantB.headline,
      subheadline: variantB.subheadline,
      ctaText: variantB.ctaText,
    },
  };
}

interface PatchPayload {
  status?: CampaignStatus;
  variants?: VariantInput[];
}

async function patchCampaign(
  id: string,
  payload: PatchPayload,
): Promise<CampaignData> {
  const response = await fetch(`/api/campaigns/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      getApiErrorMessage(data, "No se pudo actualizar la campaña."),
    );
  }
  if (
    typeof data === "object" &&
    data !== null &&
    "campaign" in data &&
    isCampaignData((data as { campaign: unknown }).campaign)
  ) {
    return (data as { campaign: CampaignData }).campaign;
  }
  throw new Error("No se pudo actualizar la campaña.");
}

interface CampaignCardProps {
  campaign: CampaignData;
  onUpdated: (campaign: CampaignData) => void;
  isAdmin: boolean;
}

function CampaignCard({ campaign, onUpdated, isAdmin }: CampaignCardProps) {
  const router = useRouter();
  const [copy, setCopy] = useState<VariantCopyByKey>(() =>
    copyFromCampaign(campaign),
  );
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  async function handleStatusChange(value: string): Promise<void> {
    if (!STATUS_VALUES.includes(value as CampaignStatus)) {
      return;
    }
    const status = value as CampaignStatus;
    setError(null);
    setSaved(false);
    try {
      const updated = await patchCampaign(campaign.id, { status });
      onUpdated(updated);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "No se pudo cambiar el estado de la campaña.",
      );
    }
  }

  async function handleSaveVariants(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    setSaved(false);
    setIsSaving(true);
    try {
      const updated = await patchCampaign(campaign.id, {
        variants: [
          { key: "A", ...copy.A },
          { key: "B", ...copy.B },
        ],
      });
      onUpdated(updated);
      setCopy(copyFromCampaign(updated));
      setSaved(true);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "No se pudieron guardar los textos de las variantes.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  function updateCopy(
    key: VariantKey,
    field: keyof VariantCopy,
    value: string,
  ): void {
    setCopy((previous) => ({
      ...previous,
      [key]: { ...previous[key], [field]: value },
    }));
  }

  return (
    <Card>
      <CardHeader className="gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-lg">{campaign.name}</CardTitle>
          <span className="flex items-center gap-2">
            {campaign.isSample ? (
              <Badge variant="outline">Datos de ejemplo</Badge>
            ) : null}
          <Badge
            variant={
              campaign.status === "active"
                ? "default"
                : campaign.status === "paused"
                  ? "secondary"
                  : "outline"
            }
          >
            {STATUS_LABELS[campaign.status]}
          </Badge>
          </span>
        </div>
        <CardDescription>
          Ruta pública: /c/{campaign.slug}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full max-w-xs space-y-2">
            <Label htmlFor={`status-${campaign.id}`}>Estado</Label>
            <Select value={campaign.status} onValueChange={handleStatusChange} disabled={!isAdmin}>
              <SelectTrigger id={`status-${campaign.id}`}>
                <SelectValue placeholder="Elige un estado" />
              </SelectTrigger>
              <SelectContent>
                {STATUS_VALUES.map((status) => (
                  <SelectItem key={status} value={status}>
                    {STATUS_LABELS[status]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button asChild variant="outline">
            <a href={`/c/${campaign.slug}`} target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden="true" />
              Abrir página
            </a>
          </Button>
        </div>

        <form onSubmit={handleSaveVariants} className="space-y-4" noValidate>
          {(["A", "B"] as VariantKey[]).map((key) => (
            <fieldset
              key={key}
              className="space-y-3 rounded-lg border p-4"
            >
              <legend className="px-1 text-sm font-semibold">
                Variante {key}
              </legend>
              <div className="space-y-2">
                <Label htmlFor={`headline-${campaign.id}-${key}`}>
                  Titular
                </Label>
                <Input
                  id={`headline-${campaign.id}-${key}`}
                  value={copy[key].headline}
                  onChange={(event) =>
                    updateCopy(key, "headline", event.target.value)
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`subheadline-${campaign.id}-${key}`}>
                  Subtítulo
                </Label>
                <Input
                  id={`subheadline-${campaign.id}-${key}`}
                  value={copy[key].subheadline}
                  onChange={(event) =>
                    updateCopy(key, "subheadline", event.target.value)
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`cta-${campaign.id}-${key}`}>
                  Texto del botón
                </Label>
                <Input
                  id={`cta-${campaign.id}-${key}`}
                  value={copy[key].ctaText}
                  onChange={(event) =>
                    updateCopy(key, "ctaText", event.target.value)
                  }
                  required
                />
              </div>
            </fieldset>
          ))}

          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          {saved ? (
            <p role="status" className="text-sm font-medium text-green-700">
              Cambios guardados correctamente.
            </p>
          ) : null}

          <Button type="submit" disabled={isSaving || !isAdmin} variant="secondary">
            <Save aria-hidden="true" />
            {isSaving ? "Guardando…" : "Guardar textos"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

interface CampaignManagerProps {
  initialCampaigns: CampaignData[];
  isAdmin: boolean;
}

export function CampaignManager({
  initialCampaigns,
  isAdmin,
}: CampaignManagerProps) {
  const router = useRouter();
  const [campaigns, setCampaigns] = useState<CampaignData[]>(initialCampaigns);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [status, setStatus] = useState<CampaignStatus>("draft");
  const [copy, setCopy] = useState<VariantCopyByKey>({
    A: { ...EMPTY_COPY },
    B: { ...EMPTY_COPY },
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  function updateCampaign(updated: CampaignData): void {
    setCampaigns((previous) =>
      previous.map((item) => (item.id === updated.id ? updated : item)),
    );
  }

  function updateCopy(
    key: VariantKey,
    field: keyof VariantCopy,
    value: string,
  ): void {
    setCopy((previous) => ({
      ...previous,
      [key]: { ...previous[key], [field]: value },
    }));
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setFormError(null);

    const payload = {
      name,
      slug,
      status,
      variants: [
        { key: "A" as VariantKey, ...copy.A },
        { key: "B" as VariantKey, ...copy.B },
      ],
    };
    const parsed = createCampaignSchema.safeParse(payload);
    if (!parsed.success) {
      const errors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const path = issue.path.join(".");
        if (!(path in errors)) {
          errors[path] = issue.message;
        }
      }
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    setIsCreating(true);
    try {
      const response = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        setFormError(
          getApiErrorMessage(data, "No se pudo crear la campaña."),
        );
        return;
      }
      if (
        typeof data === "object" &&
        data !== null &&
        "campaign" in data &&
        isCampaignData((data as { campaign: unknown }).campaign)
      ) {
        const created = (data as { campaign: CampaignData }).campaign;
        setCampaigns((previous) => [created, ...previous]);
        setName("");
        setSlug("");
        setStatus("draft");
        setCopy({ A: { ...EMPTY_COPY }, B: { ...EMPTY_COPY } });
        router.refresh();
      } else {
        setFormError("No se pudo crear la campaña.");
      }
    } catch {
      setFormError("No se pudo crear la campaña. Inténtalo de nuevo.");
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      {!isAdmin ? (
        <p
          role="status"
          className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          Estás viendo las campañas en modo de solo lectura. Inicia sesión como
          administrador para crear o editar campañas.
        </p>
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>Crear campaña</CardTitle>
          <CardDescription>
            Define el contenido de las variantes A y B. Podrás cambiar su
            estado en cualquier momento.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-5" noValidate>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="campaign-name">Nombre de la campaña</Label>
                <Input
                  id="campaign-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Oferta de lanzamiento"
                  required
                />
                {fieldErrors.name ? (
                  <p className="text-sm text-destructive">{fieldErrors.name}</p>
                ) : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="campaign-slug">Ruta (slug)</Label>
                <Input
                  id="campaign-slug"
                  value={slug}
                  onChange={(event) => setSlug(event.target.value)}
                  placeholder="oferta-lanzamiento"
                  required
                />
                {fieldErrors.slug ? (
                  <p className="text-sm text-destructive">{fieldErrors.slug}</p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Solo minúsculas, números y guiones.
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="campaign-status">Estado inicial</Label>
                <Select
                  value={status}
                  onValueChange={(value) => {
                    if (STATUS_VALUES.includes(value as CampaignStatus)) {
                      setStatus(value as CampaignStatus);
                    }
                  }}
                >
                  <SelectTrigger id="campaign-status">
                    <SelectValue placeholder="Elige un estado" />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_VALUES.map((value) => (
                      <SelectItem key={value} value={value}>
                        {STATUS_LABELS[value]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              {(["A", "B"] as VariantKey[]).map((key) => (
                <fieldset key={key} className="space-y-3 rounded-lg border p-4">
                  <legend className="px-1 text-sm font-semibold">
                    Variante {key}
                  </legend>
                  <div className="space-y-2">
                    <Label htmlFor={`new-headline-${key}`}>Titular</Label>
                    <Input
                      id={`new-headline-${key}`}
                      value={copy[key].headline}
                      onChange={(event) =>
                        updateCopy(key, "headline", event.target.value)
                      }
                      placeholder="Tu propuesta de valor en una frase"
                      required
                    />
                    {fieldErrors[`variants.${key === "A" ? 0 : 1}.headline`] ? (
                      <p className="text-sm text-destructive">
                        {
                          fieldErrors[
                            `variants.${key === "A" ? 0 : 1}.headline`
                          ]
                        }
                      </p>
                    ) : null}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`new-subheadline-${key}`}>Subtítulo</Label>
                    <Input
                      id={`new-subheadline-${key}`}
                      value={copy[key].subheadline}
                      onChange={(event) =>
                        updateCopy(key, "subheadline", event.target.value)
                      }
                      placeholder="Un beneficio concreto para tu visitante"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`new-cta-${key}`}>Texto del botón</Label>
                    <Input
                      id={`new-cta-${key}`}
                      value={copy[key].ctaText}
                      onChange={(event) =>
                        updateCopy(key, "ctaText", event.target.value)
                      }
                      placeholder="Quiero empezar"
                      required
                    />
                  </div>
                </fieldset>
              ))}
            </div>

            {fieldErrors.variants ? (
              <p role="alert" className="text-sm text-destructive">
                {fieldErrors.variants}
              </p>
            ) : null}
            {formError ? (
              <p role="alert" className="text-sm text-destructive">
                {formError}
              </p>
            ) : null}

            <Button type="submit" disabled={isCreating || !isAdmin} size="lg">
              {isCreating ? "Creando campaña…" : "Crear campaña"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <h3 className="text-lg font-semibold">Mis campañas</h3>
        {campaigns.length === 0 ? (
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">
                Aún no hay campañas. Crea la primera con el formulario
                anterior.
              </p>
            </CardContent>
          </Card>
        ) : (
          campaigns.map((campaign) => (
            <CampaignCard
              key={campaign.id}
              campaign={campaign}
              onUpdated={updateCampaign}
              isAdmin={isAdmin}
            />
          ))
        )}
      </div>
    </div>
  );
}
