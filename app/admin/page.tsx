import React from "react";
import Link from "next/link";
import AdminShell from "@/components/admin/AdminShell";
import { getAllPosts } from "@/lib/blog-service";
import { isMongoConfigured } from "@/lib/db";
import { isCloudinaryConfigured } from "@/lib/cloudinary";
import { articles as staticArticles } from "@/data/articles";
import { FaPlus, FaArrowRight, FaCheckCircle, FaDatabase, FaCloud } from "react-icons/fa";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AdminDashboardPage() {
  const posts = await getAllPosts(true);
  const publishedCount = posts.filter((p) => p.status === "published").length;
  const draftCount = posts.filter((p) => p.status === "draft").length;
  const noindexCount = posts.filter((p) => p.noindex).length;

  const mongoReady = isMongoConfigured();
  const cloudinaryReady = isCloudinaryConfigured();

  return (
    <AdminShell
      title="Dashboard Overview"
      subtitle="Manage new AlMuslims blog posts in Quran, Dua & Wishes categories"
    >
      <div className="space-y-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-[#EBE3D5] p-5 shadow-xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
              Dynamic Blog Posts
            </p>
            <p className="text-3xl font-heading font-bold text-[#0A3A2F] mt-2">
              {posts.length}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              + {staticArticles.length} existing static articles
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-[#EBE3D5] p-5 shadow-xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
              Published
            </p>
            <p className="text-3xl font-heading font-bold text-emerald-700 mt-2">
              {publishedCount}
            </p>
            <p className="text-xs text-gray-500 mt-1">Live on storefront</p>
          </div>

          <div className="bg-white rounded-2xl border border-[#EBE3D5] p-5 shadow-xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
              Drafts
            </p>
            <p className="text-3xl font-heading font-bold text-amber-600 mt-2">
              {draftCount}
            </p>
            <p className="text-xs text-gray-500 mt-1">Saved, not public yet</p>
          </div>

          <div className="bg-white rounded-2xl border border-[#EBE3D5] p-5 shadow-xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
              Noindex Posts
            </p>
            <p className="text-3xl font-heading font-bold text-gray-700 mt-2">
              {noindexCount}
            </p>
            <p className="text-xs text-gray-500 mt-1">Excluded from Google &amp; sitemap</p>
          </div>
        </div>

        {/* Storage Status + Quick Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white rounded-2xl border border-[#EBE3D5] p-6 space-y-4 shadow-xs">
            <h2 className="text-sm font-bold text-[#0A3A2F]">
              System Storage Status
            </h2>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EBE3D5]">
                <div className="flex items-center gap-3">
                  <FaDatabase className="text-[#0A3A2F]" />
                  <div>
                    <p className="text-xs font-bold text-gray-800">Database</p>
                    <p className="text-[11px] text-gray-500">
                      {mongoReady ? "MongoDB Connected" : "Local JSON Fallback (data/posts.json)"}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-[10px] font-bold uppercase px-2.5 py-1 rounded-full ${
                    mongoReady
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {mongoReady ? "MongoDB" : "Local"}
                </span>
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EBE3D5]">
                <div className="flex items-center gap-3">
                  <FaCloud className="text-[#D48C46]" />
                  <div>
                    <p className="text-xs font-bold text-gray-800">Image Storage</p>
                    <p className="text-[11px] text-gray-500">
                      {cloudinaryReady
                        ? "Cloudinary Ready"
                        : "Local Fallback (public/uploads/blog)"}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-[10px] font-bold uppercase px-2.5 py-1 rounded-full ${
                    cloudinaryReady
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {cloudinaryReady ? "Cloudinary" : "Local"}
                </span>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap gap-2.5">
              <Link
                href="/admin/posts/new"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0A3A2F] text-white text-xs font-bold hover:bg-[#072B23]"
              >
                <FaPlus className="text-[10px]" />
                <span>Create New Post</span>
              </Link>
              <Link
                href="/admin/posts"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#EBE3D5] bg-white text-[#0A3A2F] text-xs font-bold hover:bg-[#FAF7F2]"
              >
                <span>Manage Posts</span>
                <FaArrowRight className="text-[10px]" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-[#EBE3D5] p-6 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0A3A2F]">
                Recent Dynamic Blog Posts
              </h2>
              <Link
                href="/admin/posts"
                className="text-xs font-bold text-[#D48C46] hover:text-[#0A3A2F]"
              >
                View All →
              </Link>
            </div>

            {posts.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <FaCheckCircle className="mx-auto text-2xl text-[#D48C46]" />
                <p className="text-sm font-semibold text-gray-700">
                  No new dynamic posts created yet.
                </p>
                <p className="text-xs text-gray-500">
                  Your 10 existing static articles remain safely untouched. Click &quot;Create New Post&quot; to publish your first post!
                </p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {posts.slice(0, 5).map((post) => (
                  <div
                    key={post.slug}
                    className="py-3 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/admin/posts/edit/${post.slug}`}
                        className="text-sm font-bold text-gray-900 hover:text-[#0A3A2F] truncate block"
                      >
                        {post.title}
                      </Link>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        {post.category} · /{post.categoryId}/{post.slug}/ · {post.date}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-[10px] font-bold uppercase px-2.5 py-1 rounded-full ${
                          post.status === "published"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {post.status}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-1 rounded-full ${
                          post.noindex
                            ? "bg-gray-100 text-gray-600"
                            : "bg-blue-50 text-blue-700"
                        }`}
                      >
                        {post.noindex ? "noindex" : "indexed"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
