import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/auth";
import { createPost, getAllPosts } from "@/lib/blog-service";

export async function GET(request: Request) {
  const session = await verifyAdminRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const posts = await getAllPosts(true);
    return NextResponse.json({ posts });
  } catch (error) {
    console.error("GET /api/admin/posts error:", error);
    return NextResponse.json({ error: "Failed to load posts." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await verifyAdminRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    const post = await createPost(body);
    return NextResponse.json({ post }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/posts error:", error);
    const rawMsg = error instanceof Error ? error.message : "";
    const isValidation =
      rawMsg.includes("exists") || rawMsg.includes("required") || rawMsg.includes("valid");
    return NextResponse.json(
      { error: isValidation ? rawMsg : "Failed to create post." },
      { status: isValidation ? 400 : 500 }
    );
  }
}
