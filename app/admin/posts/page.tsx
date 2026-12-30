"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AdminShell from "@/components/admin/AdminShell";
import { ADMIN_BLOG_CATEGORIES, BlogPost } from "@/lib/blog-types";
import { FaEdit, FaExternalLinkAlt, FaSearch, FaTrash } from "react-icons/fa";

export default function AdminPostsPage() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [deletingSlug, setDeletingSlug] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/posts")
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (active && ok && Array.isArray(data.posts)) {
          setPosts(data.posts);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      const matchSearch =
        !search.trim() ||
        post.title.toLowerCase().includes(search.toLowerCase()) ||
        post.slug.toLowerCase().includes(search.toLowerCase());
      const matchCat =
        categoryFilter === "all" ||
        post.categoryId.toLowerCase() === categoryFilter.toLowerCase();
      const matchStatus = statusFilter === "all" || post.status === statusFilter;
      return matchSearch && matchCat && matchStatus;
    });
  }, [posts, search, categoryFilter, statusFilter]);

  const handleDelete = async (post: BlogPost) => {
    if (!window.confirm(`Delete "${post.title}"?`)) return;
    setDeletingSlug(post.slug);
    try {
      const res = await fetch(
        `/api/admin/posts/${encodeURIComponent(post.slug)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setPosts((prev) => prev.filter((p) => p.slug !== post.slug));
      }
    } finally {
      setDeletingSlug(null);
    }
  };

  return (
    <AdminShell
      title="All Dynamic Blog Posts"
      subtitle="Search, filter, edit, toggle index/noindex, or delete dynamic posts"
    >
      <div className="space-y-6">
        {/* Filters */}
        <div className="bg-white rounded-2xl border border-[#EBE3D5] p-4 flex flex-col sm:flex-row gap-3 shadow-xs">
          <div className="relative flex-1">
            <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title or slug..."
              className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-gray-200 focus:outline-none focus:border-[#0A3A2F]"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3.5 py-2 text-xs font-semibold rounded-xl border border-gray-200 bg-white"
          >
            <option value="all">All Categories</option>
            {ADMIN_BLOG_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2 text-xs font-semibold rounded-xl border border-gray-200 bg-white"
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </div>

        {/* Posts Table */}
        <div className="bg-white rounded-2xl border border-[#EBE3D5] overflow-hidden shadow-xs">
          {loading ? (
            <div className="p-10 text-center text-xs text-gray-500">
              Loading blog posts...
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-gray-700">
                No blog posts found.
              </p>
              <Link
                href="/admin/posts/new"
                className="inline-block px-4 py-2 rounded-xl bg-[#0A3A2F] text-white text-xs font-bold"
              >
                Create Your First Post
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FAF7F2] border-b border-[#EBE3D5] text-gray-500 uppercase tracking-wider text-[10px]">
                    <th className="py-3.5 px-4 font-bold">Title &amp; URL</th>
                    <th className="py-3.5 px-4 font-bold">Category</th>
                    <th className="py-3.5 px-4 font-bold">Status</th>
                    <th className="py-3.5 px-4 font-bold">SEO Index</th>
                    <th className="py-3.5 px-4 font-bold">Date</th>
                    <th className="py-3.5 px-4 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredPosts.map((post) => (
                    <tr key={post.slug} className="hover:bg-[#FAF7F2]/50">
                      <td className="py-3.5 px-4">
                        <Link
                          href={`/admin/posts/edit/${post.slug}`}
                          className="font-bold text-gray-900 hover:text-[#0A3A2F] text-sm block"
                        >
                          {post.title}
                        </Link>
                        <span className="text-[11px] font-mono text-gray-400">
                          /{post.categoryId}/{post.slug}/
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[#0A3A2F]">
                        {post.category}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                            post.status === "published"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {post.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                            post.noindex
                              ? "bg-gray-100 text-gray-600"
                              : "bg-blue-50 text-blue-700"
                          }`}
                        >
                          {post.noindex ? "noindex" : "indexed"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-gray-500 whitespace-nowrap">
                        {post.date}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            href={`/admin/posts/edit/${post.slug}`}
                            className="p-2 rounded-lg bg-[#FAF7F2] hover:bg-[#F0EBE1] text-[#0A3A2F]"
                            title="Edit"
                          >
                            <FaEdit />
                          </Link>
                          {post.status === "published" && (
                            <Link
                              href={`/${post.categoryId}/${post.slug}/`}
                              target="_blank"
                              className="p-2 rounded-lg bg-[#FAF7F2] hover:bg-[#F0EBE1] text-gray-700"
                              title="View Live"
                            >
                              <FaExternalLinkAlt />
                            </Link>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleDelete(post)}
                            disabled={deletingSlug === post.slug}
                            className="p-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 disabled:opacity-40 cursor-pointer"
                            title="Delete"
                          >
                            <FaTrash />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
