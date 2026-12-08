"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Copy } from "lucide-react";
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
import { utmBuilderSchema } from "@/lib/schemas";
import { buildCampaignUrl } from "@/lib/utm";

interface UtmBuilderCampaign {
  id: string;
  name: string;
  slug: string;
}

interface UtmBuilderProps {
  campaigns: UtmBuilderCampaign[];
}

export function UtmBuilder({ campaigns }: UtmBuilderProps) {
  const [slug, setSlug] = useState(campaigns[0]?.slug ?? "");
  const [source, setSource] = useState("");
  const [medium, setMedium] = useState("");
  const [campaign, setCampaign] = useState("");
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const parsed = useMemo(
    () =>
      utmBuilderSchema.safeParse({
        slug,
        utm_source: source,
        utm_medium: medium,
        utm_campaign: campaign,
      }),
    [slug, source, medium, campaign],
  );

  const fieldErrors = useMemo(() => {
    const errors: Record<string, string> = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const path = issue.path.join(".");
        if (!(path in errors)) {
          errors[path] = issue.message;
        }
      }
    }
    return errors;
  }, [parsed]);

  const url = useMemo(() => {
    if (!parsed.success || !origin) {
      return "";
    }
    return buildCampaignUrl(origin, parsed.data.slug, {
      source: parsed.data.utm_source,
      medium: parsed.data.utm_medium,
      campaign: parsed.data.utm_campaign,
    });
  }, [parsed, origin]);

  async function handleCopy(): Promise<void> {
    if (!url) {
      return;
    }
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyError("No se pudo copiar el enlace. Cópialo manualmente.");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Constructor UTM</CardTitle>
        <CardDescription>
          Genera un enlace listo para compartir con seguimiento de campaña.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {campaigns.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Primero crea una campaña para poder generar su enlace con
            seguimiento.
          </p>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-2">
                <Label htmlFor="utm-campaign-select">Campaña</Label>
                <Select value={slug} onValueChange={setSlug}>
                  <SelectTrigger id="utm-campaign-select">
                    <SelectValue placeholder="Elige una campaña" />
                  </SelectTrigger>
                  <SelectContent>
                    {campaigns.map((item) => (
                      <SelectItem key={item.id} value={item.slug}>
                        {item.name} ({item.slug})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldErrors.slug ? (
                  <p className="text-sm text-destructive">{fieldErrors.slug}</p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="utm-source">Origen (utm_source)</Label>
                <Input
                  id="utm-source"
                  value={source}
                  onChange={(event) => setSource(event.target.value)}
                  placeholder="google"
                  autoComplete="off"
                />
                {fieldErrors.utm_source ? (
                  <p className="text-sm text-destructive">
                    {fieldErrors.utm_source}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="utm-medium">Medio (utm_medium)</Label>
                <Input
                  id="utm-medium"
                  value={medium}
                  onChange={(event) => setMedium(event.target.value)}
                  placeholder="cpc"
                  autoComplete="off"
                />
                {fieldErrors.utm_medium ? (
                  <p className="text-sm text-destructive">
                    {fieldErrors.utm_medium}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="utm-campaign-value">Campaña UTM (utm_campaign)</Label>
                <Input
                  id="utm-campaign-value"
                  value={campaign}
                  onChange={(event) => setCampaign(event.target.value)}
                  placeholder="oferta-verano"
                  autoComplete="off"
                />
                {fieldErrors.utm_campaign ? (
                  <p className="text-sm text-destructive">
                    {fieldErrors.utm_campaign}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="utm-result">Enlace generado</Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="utm-result"
                  value={url}
                  readOnly
                  aria-live="polite"
                  placeholder="Completa los campos para ver el enlace aquí"
                  className="font-mono text-xs sm:text-sm"
                />
                <Button
                  type="button"
                  onClick={handleCopy}
                  disabled={!url}
                  className="shrink-0"
                >
                  {copied ? (
                    <Check aria-hidden="true" />
                  ) : (
                    <Copy aria-hidden="true" />
                  )}
                  {copied ? "Copiado" : "Copiar enlace"}
                </Button>
              </div>
              {copyError ? (
                <p role="alert" className="text-sm text-destructive">
                  {copyError}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Los valores se guardan en minúsculas y sin espacios. La
                  primera visita registrará el origen de la atribución.
                </p>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
