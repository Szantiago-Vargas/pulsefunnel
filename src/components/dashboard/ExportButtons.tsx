"use client";

import { useState } from "react";
import { FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface ExportButtonsCampaign {
  id: string;
  name: string;
  slug: string;
}

interface ExportButtonsProps {
  campaigns: ExportButtonsCampaign[];
  filterSuffix?: string;
  isAdmin: boolean;
}

export function ExportButtons({
  campaigns,
  filterSuffix = "",
  isAdmin,
}: ExportButtonsProps) {
  const [campaignId, setCampaignId] = useState(campaigns[0]?.id ?? "");
  const hasCampaign = campaigns.length > 0 && campaignId.length > 0;

  const leadsHref = hasCampaign
    ? `/api/export?type=leads&campaignId=${encodeURIComponent(campaignId)}${filterSuffix}`
    : "#";
  const eventsHref = hasCampaign
    ? `/api/export?type=events&campaignId=${encodeURIComponent(campaignId)}${filterSuffix}`
    : "#";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Exportar datos</CardTitle>
        <CardDescription>
          Descarga los registros de una campaña en formato CSV.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {campaigns.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Crea una campaña para poder exportar sus datos.
          </p>
        ) : (
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-full max-w-xs space-y-2">
              <Label htmlFor="export-campaign">Campaña</Label>
              <Select value={campaignId} onValueChange={setCampaignId}>
                <SelectTrigger id="export-campaign">
                  <SelectValue placeholder="Elige una campaña" />
                </SelectTrigger>
                <SelectContent>
                  {campaigns.map((campaign) => (
                    <SelectItem key={campaign.id} value={campaign.id}>
                      {campaign.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {hasCampaign && isAdmin ? (
              <>
                <Button asChild variant="outline">
                  <a href={leadsHref} download>
                    <FileDown aria-hidden="true" />
                    Exportar Leads (CSV)
                  </a>
                </Button>
                <Button asChild variant="outline">
                  <a href={eventsHref} download>
                    <FileDown aria-hidden="true" />
                    Exportar Eventos (CSV)
                  </a>
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" disabled>
                  <FileDown aria-hidden="true" />
                  Exportar Leads (CSV)
                </Button>
                <Button variant="outline" disabled>
                  <FileDown aria-hidden="true" />
                  Exportar Eventos (CSV)
                </Button>
              </>
            )}
            {!isAdmin ? (
              <p className="w-full text-xs text-muted-foreground">
                Inicia sesión como administrador para exportar correos y
                eventos.
              </p>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
