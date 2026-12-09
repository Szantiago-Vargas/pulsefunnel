import { readFile } from "node:fs/promises";
import { expect, test, type APIRequestContext } from "@playwright/test";

const runSuffix = Date.now().toString(36);
const slug = `e2e-${runSuffix}`;
const campaignName = "Campaña E2E verificación";
const leadEmail = `e2e-${runSuffix}@ejemplo.com`;

const variantCopy = {
  A: {
    headline: "Titular E2E A",
    subheadline: "Subtítulo E2E A",
    ctaText: "Empezar ahora E2E",
  },
  B: {
    headline: "Titular E2E B",
    subheadline: "Subtítulo E2E B",
    ctaText: "Probar ahora E2E",
  },
} as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function fetchCampaignId(
  request: APIRequestContext,
): Promise<string> {
  const response = await request.get("/api/campaigns");
  expect(response.ok()).toBe(true);
  const data: unknown = await response.json();
  if (!isRecord(data) || !Array.isArray(data.campaigns)) {
    throw new Error("Campaign list response has an unexpected shape.");
  }
  const campaign = data.campaigns.find(
    (entry: unknown) => isRecord(entry) && entry.slug === slug,
  );
  if (!isRecord(campaign) || typeof campaign.id !== "string") {
    throw new Error("The E2E campaign was not returned by the API.");
  }
  return campaign.id;
}

async function fetchCampaignStatus(
  request: APIRequestContext,
): Promise<string> {
  const response = await request.get("/api/campaigns");
  const data: unknown = await response.json();
  if (!isRecord(data) || !Array.isArray(data.campaigns)) {
    return "";
  }
  const campaign = data.campaigns.find(
    (entry: unknown) => isRecord(entry) && entry.slug === slug,
  );
  return isRecord(campaign) && typeof campaign.status === "string"
    ? campaign.status
    : "";
}

async function countEventsByType(
  request: APIRequestContext,
  campaignId: string,
  type: string,
): Promise<number> {
  const response = await request.get(
    `/api/events?campaignId=${campaignId}&limit=100&type=${type}`,
  );
  expect(response.ok()).toBe(true);
  const data: unknown = await response.json();
  if (!isRecord(data) || !Array.isArray(data.events)) {
    throw new Error("Events response has an unexpected shape.");
  }
  return data.events.filter(
    (entry: unknown) => isRecord(entry) && entry.type === type,
  ).length;
}

test.describe("complete funnel", () => {
  test("creates a campaign, converts a visitor once, and reports filtered analytics", async ({
    page,
  }) => {
    let landingPath = "";

    await test.step("marketer creates and activates a campaign and builds a UTM URL", async () => {
      const loginResponse = await page.request.post("/api/admin/login", {
        data: { password: "e2e-admin-password" },
      });
      expect(loginResponse.ok()).toBe(true);
      await page.goto("/dashboard");
      await page.getByRole("tab", { name: "Campañas" }).click();

      await page.getByLabel("Nombre de la campaña").fill(campaignName);
      await page.getByLabel("Ruta (slug)").fill(slug);

      // The creation form inputs keep stable ids so existing campaign cards
      // with the same visible labels cannot cause strict-mode ambiguity.
      await page.locator("#new-headline-A").fill(variantCopy.A.headline);
      await page.locator("#new-subheadline-A").fill(variantCopy.A.subheadline);
      await page.locator("#new-cta-A").fill(variantCopy.A.ctaText);
      await page.locator("#new-headline-B").fill(variantCopy.B.headline);
      await page.locator("#new-subheadline-B").fill(variantCopy.B.subheadline);
      await page.locator("#new-cta-B").fill(variantCopy.B.ctaText);

      await page.getByRole("button", { name: "Crear campaña" }).click();
      await expect(page.getByText(campaignName, { exact: true }).first()).toBeVisible();

      // The manager prepends the new campaign, so its status combobox is the
      // first "Estado" combobox in the campaigns tab.
      await page.getByRole("combobox", { name: "Estado", exact: true }).first().click();
      await page.getByRole("option", { name: "Activa", exact: true }).click();
      await expect
        .poll(() => fetchCampaignStatus(page.request))
        .toBe("active");

      await page.getByRole("tab", { name: "Constructor UTM" }).click();
      await page.locator("#utm-campaign-select").click();
      await page
        .getByRole("option", {
          name: `${campaignName} (${slug})`,
          exact: true,
        })
        .click();
      await page.getByLabel("Origen (utm_source)").fill("LinkedIn");
      await page.getByLabel("Medio (utm_medium)").fill("Social");
      await page.getByLabel("Campaña UTM (utm_campaign)").fill("Q4 Launch");

      const generatedUrl = page.getByLabel("Enlace generado");
      await expect(generatedUrl).toHaveValue(
        new RegExp(
          `/c/${slug}\\?utm_source=linkedin&utm_medium=social&utm_campaign=q4-launch$`,
        ),
      );
      const absoluteUrl = await generatedUrl.inputValue();
      const parsed = new URL(absoluteUrl);
      landingPath = `${parsed.pathname}${parsed.search}`;
    });

    let expectedHeadline = "";
    let expectedCtaText = "";

    await test.step("public landing persists the assigned variant across reloads", async () => {
      const landingResponse = await page.goto(landingPath);
      expect(landingResponse?.ok()).toBe(true);
      // The landing must serve in place: a redirect that drops the query
      // string would lose first-touch UTM attribution before it is stored.
      expect(page.url()).toContain("utm_source=linkedin");
      expect(page.url()).toContain("utm_medium=social");
      expect(page.url()).toContain("utm_campaign=q4-launch");
      expectedHeadline = await page.locator("h1").innerText();
      const matchedVariant =
        expectedHeadline === variantCopy.A.headline
          ? "A"
          : expectedHeadline === variantCopy.B.headline
            ? "B"
            : null;
      expect(matchedVariant).not.toBeNull();
      const variant = matchedVariant as "A" | "B";
      expectedCtaText = variantCopy[variant].ctaText;

      const cookies = await page.context().cookies();
      const variantCookie = cookies.find(
        (cookie) => cookie.name === `pf_var_${slug}`,
      );
      expect(variantCookie?.value).toBe(variant);

      await page.reload();
      await expect(page.locator("h1")).toHaveText(expectedHeadline);

      const campaignId = await fetchCampaignId(page.request);
      await expect
        .poll(() => countEventsByType(page.request, campaignId, "page_view"))
        .toBe(1);
      await page.reload();
      await expect(page.locator("h1")).toHaveText(expectedHeadline);
      await expect
        .poll(() => countEventsByType(page.request, campaignId, "page_view"))
        .toBe(1);
    });

    await test.step("CTA and lead submission deduplicate gracefully", async () => {
      const campaignId = await fetchCampaignId(page.request);

      // Keyboard-only path: focus the CTA, activate it with Enter, type the
      // email into the focused field, then submit with Tab + Enter.
      const ctaButton = page.getByRole("button", { name: expectedCtaText });
      await ctaButton.focus();
      await page.keyboard.press("Enter");
      await expect
        .poll(() => countEventsByType(page.request, campaignId, "cta_click"))
        .toBe(1);
      await expect(page.getByLabel("Correo electrónico")).toBeFocused();

      await page.keyboard.type(leadEmail);
      await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");
      await expect(
        page.getByText("¡Gracias! Tu registro fue recibido correctamente."),
      ).toBeVisible();

      await page.getByLabel("Correo electrónico").fill(leadEmail);
      await page.getByRole("button", { name: "Quiero registrarme" }).click();
      await expect(
        page.getByText("¡Gracias! Tu registro fue recibido correctamente."),
      ).toBeVisible();

      await expect
        .poll(
          () => countEventsByType(page.request, campaignId, "form_submit"),
        )
        .toBe(1);
    });

    await test.step("dashboard analytics, UTM filter, inspector, and CSV export agree", async () => {
      await page.goto("/dashboard");
      await expect(
        page.getByRole("heading", { name: "Panel de control" }),
      ).toBeVisible();
      await expect(
        page.getByText("Embudo de conversión", { exact: true }),
      ).toBeVisible();

      await page.getByLabel("Datos", { exact: true }).selectOption("all");
      await page
        .getByLabel("Origen (utm_source)", { exact: true })
        .selectOption("linkedin");
      await page.getByRole("button", { name: "Aplicar filtros" }).click();
      await expect(page).toHaveURL(/utm_source=linkedin/);
      await expect(
        page.getByText("Resumen por UTM", { exact: true }),
      ).toBeVisible();
      await expect(
        page.locator("tr").filter({ hasText: campaignName }).first(),
      ).toBeVisible();
      // The stored first-touch UTMs from the landing visit drive this
      // breakdown, proving they survived the initial request.
      await expect(
        page.locator("tr").filter({ hasText: "q4-launch" }).first(),
      ).toBeVisible();

      const inspector = page
        .locator("aside")
        .filter({ hasText: "Inspector de eventos" });
      await expect(inspector).toBeVisible();
      await expect(
        inspector.locator("li").filter({ hasText: "cta_click" }).first(),
      ).toBeVisible({ timeout: 20_000 });

      const downloadPromise = page.waitForEvent("download");
      await page
        .getByRole("link", { name: "Exportar Leads (CSV)" })
        .click();
      const download = await downloadPromise;
      expect(download.suggestedFilename()).toContain(slug);
      const downloadPath = await download.path();
      expect(downloadPath).not.toBeNull();
      const csvContent = await readFile(downloadPath as string, "utf8");
      expect(csvContent).toContain(
        "Fecha de registro,Correo electrónico,Variante,UTM source",
      );
      expect(csvContent).toContain(leadEmail);
      expect(csvContent.split(leadEmail)).toHaveLength(2);
      expect(csvContent).toContain("linkedin");
    });
  });
});
