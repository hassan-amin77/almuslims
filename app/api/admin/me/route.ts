import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/auth";

export async function GET(request: Request) {
  const session = await verifyAdminRequest(request);
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({
    authenticated: true,
    username: session.sub,
    role: session.role,
  });
}
