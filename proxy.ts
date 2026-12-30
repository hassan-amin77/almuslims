import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, verifyAdminToken } from "@/lib/auth";

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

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
      return NextResponse.redirect(new URL(safeTarget, request.url));
    }
    return NextResponse.next();
  }

  if (!session) {
    const loginUrl = new URL("/admin/login", request.url);
    const fullPath = `${pathname}${search || ""}`;
    if (fullPath !== "/admin" && fullPath !== "/admin/") {
      loginUrl.searchParams.set("returnUrl", fullPath);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
