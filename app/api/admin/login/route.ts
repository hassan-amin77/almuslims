import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_SECONDS,
  signAdminToken,
  verifyAdminCredentials,
} from "@/lib/auth";
import { createRateLimit, getClientIp } from "@/lib/rate-limit";

const checkLoginRateLimit = createRateLimit(8, 60_000);

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkLoginRateLimit(`admin-login:${ip}`);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again in a minute." },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSeconds) },
        }
      );
    }

    const body = await request.json().catch(() => null);
    const username = typeof body?.username === "string" ? body.username : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD) {
      return NextResponse.json(
        { error: "Admin credentials are not configured in environment variables." },
        { status: 500 }
      );
    }

    if (!username || !password || !verifyAdminCredentials(username, password)) {
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    const token = await signAdminToken(username.trim());
    const response = NextResponse.json({
      success: true,
      username: username.trim(),
    });

    response.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: ADMIN_SESSION_SECONDS,
    });

    return response;
  } catch (error) {
    console.error("Admin login error:", error);
    return NextResponse.json(
      { error: "Unable to process login request." },
      { status: 500 }
    );
  }
}
