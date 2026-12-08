const AUTOMATION_USER_AGENT_PATTERN =
  /(facebookexternalhit|facebookcatalog|LinkedInBot|Twitterbot|WhatsApp|TelegramBot|Slackbot|Discordbot|googlebot|bingbot|BingPreview|applebot|DuckDuckBot|baiduspider|yandexbot|Slurp|ia_archiver|redditbot|quora link preview|vkShare|tumblr|bitlybot|Mediapartners-Google|SkypeUriPreview|curl\/|wget\/|python-requests|python-urllib|axios\/|okhttp|Go-http-client)/i;

export function isAutomationUserAgent(
  userAgent: string | null | undefined,
): boolean {
  if (!userAgent) {
    return false;
  }
  // The user agent is only inspected in memory to decide whether this
  // request should be recorded; it is never persisted, per privacy rules.
  return AUTOMATION_USER_AGENT_PATTERN.test(userAgent);
}
