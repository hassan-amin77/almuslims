import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/auth";
import { deletePost, getPostBySlug, updatePost } from "@/lib/blog-service";

interface RouteContext {
  params: Promise<{ slug: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  const session = await verifyAdminRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { slug } = await context.params;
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
    const body = await request.json();
    const updated = await updatePost(slug, body);
    if (!updated) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }
    return NextResponse.json({ post: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update post.";
    const status = message.includes("exists") || message.includes("required") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const session = await verifyAdminRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { slug } = await context.params;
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
