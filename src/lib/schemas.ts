import { z } from "zod";
import { normalizeUtmValue } from "./utm";

export const campaignSlugSchema = z
  .string({ required_error: "La ruta de la campaña es obligatoria." })
  .trim()
  .toLowerCase()
  .pipe(
    z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
        message:
          "Usa solo letras minúsculas, números y guiones en la ruta.",
      })
      .max(80, { message: "La ruta es demasiado larga." }),
  );

export const campaignStatusSchema = z.enum(["draft", "active", "paused"], {
  message: "El estado de la campaña no es válido.",
});

export const variantKeySchema = z.enum(["A", "B"], {
  message: "La variante debe ser A o B.",
});

export const variantCopySchema = z.object({
  headline: z
    .string({ required_error: "El titular es obligatorio." })
    .trim()
    .min(1, { message: "El titular es obligatorio." })
    .max(200, { message: "El titular es demasiado largo." }),
  subheadline: z
    .string({ required_error: "El subtítulo es obligatorio." })
    .trim()
    .min(1, { message: "El subtítulo es obligatorio." })
    .max(400, { message: "El subtítulo es demasiado largo." }),
  ctaText: z
    .string({ required_error: "El texto del botón es obligatorio." })
    .trim()
    .min(1, { message: "El texto del botón es obligatorio." })
    .max(80, { message: "El texto del botón es demasiado largo." }),
});

export const variantInputSchema = z.object({
  key: variantKeySchema,
  headline: variantCopySchema.shape.headline,
  subheadline: variantCopySchema.shape.subheadline,
  ctaText: variantCopySchema.shape.ctaText,
});

const campaignNameSchema = z
  .string({ required_error: "El nombre de la campaña es obligatorio." })
  .trim()
  .min(1, { message: "El nombre de la campaña es obligatorio." })
  .max(120, { message: "El nombre de la campaña es demasiado largo." });

export const createCampaignSchema = z
  .object({
    name: campaignNameSchema,
    slug: campaignSlugSchema,
    status: campaignStatusSchema.optional(),
    variants: z.array(variantInputSchema).optional(),
    variantA: variantCopySchema.optional(),
    variantB: variantCopySchema.optional(),
  })
  .superRefine((value, ctx) => {
    if (value.variants) {
      const keys = value.variants.map((variant) => variant.key);
      const hasA = keys.includes("A");
      const hasB = keys.includes("B");
      if (!hasA || !hasB || keys.length !== 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["variants"],
          message: "Completa las variantes A y B exactamente una vez.",
        });
      }
      return;
    }
    if (!value.variantA || !value.variantB) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["variants"],
        message: "Completa el contenido de las variantes A y B.",
      });
    }
  });

export const patchCampaignSchema = z
  .object({
    name: campaignNameSchema.optional(),
    slug: campaignSlugSchema.optional(),
    status: campaignStatusSchema.optional(),
    variants: z.array(variantInputSchema).min(1).max(2).optional(),
    variantA: variantCopySchema.optional(),
    variantB: variantCopySchema.optional(),
  })
  .superRefine((value, ctx) => {
    const hasField =
      value.name !== undefined ||
      value.slug !== undefined ||
      value.status !== undefined ||
      value.variants !== undefined ||
      value.variantA !== undefined ||
      value.variantB !== undefined;
    if (!hasField) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Indica al menos un campo para actualizar.",
      });
    }
    if (value.variants) {
      const keys = value.variants.map((variant) => variant.key);
      if (new Set(keys).size !== keys.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["variants"],
          message: "Cada variante debe aparecer una sola vez.",
        });
      }
    }
  });

export type VariantInput = z.infer<typeof variantInputSchema>;
export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;
export type PatchCampaignInput = z.infer<typeof patchCampaignSchema>;

export function normalizeCreateVariants(
  input: Pick<CreateCampaignInput, "variants" | "variantA" | "variantB">,
): VariantInput[] {
  if (input.variants) {
    return [...input.variants].sort((a, b) => a.key.localeCompare(b.key));
  }
  return [
    { key: "A", ...(input.variantA as z.infer<typeof variantCopySchema>) },
    { key: "B", ...(input.variantB as z.infer<typeof variantCopySchema>) },
  ];
}

export function normalizePatchVariants(
  input: Pick<PatchCampaignInput, "variants" | "variantA" | "variantB">,
): VariantInput[] {
  const result: VariantInput[] = [];
  if (input.variants) {
    result.push(...input.variants);
  }
  if (input.variantA) {
    result.push({ key: "A", ...input.variantA });
  }
  if (input.variantB) {
    result.push({ key: "B", ...input.variantB });
  }
  return result.sort((a, b) => a.key.localeCompare(b.key));
}

export const eventPayloadSchema = z.object({
  type: z.enum(["cta_click", "form_submit"], {
    message: "El tipo de evento no es válido.",
  }),
  slug: campaignSlugSchema,
  params: z.record(z.unknown()).optional(),
});

export type EventPayload = z.infer<typeof eventPayloadSchema>;

export const leadPayloadSchema = z.object({
  email: z
    .string({ required_error: "El correo electrónico es obligatorio." })
    .trim()
    .toLowerCase()
    .pipe(
      z
        .string()
        .email({ message: "Ingresa un correo electrónico válido." })
        .max(254, { message: "El correo electrónico es demasiado largo." }),
    ),
  slug: campaignSlugSchema,
});

export type LeadPayload = z.infer<typeof leadPayloadSchema>;

const UTM_VALUE_PATTERN = /^(\(direct\)|\(none\)|[a-z0-9]+(?:-[a-z0-9]+)*)$/;

const utmValueSchema = z
  .string()
  .transform((value) => normalizeUtmValue(value))
  .pipe(
    z
      .string()
      .regex(UTM_VALUE_PATTERN, {
        message: "Usa solo letras, números y guiones.",
      })
      .max(100, { message: "El valor UTM es demasiado largo." }),
  )
  .optional();

const optionalUtmValueSchema = z.union([
  z.literal("").transform(() => undefined),
  utmValueSchema,
]);

export const utmBuilderSchema = z.object({
  slug: campaignSlugSchema,
  utm_source: optionalUtmValueSchema,
  utm_medium: optionalUtmValueSchema,
  utm_campaign: optionalUtmValueSchema,
});

export type UtmBuilderInput = z.infer<typeof utmBuilderSchema>;

export const campaignIdParamSchema = z.object({
  id: z.string().uuid({ message: "El identificador no es válido." }),
});

export const eventTypeFilterSchema = z.enum(
  ["page_view", "cta_click", "form_submit"],
  { message: "El tipo de evento no es válido." },
);

export const eventQuerySchema = z.object({
  campaignId: z
    .string()
    .uuid({ message: "El identificador de la campaña no es válido." })
    .optional(),
  type: eventTypeFilterSchema.optional(),
  limit: z.coerce
    .number({ invalid_type_error: "El límite debe ser un número válido." })
    .int({ message: "El límite debe ser un número entero." })
    .min(1, { message: "El límite debe ser al menos 1." })
    .max(100, { message: "El límite no puede superar 100." })
    .default(30),
});

export type EventQuery = z.infer<typeof eventQuerySchema>;

const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, {
    message: "La fecha debe tener el formato AAAA-MM-DD.",
  })
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return (
      !Number.isNaN(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  }, { message: "La fecha no es válida." });

const optionalDateFilterSchema = z.union([
  z.literal("").transform(() => undefined),
  dateOnlySchema,
]);

const optionalUtmFilterSchema = z.union([
  z.literal("").transform(() => undefined),
  z
    .string()
    .transform((value) => normalizeUtmValue(value))
    .pipe(
      z
        .string()
        .regex(UTM_VALUE_PATTERN, {
          message: "Usa solo letras, números y guiones.",
        })
        .max(100, { message: "El valor UTM es demasiado largo." }),
    ),
]);

const dashboardFilterFields = {
  preset: z
    .enum(["all", "7d", "30d", "custom"], {
      message: "El periodo seleccionado no es válido.",
    })
    .default("all"),
  from: optionalDateFilterSchema.optional(),
  to: optionalDateFilterSchema.optional(),
  sample: z
    .enum(["sample", "real", "all"], {
      message: "El tipo de datos no es válido.",
    })
    .default("all"),
  utm_source: optionalUtmFilterSchema.optional(),
  utm_medium: optionalUtmFilterSchema.optional(),
  utm_campaign: optionalUtmFilterSchema.optional(),
};

interface DateRangeFields {
  from?: string;
  to?: string;
}

function refineDateRange(
  value: DateRangeFields,
  ctx: z.RefinementCtx,
): void {
  if (value.from && value.to && value.from > value.to) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["to"],
      message: "La fecha Hasta debe ser igual o posterior a Desde.",
    });
  }
}

export const dashboardFiltersSchema = z
  .object(dashboardFilterFields)
  .superRefine(refineDateRange);

export type DashboardFilters = z.infer<typeof dashboardFiltersSchema>;

export const exportQuerySchema = z
  .object({
    ...dashboardFilterFields,
    campaignId: z
      .string({
        required_error: "La campaña es obligatoria para exportar.",
      })
      .uuid({ message: "El identificador de la campaña no es válido." }),
    type: z.enum(["leads", "events"], {
      message: "El tipo de exportación no es válido.",
    }),
  })
  .superRefine(refineDateRange);

export type ExportQuery = z.infer<typeof exportQuerySchema>;

export const adminLoginSchema = z.object({
  password: z
    .string({ required_error: "La contraseña es obligatoria." })
    .min(1, { message: "La contraseña es obligatoria." }),
});

export type AdminLoginInput = z.infer<typeof adminLoginSchema>;
