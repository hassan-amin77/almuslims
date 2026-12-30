import React from "react";
import { notFound } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import PostEditor from "@/components/admin/PostEditor";
import { getPostBySlug } from "@/lib/blog-service";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface EditPageProps {
  params: Promise<{ slug: string }>;
}

export default async function EditPostPage({ params }: EditPageProps) {
  const { slug } = await params;
  const post = await getPostBySlug(slug, true);

  if (!post) {
    notFound();
  }

  return (
    <AdminShell
      title={`Edit: ${post.title}`}
      subtitle={`/${post.categoryId}/${post.slug}/`}
    >
      <PostEditor mode="edit" initialPost={post} />
    </AdminShell>
  );
}
