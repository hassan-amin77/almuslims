import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, verifyAdminToken } from "@/lib/auth";

function applyAdminSecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
  return response;
}

function isSameOriginMutation(request: NextRequest): boolean {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }

  const origin = request.headers.get("origin");
  if (!origin) {
    // Allow non-browser same-origin calls only if Sec-Fetch-Site isn't cross-site
    const fetchSite = request.headers.get("sec-fetch-site");
    return fetchSite !== "cross-site";
  }

  try {
    const originHost = new URL(origin).host.toLowerCase();
    const requestHost = (request.headers.get("host") || request.nextUrl.host).toLowerCase();
    if (originHost === requestHost) return true;

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL;
    if (baseUrl && new URL(baseUrl).host.toLowerCase() === originHost) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith("/api/admin")) {
    if (!isSameOriginMutation(request)) {
      return applyAdminSecurityHeaders(
        NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 })
      );
    }

    const isPublicAdminApi =
      pathname === "/api/admin/login" ||
      pathname === "/api/admin/login/" ||
      pathname === "/api/admin/logout" ||
      pathname === "/api/admin/logout/";

    if (!isPublicAdminApi) {
      const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
      const session = await verifyAdminToken(token);
      if (!session) {
        return applyAdminSecurityHeaders(
          NextResponse.json({ error: "Unauthorized" }, { status: 401 })
        );
      }
    }

    return applyAdminSecurityHeaders(NextResponse.next());
  }

  if (!pathname.startsWith("/admin")) {
    return NextResponse.next();
  }

  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const session = await verifyAdminToken(token);
  const isLoginPage = pathname === "/admin/login" || pathname === "/admin/login/";

  if (isLoginPage) {
    if (session) {
      const returnUrl = request.nextUrl.searchParams.get("returnUrl");
      const safeTarget =
        returnUrl && returnUrl.startsWith("/admin") && !returnUrl.startsWith("//")
          ? returnUrl
          : "/admin";
      return applyAdminSecurityHeaders(
        NextResponse.redirect(new URL(safeTarget, request.url))
      );
    }
    return applyAdminSecurityHeaders(NextResponse.next());
  }

  if (!session) {
    const loginUrl = new URL("/admin/login", request.url);
    const fullPath = `${pathname}${search || ""}`;
    if (fullPath !== "/admin" && fullPath !== "/admin/") {
      loginUrl.searchParams.set("returnUrl", fullPath);
    }
    return applyAdminSecurityHeaders(NextResponse.redirect(loginUrl));
  }

  return applyAdminSecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
