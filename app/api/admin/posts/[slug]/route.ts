import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/auth";
import { deletePost, getPostBySlug, updatePost } from "@/lib/blog-service";

interface RouteContext {
  params: Promise<{ slug: string }>;
}

function isValidSlugParam(slug: string): boolean {
  return typeof slug === "string" && /^[a-z0-9-]+$/i.test(slug.trim());
}

export async function GET(request: Request, context: RouteContext) {
  const session = await verifyAdminRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { slug } = await context.params;
    if (!isValidSlugParam(slug)) {
      return NextResponse.json({ error: "Invalid slug." }, { status: 400 });
    }

    const post = await getPostBySlug(slug, true);
    if (!post) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }
    return NextResponse.json({ post });
  } catch (error) {
    console.error("GET /api/admin/posts/[slug] error:", error);
    return NextResponse.json({ error: "Failed to fetch post." }, { status: 500 });
  }
}

export async function PUT(request: Request, context: RouteContext) {
  const session = await verifyAdminRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { slug } = await context.params;
    if (!isValidSlugParam(slug)) {
      return NextResponse.json({ error: "Invalid slug." }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    const updated = await updatePost(slug, body);
    if (!updated) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }
    return NextResponse.json({ post: updated });
  } catch (error) {
    console.error("PUT /api/admin/posts/[slug] error:", error);
    const rawMsg = error instanceof Error ? error.message : "";
    const isValidation =
      rawMsg.includes("exists") || rawMsg.includes("required") || rawMsg.includes("valid");
    return NextResponse.json(
      { error: isValidation ? rawMsg : "Failed to update post." },
      { status: isValidation ? 400 : 500 }
    );
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const session = await verifyAdminRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { slug } = await context.params;
    if (!isValidSlugParam(slug)) {
      return NextResponse.json({ error: "Invalid slug." }, { status: 400 });
    }

    const deleted = await deletePost(slug);
    if (!deleted) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/posts/[slug] error:", error);
    return NextResponse.json({ error: "Failed to delete post." }, { status: 500 });
  }
}
