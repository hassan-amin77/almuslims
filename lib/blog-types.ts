import type { Article } from "@/data/articles";

export type BlogCategoryId = "quran" | "dua" | "wishes";
export type BlogStatus = "published" | "draft";

export const ADMIN_BLOG_CATEGORIES: { id: BlogCategoryId; name: string }[] = [
  { id: "quran", name: "Quran" },
  { id: "dua", name: "Dua" },
  { id: "wishes", name: "Wishes" },
];

export interface BlogFAQ {
  question: string;
  answer: string;
}

export interface BlogPost {
  id?: string;
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  status: BlogStatus;
  noindex: boolean;
  readMinutes: number;
  featureImage: string;
  author: string;
  category: string;
  categoryId: BlogCategoryId;
  tags: string[];
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string;
  content: string;
  htmlContent: string;
  faqs: BlogFAQ[];
  updatedAt: string;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/['’"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function calculateReadTime(htmlOrText: string): number {
  const plain = stripHtml(htmlOrText);
  if (!plain) return 1;
  const words = plain.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export function normalizeBlogCategory(input: string): {
  category: string;
  categoryId: BlogCategoryId;
} {
  const clean = (input || "").toLowerCase().trim();
  if (clean === "dua" || clean === "duas") {
    return { category: "Dua", categoryId: "dua" };
  }
  if (clean === "wishes" || clean === "wish") {
    return { category: "Wishes", categoryId: "wishes" };
  }
  return { category: "Quran", categoryId: "quran" };
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  const parsed = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function blogPostToArticle(post: BlogPost): Article {
  const { category, categoryId } = normalizeBlogCategory(post.categoryId || post.category);
  const readMinutes = post.readMinutes || calculateReadTime(post.htmlContent || post.content);
  const fallbackExcerpt =
    post.excerpt?.trim() ||
    stripHtml(post.htmlContent || post.content).slice(0, 180);

  return {
    id: post.id || `db-${post.slug}`,
    slug: post.slug,
    title: post.title,
    metaTitle: post.metaTitle || post.title,
    metaDescription: post.metaDescription || fallbackExcerpt,
    category,
    categoryId,
    excerpt: fallbackExcerpt,
    content: post.htmlContent || post.content || "",
    author: post.author || "AlMuslims Editorial Team",
    authorImg: "/favicon.png",
    authorRole: "Islamic Knowledge Team",
    isVerified: true,
    date: post.date,
    displayDate: formatDisplayDate(post.date),
    readTime: `${readMinutes} min read`,
    image: post.featureImage || "/assets/categories-hero.webp",
    level: "Beginner",
    isFeatured: false,
    noindex: Boolean(post.noindex),
    topics: post.tags && post.tags.length > 0 ? post.tags : [category],
    faqs: (post.faqs || [])
      .filter((f) => f.question?.trim() && f.answer?.trim())
      .map((f) => ({ q: f.question.trim(), a: f.answer.trim() })),
  };
}
