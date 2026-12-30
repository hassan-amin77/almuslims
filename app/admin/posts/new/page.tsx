import React from "react";
import AdminShell from "@/components/admin/AdminShell";
import PostEditor from "@/components/admin/PostEditor";

export default function NewPostPage() {
  return (
    <AdminShell
      title="Create New Blog Post"
      subtitle="Write or paste from Google Docs / Markdown in Quran, Dua or Wishes"
    >
      <PostEditor mode="create" />
    </AdminShell>
  );
}
