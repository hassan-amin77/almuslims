"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  FaSave,
  FaEye,
  FaEdit,
  FaPlus,
  FaTrash,
  FaExternalLinkAlt,
  FaCheckCircle,
  FaLock,
} from "react-icons/fa";
import RichTextEditor from "@/components/admin/RichTextEditor";
import FeaturedImageUploader from "@/components/admin/FeaturedImageUploader";
import ArticleView from "@/components/modules/blog/ArticleView";
import {
  ADMIN_BLOG_CATEGORIES,
  BlogCategoryId,
  BlogFAQ,
  BlogPost,
  BlogStatus,
  blogPostToArticle,
  calculateReadTime,
  slugify,
} from "@/lib/blog-types";

interface PostEditorProps {
  mode: "create" | "edit";
  initialPost?: BlogPost;
}

export default function PostEditor({ mode, initialPost }: PostEditorProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"edit" | "preview">("edit");

  const [title, setTitle] = useState(initialPost?.title || "");
  const [slug, setSlug] = useState(initialPost?.slug || "");
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(mode === "edit");
  const [categoryId, setCategoryId] = useState<BlogCategoryId>(
    initialPost?.categoryId || "quran"
  );
  const [status, setStatus] = useState<BlogStatus>(initialPost?.status || "published");
  const [noindex, setNoindex] = useState<boolean>(
    initialPost ? initialPost.noindex : true
  );
  const [date, setDate] = useState(
    initialPost?.date || new Date().toISOString().slice(0, 10)
  );
  const [author, setAuthor] = useState(
    initialPost?.author || "AlMuslims Editorial Team"
  );
  const [excerpt, setExcerpt] = useState(initialPost?.excerpt || "");
  const [featureImage, setFeatureImage] = useState(initialPost?.featureImage || "");
  const [htmlContent, setHtmlContent] = useState(initialPost?.htmlContent || "");

  // SEO fields
  const [metaTitle, setMetaTitle] = useState(initialPost?.metaTitle || "");
  const [metaDescription, setMetaDescription] = useState(
    initialPost?.metaDescription || ""
  );
  const [focusKeyword, setFocusKeyword] = useState(initialPost?.focusKeyword || "");
  const [tagsText, setTagsText] = useState((initialPost?.tags || []).join(", "));

  // FAQs
  const [faqs, setFaqs] = useState<BlogFAQ[]>(initialPost?.faqs || []);

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const readMinutes = useMemo(() => calculateReadTime(htmlContent), [htmlContent]);
  const liveUrl = slug ? `/${categoryId}/${slug}/` : "";

  const previewArticle = useMemo(() => {
    const selectedCategory =
      ADMIN_BLOG_CATEGORIES.find((c) => c.id === categoryId)?.name || "Quran";
    return blogPostToArticle({
      id: initialPost?.id || "preview",
      slug: slug || "preview-slug",
      title: title || "Untitled Blog Post",
      excerpt,
      date,
      status,
      noindex,
      readMinutes,
      featureImage: featureImage || "/assets/categories-hero.webp",
      author: author || "AlMuslims Editorial Team",
      category: selectedCategory,
      categoryId,
      tags: tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      metaTitle: metaTitle || title || "Untitled Blog Post",
      metaDescription: metaDescription || excerpt,
      focusKeyword,
      content: htmlContent || "<p>No content written yet.</p>",
      htmlContent: htmlContent || "<p>No content written yet.</p>",
      faqs: faqs.filter((f) => f.question.trim() && f.answer.trim()),
      updatedAt: new Date().toISOString(),
    });
  }, [
    initialPost?.id,
    slug,
    title,
    excerpt,
    date,
    status,
    noindex,
    readMinutes,
    featureImage,
    author,
    categoryId,
    tagsText,
    metaTitle,
    metaDescription,
    focusKeyword,
    htmlContent,
    faqs,
  ]);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!slugManuallyEdited) {
      setSlug(slugify(val));
    }
  };

  const addFaq = () => {
    setFaqs((prev) => [...prev, { question: "", answer: "" }]);
  };

  const updateFaq = (index: number, field: "question" | "answer", value: string) => {
    setFaqs((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const removeFaq = (index: number) => {
    setFaqs((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSave = async (overrideStatus?: BlogStatus) => {
    setError(null);
    setSuccessMsg(null);

    if (!title.trim()) {
      setError("Please enter a blog title.");
      return;
    }

    const finalSlug = slugify(slug || title);
    if (!finalSlug) {
      setError("Please enter a valid URL slug.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        slug: finalSlug,
        category: categoryId,
        status: overrideStatus || status,
        noindex,
        date,
        author: author.trim() || "AlMuslims Editorial Team",
        excerpt: excerpt.trim(),
        featureImage: featureImage.trim(),
        htmlContent,
        metaTitle: metaTitle.trim() || title.trim(),
        metaDescription: metaDescription.trim() || excerpt.trim(),
        focusKeyword: focusKeyword.trim(),
        tags: tagsText
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        faqs: faqs.filter((f) => f.question.trim() && f.answer.trim()),
      };

      const endpoint =
        mode === "create"
          ? "/api/admin/posts"
          : `/api/admin/posts/${encodeURIComponent(initialPost!.slug)}`;

      const res = await fetch(endpoint, {
        method: mode === "create" ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save blog post.");
      }

      if (overrideStatus) {
        setStatus(overrideStatus);
      }

      setSuccessMsg(
        mode === "create"
          ? "Blog post created successfully!"
          : "Blog post updated successfully!"
      );

      if (mode === "create" || data.post?.slug !== initialPost?.slug) {
        router.push(`/admin/posts/edit/${data.post.slug}`);
      } else {
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save post.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (mode !== "edit" || !initialPost) return;
    if (!window.confirm(`Delete "${initialPost.title}" permanently?`)) return;

    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/posts/${encodeURIComponent(initialPost.slug)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete failed.");
      router.push("/admin/posts");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete post.");
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="bg-white rounded-2xl border border-[#EBE3D5] p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("edit")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === "edit"
                ? "bg-[#0A3A2F] text-white"
                : "bg-[#FAF7F2] text-gray-700 hover:bg-[#F0EBE1]"
            }`}
          >
            <FaEdit />
            <span>Edit</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("preview")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === "preview"
                ? "bg-[#0A3A2F] text-white"
                : "bg-[#FAF7F2] text-gray-700 hover:bg-[#F0EBE1]"
            }`}
          >
            <FaEye />
            <span>Live Preview</span>
          </button>
          <span className="hidden sm:inline-block text-xs text-gray-400 ml-2">
            Est. {readMinutes} min read
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {mode === "edit" && liveUrl && status === "published" && (
            <Link
              href={liveUrl}
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white hover:border-[#0A3A2F] text-xs font-semibold text-gray-700"
            >
              <FaExternalLinkAlt className="text-[10px]" />
              <span>View Live</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => void handleSave("draft")}
            disabled={saving}
            className="px-4 py-2 rounded-xl border border-[#D48C46] text-[#0A3A2F] hover:bg-amber-50 text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            Save Draft
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#0A3A2F] hover:bg-[#072B23] text-white text-xs font-bold disabled:opacity-50 cursor-pointer shadow-sm"
          >
            <FaSave />
            <span>{saving ? "Saving..." : mode === "create" ? "Publish / Save" : "Update Post"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2">
          <FaCheckCircle />
          <span>{successMsg}</span>
        </div>
      )}

      {activeTab === "preview" ? (
        <div className="rounded-3xl border border-[#EBE3D5] overflow-hidden shadow-sm">
          <ArticleView article={previewArticle} isPreview />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 8 cols: Main Content */}
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white rounded-2xl border border-[#EBE3D5] p-5 sm:p-6 space-y-4 shadow-xs">
              <div>
                <label className="block text-xs font-bold text-[#0A3A2F] mb-1.5">
                  Blog Title (H1) *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="Enter blog title..."
                  className="w-full px-4 py-3 text-base font-semibold rounded-xl border border-gray-200 focus:outline-none focus:border-[#0A3A2F]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-[#0A3A2F]">
                    URL Slug *
                  </label>
                  {liveUrl && (
                    <span className="text-[11px] font-mono text-gray-500">
                      URL: {liveUrl}
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    setSlugManuallyEdited(true);
                    setSlug(slugify(e.target.value));
                  }}
                  placeholder="e.g. ramadan-mubarak-wishes"
                  className="w-full px-4 py-2.5 text-sm font-mono rounded-xl border border-gray-200 focus:outline-none focus:border-[#0A3A2F]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0A3A2F] mb-1.5">
                  Short Excerpt
                </label>
                <textarea
                  value={excerpt}
                  onChange={(e) => setExcerpt(e.target.value)}
                  rows={3}
                  placeholder="Brief summary shown on blog cards..."
                  className="w-full px-4 py-2.5 text-sm rounded-xl border border-gray-200 focus:outline-none focus:border-[#0A3A2F]"
                />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#EBE3D5] p-5 sm:p-6 space-y-3 shadow-xs">
              <label className="block text-xs font-bold text-[#0A3A2F]">
                Article Body (Rich Text / Smart Paste)
              </label>
              <RichTextEditor value={htmlContent} onChange={setHtmlContent} />
            </div>

            {/* Dynamic FAQ Builder */}
            <div className="bg-white rounded-2xl border border-[#EBE3D5] p-5 sm:p-6 space-y-4 shadow-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-[#0A3A2F]">
                    FAQ Builder (Accordion + FAQPage Schema)
                  </h2>
                  <p className="text-xs text-gray-500">
                    Add question &amp; answer pairs for rich SEO results.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addFaq}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#F0EBE1] border border-[#EBE3D5] text-xs font-bold text-[#0A3A2F] cursor-pointer"
                >
                  <FaPlus className="text-[10px]" />
                  <span>Add FAQ</span>
                </button>
              </div>

              {faqs.length === 0 ? (
                <p className="text-xs text-gray-400 italic py-2">
                  No FAQs added yet. Click &quot;Add FAQ&quot; to create one.
                </p>
              ) : (
                <div className="space-y-4">
                  {faqs.map((faq, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl bg-[#FAF7F2] border border-[#EBE3D5] space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#D48C46]">
                          FAQ #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeFaq(idx)}
                          className="text-red-500 hover:text-red-700 text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <FaTrash className="text-[10px]" />
                          <span>Remove</span>
                        </button>
                      </div>
                      <input
                        type="text"
                        value={faq.question}
                        onChange={(e) => updateFaq(idx, "question", e.target.value)}
                        placeholder="Question..."
                        className="w-full px-3.5 py-2 text-xs font-semibold rounded-lg border border-gray-200 bg-white focus:outline-none focus:border-[#0A3A2F]"
                      />
                      <textarea
                        value={faq.answer}
                        onChange={(e) => updateFaq(idx, "answer", e.target.value)}
                        rows={2}
                        placeholder="Answer..."
                        className="w-full px-3.5 py-2 text-xs rounded-lg border border-gray-200 bg-white focus:outline-none focus:border-[#0A3A2F]"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right 4 cols: Publishing, Category, Indexing, Featured Image, SEO */}
          <div className="lg:col-span-4 space-y-6">
            {/* Publishing & Indexing */}
            <div className="bg-white rounded-2xl border border-[#EBE3D5] p-5 space-y-4 shadow-xs">
              <h2 className="text-sm font-bold text-[#0A3A2F]">
                Publishing &amp; Category
              </h2>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Category *
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value as BlogCategoryId)}
                  className="w-full px-3.5 py-2.5 text-sm font-semibold rounded-xl border border-gray-200 bg-white focus:outline-none focus:border-[#0A3A2F]"
                >
                  {ADMIN_BLOG_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as BlogStatus)}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-gray-200 bg-white focus:outline-none focus:border-[#0A3A2F]"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5">
                    Publish Date
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 bg-white focus:outline-none focus:border-[#0A3A2F]"
                  />
                </div>
              </div>

              {/* Search Engine Indexing (noindex) Toggle */}
              <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EBE3D5] space-y-1.5">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="flex items-center gap-2 text-xs font-bold text-[#0A3A2F]">
                    <FaLock className="text-[#D48C46]" />
                    <span>Noindex (Hide from Google)</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={noindex}
                    onChange={(e) => setNoindex(e.target.checked)}
                    className="w-4 h-4 accent-[#0A3A2F] cursor-pointer"
                  />
                </label>
                <p className="text-[11px] text-gray-500 leading-snug">
                  {noindex
                    ? "Active: robots meta is noindex, nofollow and excluded from sitemap.xml."
                    : "Indexed: robots meta is index, follow and included in sitemap.xml."}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Author
                </label>
                <input
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-gray-200 focus:outline-none focus:border-[#0A3A2F]"
                />
              </div>
            </div>

            {/* Featured Image */}
            <div className="bg-white rounded-2xl border border-[#EBE3D5] p-5 space-y-3 shadow-xs">
              <h2 className="text-sm font-bold text-[#0A3A2F]">Featured Image</h2>
              <FeaturedImageUploader value={featureImage} onChange={setFeatureImage} />
            </div>

            {/* SEO Metadata */}
            <div className="bg-white rounded-2xl border border-[#EBE3D5] p-5 space-y-3.5 shadow-xs">
              <h2 className="text-sm font-bold text-[#0A3A2F]">SEO Metadata</h2>

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <label className="font-bold text-gray-700">Meta Title</label>
                  <span className="text-gray-400">{metaTitle.length}/60</span>
                </div>
                <input
                  type="text"
                  value={metaTitle}
                  onChange={(e) => setMetaTitle(e.target.value)}
                  placeholder="SEO title (defaults to blog title)"
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-gray-200 focus:outline-none focus:border-[#0A3A2F]"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <label className="font-bold text-gray-700">Meta Description</label>
                  <span className="text-gray-400">{metaDescription.length}/160</span>
                </div>
                <textarea
                  value={metaDescription}
                  onChange={(e) => setMetaDescription(e.target.value)}
                  rows={3}
                  placeholder="SEO description for search engines..."
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-gray-200 focus:outline-none focus:border-[#0A3A2F]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">
                  Focus Keyword
                </label>
                <input
                  type="text"
                  value={focusKeyword}
                  onChange={(e) => setFocusKeyword(e.target.value)}
                  placeholder="e.g. Ramadan Mubarak Wishes"
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-gray-200 focus:outline-none focus:border-[#0A3A2F]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="Ramadan, Dua, Sunnah"
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-gray-200 focus:outline-none focus:border-[#0A3A2F]"
                />
              </div>
            </div>

            {mode === "edit" && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="w-full py-3 rounded-2xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <FaTrash />
                <span>{deleting ? "Deleting..." : "Delete This Post"}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
