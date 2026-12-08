import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createAdminSessionValue,
  isAdminRequest,
  readCookieValue,
  verifyAdminPassword,
  verifyAdminSessionValue,
} from "@/lib/admin";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("admin gate", () => {
  it("accepts only the configured password", () => {
    vi.stubEnv("ADMIN_PASSWORD", "secreto-correcto");

    expect(verifyAdminPassword("secreto-correcto")).toBe(true);
    expect(verifyAdminPassword("secreto-incorrecto")).toBe(false);
    expect(verifyAdminPassword("")).toBe(false);
  });

  it("fails closed when ADMIN_PASSWORD is not set", () => {
    vi.stubEnv("ADMIN_PASSWORD", "");

    expect(verifyAdminPassword("cualquiera")).toBe(false);
    expect(createAdminSessionValue()).toBeNull();
  });

  it("creates and verifies a signed session value", () => {
    vi.stubEnv("ADMIN_PASSWORD", "secreto-correcto");
    const value = createAdminSessionValue(new Date("2026-07-01T12:00:00.000Z"));

    expect(value).not.toBeNull();
    expect(
      verifyAdminSessionValue(value ?? "", new Date("2026-07-01T13:00:00.000Z")),
    ).toBe(true);
  });

  it("rejects tampered and expired sessions", () => {
    vi.stubEnv("ADMIN_PASSWORD", "secreto-correcto");
    const value = createAdminSessionValue(
      new Date("2026-07-01T12:00:00.000Z"),
    ) ?? "";

    expect(verifyAdminSessionValue(`${value}x`)).toBe(false);
    expect(
      verifyAdminSessionValue(value, new Date("2026-08-01T12:00:00.000Z")),
    ).toBe(false);
    expect(verifyAdminSessionValue(undefined)).toBe(false);
    expect(verifyAdminSessionValue("sin-formato")).toBe(false);
  });

  it("reads cookie values and authorizes requests from them", () => {
    vi.stubEnv("ADMIN_PASSWORD", "secreto-correcto");
    const value = createAdminSessionValue() ?? "";

    expect(
      readCookieValue(`pf_vid=abc; pf_admin=${value}; otro=1`, "pf_admin"),
    ).toBe(value);
    expect(
      isAdminRequest(
        new Request("http://localhost/api/export", {
          headers: { cookie: `pf_admin=${value}` },
        }),
      ),
    ).toBe(true);
    expect(
      isAdminRequest(new Request("http://localhost/api/export")),
    ).toBe(false);
  });
});
