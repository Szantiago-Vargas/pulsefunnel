import { describe, expect, it } from "vitest";
import { isAutomationUserAgent } from "@/lib/bot-detection";

describe("isAutomationUserAgent", () => {
  it("flags social crawlers and search bots", () => {
    expect(
      isAutomationUserAgent(
        "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
      ),
    ).toBe(true);
    expect(isAutomationUserAgent("LinkedInBot/1.0 (compatible; Mozilla/5.0)")).toBe(true);
    expect(isAutomationUserAgent("Twitterbot/1.0")).toBe(true);
    expect(
      isAutomationUserAgent(
        "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      ),
    ).toBe(true);
    expect(isAutomationUserAgent("bingbot/2.0")).toBe(true);
  });

  it("flags command-line and scripted HTTP clients", () => {
    expect(isAutomationUserAgent("curl/8.5.0")).toBe(true);
    expect(isAutomationUserAgent("Wget/1.24.5")).toBe(true);
    expect(isAutomationUserAgent("python-requests/2.32.3")).toBe(true);
    expect(isAutomationUserAgent("axios/1.7.0")).toBe(true);
  });

  it("does not flag real browsers, including headless Chromium", () => {
    expect(
      isAutomationUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
      ),
    ).toBe(false);
    expect(
      isAutomationUserAgent(
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/140.0.0.0 Safari/537.36",
      ),
    ).toBe(false);
    expect(
      isAutomationUserAgent(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
      ),
    ).toBe(false);
  });

  it("treats missing user agents as regular requests", () => {
    expect(isAutomationUserAgent(null)).toBe(false);
    expect(isAutomationUserAgent(undefined)).toBe(false);
    expect(isAutomationUserAgent("")).toBe(false);
  });
});
