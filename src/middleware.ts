import { NextResponse, type NextRequest } from "next/server";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function appendCookieHeader(headers: Headers, name: string, value: string): void {
  const existing = headers.get("cookie");
  const pair = `${name}=${value}`;
  headers.set("cookie", existing ? `${existing}; ${pair}` : pair);
}

export function middleware(request: NextRequest): NextResponse {
  const segments = request.nextUrl.pathname.split("/").filter(Boolean);
  const slug = segments[1];
  if (!slug) {
    return NextResponse.next();
  }

  const safeSlug = slug.toLowerCase().replace(/[^a-z0-9-]/g, "-");
  const variantCookieName = `pf_var_${safeSlug}`;

  const requestHeaders = new Headers(request.headers);

  const existingVisitorToken = request.cookies.get("pf_vid")?.value;
  const isNewVisitorToken =
    !existingVisitorToken || !UUID_PATTERN.test(existingVisitorToken);
  let visitorToken: string;
  if (isNewVisitorToken) {
    visitorToken = crypto.randomUUID();
    appendCookieHeader(requestHeaders, "pf_vid", visitorToken);
  } else {
    visitorToken = existingVisitorToken;
  }

  const existingVariant = request.cookies.get(variantCookieName)?.value;
  const isNewVariant = existingVariant !== "A" && existingVariant !== "B";
  const variant: "A" | "B" = isNewVariant
    ? Math.random() < 0.5
      ? "A"
      : "B"
    : existingVariant;
  if (isNewVariant) {
    appendCookieHeader(requestHeaders, variantCookieName, variant);
  }

  // Forwarding the cookies through request headers lets the landing page read
  // the just-assigned values during this same first request.
  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  const secure = process.env.NODE_ENV === "production";
  const maxAge = 60 * 60 * 24 * 365;

  if (isNewVisitorToken) {
    response.cookies.set({
      name: "pf_vid",
      value: visitorToken,
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge,
      secure,
    });
  }

  if (isNewVariant) {
    response.cookies.set({
      name: variantCookieName,
      value: variant,
      httpOnly: true,
      sameSite: "lax",
      path: `/c/${slug}`,
      maxAge,
      secure,
    });
  }

  return response;
}

export const config = {
  matcher: ["/c/:slug*"],
};
