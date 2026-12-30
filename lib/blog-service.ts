import { promises as fs } from "node:fs";
import path from "node:path";
import type { ObjectId } from "mongodb";
import { getBlogPostsCollection, isMongoConfigured } from "@/lib/db";
import {
  BlogPost,
  BlogFAQ,
  BlogStatus,
  blogPostToArticle,
  calculateReadTime,
  normalizeBlogCategory,
  slugify,
} from "@/lib/blog-types";
import { sanitizeBlogHtml } from "@/lib/blog-html";
import { articles as staticArticles, type Article, getArticleCategoryPath } from "@/data/articles";

const LOCAL_POSTS_PATH = path.join(process.cwd(), "data", "posts.json");
const CACHE_TTL_MS = 10_000;

interface CacheState {
  allPosts: BlogPost[] | null;
  expiresAt: number;
}

const globalForCache = globalThis as unknown as {
  _blogPostsCache?: CacheState;
};

function getCache(): CacheState {
  if (!globalForCache._blogPostsCache) {
    globalForCache._blogPostsCache = { allPosts: null, expiresAt: 0 };
  }
  return globalForCache._blogPostsCache;
}

export function invalidateBlogCache(): void {
  const cache = getCache();
  cache.allPosts = null;
  cache.expiresAt = 0;
}

interface MongoBlogDoc extends Omit<BlogPost, "id"> {
  _id?: ObjectId;
}

function sanitizeFaqs(faqs: unknown): BlogFAQ[] {
  if (!Array.isArray(faqs)) return [];
  return faqs
    .map((item) => ({
      question: typeof item?.question === "string" ? item.question.trim() : "",
      answer: typeof item?.answer === "string" ? item.answer.trim() : "",
    }))
    .filter((f) => f.question.length > 0 && f.answer.length > 0);
}

function sanitizeTags(tags: unknown): string[] {
  if (Array.isArray(tags)) {
    return tags
      .map((t) => (typeof t === "string" ? t.trim() : ""))
      .filter(Boolean);
  }
  if (typeof tags === "string") {
    return tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizePostRecord(raw: MongoBlogDoc): BlogPost {
  const { category, categoryId } = normalizeBlogCategory(raw.categoryId || raw.category);
  const htmlContent = sanitizeBlogHtml(raw.htmlContent || raw.content || "");
  const readMinutes = raw.readMinutes || calculateReadTime(htmlContent);

  return {
    id: raw._id ? String(raw._id) : raw.slug,
    slug: raw.slug,
    title: raw.title,
    excerpt: raw.excerpt || "",
    date: raw.date || new Date().toISOString().slice(0, 10),
    status: raw.status === "draft" ? "draft" : "published",
    noindex: Boolean(raw.noindex),
    readMinutes,
    featureImage: raw.featureImage || "/assets/categories-hero.webp",
    author: raw.author || "AlMuslims Editorial Team",
    category,
    categoryId,
    tags: sanitizeTags(raw.tags),
    metaTitle: raw.metaTitle || raw.title,
    metaDescription: raw.metaDescription || raw.excerpt || "",
    focusKeyword: raw.focusKeyword || "",
    content: raw.content || htmlContent,
    htmlContent,
    faqs: sanitizeFaqs(raw.faqs),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

async function readLocalPosts(): Promise<BlogPost[]> {
  try {
    const raw = await fs.readFile(LOCAL_POSTS_PATH, "utf8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizePostRecord).sort((a, b) => {
      const dateDiff = (b.date || "").localeCompare(a.date || "");
      if (dateDiff !== 0) return dateDiff;
      return (b.updatedAt || "").localeCompare(a.updatedAt || "");
    });
  } catch {
    return [];
  }
}

async function writeLocalPosts(posts: BlogPost[]): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_POSTS_PATH), { recursive: true });
  await fs.writeFile(LOCAL_POSTS_PATH, JSON.stringify(posts, null, 2), "utf8");
}

async function fetchAllPostsFromStore(): Promise<BlogPost[]> {
  const cache = getCache();
  const now = Date.now();
  if (cache.allPosts && cache.expiresAt > now) {
    return cache.allPosts;
  }

  let posts: BlogPost[] = [];
  let shouldCache = true;
  if (isMongoConfigured()) {
    try {
      const col = await getBlogPostsCollection<MongoBlogDoc>();
      const docs = await col
        .find({})
        .sort({ date: -1, updatedAt: -1, _id: -1 })
        .toArray();

      // If MongoDB is empty, seed from local data/posts.json if any exist
      if (docs.length === 0) {
        const localSeed = await readLocalPosts();
        if (localSeed.length > 0) {
          await col.insertMany(
            localSeed.map((item) => {
              const copy: Partial<BlogPost> = { ...item };
              delete copy.id;
              return copy as MongoBlogDoc;
            }),
            { ordered: false }
          ).catch(() => undefined);
          const reseeded = await col
            .find({})
            .sort({ date: -1, updatedAt: -1, _id: -1 })
            .toArray();
          posts = reseeded.map(normalizePostRecord);
        }
      } else {
        posts = docs.map(normalizePostRecord);
      }
    } catch (error) {
      shouldCache = false;
      console.error("MongoDB read failed, falling back to local posts:", error);
      posts = await readLocalPosts();
    }
  } else {
    posts = await readLocalPosts();
  }

  if (shouldCache) {
    cache.allPosts = posts;
    cache.expiresAt = now + CACHE_TTL_MS;
  }
  return posts;
}

export async function getAllPosts(includeDrafts = false): Promise<BlogPost[]> {
  const all = await fetchAllPostsFromStore();
  if (includeDrafts) return all;
  return all.filter((p) => p.status === "published");
}

export async function getPostBySlug(slug: string, includeDrafts = false): Promise<BlogPost | null> {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug) return null;
  const all = await getAllPosts(includeDrafts);
  return all.find((p) => p.slug.toLowerCase() === cleanSlug) || null;
}

export interface PostInput {
  title: string;
  slug?: string;
  excerpt?: string;
  date?: string;
  status?: BlogStatus;
  noindex?: boolean;
  featureImage?: string;
  author?: string;
  category: string;
  tags?: string[] | string;
  metaTitle?: string;
  metaDescription?: string;
  focusKeyword?: string;
  content?: string;
  htmlContent?: string;
  faqs?: BlogFAQ[];
}

function asCleanString(value: unknown, maxLen = 5000): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

function buildPostDocument(input: PostInput): Omit<BlogPost, "id"> {
  const title = asCleanString(input.title, 300);
  if (!title) {
    throw new Error("Title is required.");
  }

  const slug = slugify(asCleanString(input.slug, 200) || title);
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
    throw new Error("A valid slug is required.");
  }

  const { category, categoryId } = normalizeBlogCategory(asCleanString(input.category, 50));
  const rawHtml =
    typeof input.htmlContent === "string"
      ? input.htmlContent
      : typeof input.content === "string"
        ? input.content
        : "";
  const htmlContent = sanitizeBlogHtml(rawHtml);
  const readMinutes = calculateReadTime(htmlContent);
  const nowIso = new Date().toISOString();
  const rawDate = asCleanString(input.date, 20);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : nowIso.slice(0, 10);
  const excerpt = asCleanString(input.excerpt, 1000);
  const rawFeatureImage = asCleanString(input.featureImage, 1000);
  const featureImage =
    rawFeatureImage && !/^\s*(javascript|vbscript|data:text\/html)/i.test(rawFeatureImage)
      ? rawFeatureImage
      : "/assets/categories-hero.webp";

  return {
    slug,
    title,
    excerpt,
    date,
    status: input.status === "draft" ? "draft" : "published",
    noindex: Boolean(input.noindex),
    readMinutes,
    featureImage,
    author: asCleanString(input.author, 150) || "AlMuslims Editorial Team",
    category,
    categoryId,
    tags: sanitizeTags(input.tags),
    metaTitle: asCleanString(input.metaTitle, 300) || title,
    metaDescription: asCleanString(input.metaDescription, 500) || excerpt,
    focusKeyword: asCleanString(input.focusKeyword, 150),
    content: htmlContent,
    htmlContent,
    faqs: sanitizeFaqs(input.faqs),
    updatedAt: nowIso,
  };
}

function ensureSlugNotStaticConflict(slug: string): void {
  const conflict = staticArticles.some((a) => a.slug.toLowerCase() === slug.toLowerCase());
  if (conflict) {
    throw new Error(`Slug "${slug}" already exists in static articles. Please choose a unique slug.`);
  }
}

export async function createPost(input: PostInput): Promise<BlogPost> {
  const doc = buildPostDocument(input);
  ensureSlugNotStaticConflict(doc.slug);

  if (isMongoConfigured()) {
    const col = await getBlogPostsCollection<MongoBlogDoc>();
    const existing = await col.findOne({ slug: doc.slug });
    if (existing) {
      throw new Error(`A post with slug "${doc.slug}" already exists.`);
    }
    const result = await col.insertOne(doc as MongoBlogDoc);
    invalidateBlogCache();
    return normalizePostRecord({ ...doc, _id: result.insertedId });
  }

  const localPosts = await readLocalPosts();
  if (localPosts.some((p) => p.slug.toLowerCase() === doc.slug.toLowerCase())) {
    throw new Error(`A post with slug "${doc.slug}" already exists.`);
  }
  const created: BlogPost = { ...doc, id: doc.slug };
  await writeLocalPosts([created, ...localPosts]);
  invalidateBlogCache();
  return created;
}

export async function updatePost(currentSlug: string, input: PostInput): Promise<BlogPost | null> {
  const doc = buildPostDocument(input);
  if (doc.slug !== currentSlug) {
    ensureSlugNotStaticConflict(doc.slug);
  }

  if (isMongoConfigured()) {
    const col = await getBlogPostsCollection<MongoBlogDoc>();
    const existing = await col.findOne({ slug: currentSlug });
    if (!existing) return null;

    if (doc.slug !== currentSlug) {
      const slugTaken = await col.findOne({ slug: doc.slug });
      if (slugTaken) {
        throw new Error(`A post with slug "${doc.slug}" already exists.`);
      }
    }

    await col.updateOne({ slug: currentSlug }, { $set: doc });
    invalidateBlogCache();
    return normalizePostRecord({ ...doc, _id: existing._id });
  }

  const localPosts = await readLocalPosts();
  const idx = localPosts.findIndex((p) => p.slug.toLowerCase() === currentSlug.toLowerCase());
  if (idx === -1) return null;

  if (
    doc.slug !== currentSlug &&
    localPosts.some((p) => p.slug.toLowerCase() === doc.slug.toLowerCase())
  ) {
    throw new Error(`A post with slug "${doc.slug}" already exists.`);
  }

  const updated: BlogPost = { ...doc, id: localPosts[idx].id || doc.slug };
  localPosts[idx] = updated;
  await writeLocalPosts(localPosts);
  invalidateBlogCache();
  return updated;
}

export async function deletePost(slug: string): Promise<boolean> {
  if (isMongoConfigured()) {
    const col = await getBlogPostsCollection<MongoBlogDoc>();
    const result = await col.deleteOne({ slug });
    invalidateBlogCache();
    return result.deletedCount > 0;
  }

  const localPosts = await readLocalPosts();
  const next = localPosts.filter((p) => p.slug.toLowerCase() !== slug.toLowerCase());
  if (next.length === localPosts.length) return false;
  await writeLocalPosts(next);
  invalidateBlogCache();
  return true;
}

// ─── Public Storefront Merged Helpers (Dynamic DB Posts + Untouched Static Articles) ───

export async function getPublicCombinedArticles(): Promise<Article[]> {
  const dbPosts = await getAllPosts(false);
  const dynamicArticles = dbPosts.map(blogPostToArticle);

  const dynamicSlugs = new Set(dynamicArticles.map((a) => a.slug.toLowerCase()));
  const filteredStatic = staticArticles.filter(
    (a) => !dynamicSlugs.has(a.slug.toLowerCase())
  );

  // Dynamic posts are already sorted newest-first; merge and sort by date descending
  return [...dynamicArticles, ...filteredStatic].sort((a, b) => {
    const dateDiff = new Date(b.date).getTime() - new Date(a.date).getTime();
    if (dateDiff !== 0) return dateDiff;
    const aDynamic = !a.id.match(/^\d+$/) ? 1 : 0;
    const bDynamic = !b.id.match(/^\d+$/) ? 1 : 0;
    if (bDynamic !== aDynamic) return bDynamic - aDynamic;
    return Number(b.id || 0) - Number(a.id || 0);
  });
}

export async function getPublicArticleByCategoryAndSlug(
  category: string,
  slug: string
): Promise<Article | null> {
  const normalizedCategory = category.toLowerCase().trim();
  const all = await getPublicCombinedArticles();

  return (
    all.find(
      (a) =>
        (a.slug === slug || String(a.id) === String(slug)) &&
        (getArticleCategoryPath(a.categoryId) === normalizedCategory ||
          a.categoryId.toLowerCase() === normalizedCategory ||
          a.category.toLowerCase().replace(/\s+/g, "-") === normalizedCategory)
    ) || null
  );
}

export async function getPublicArticleBySlug(slug: string): Promise<Article | null> {
  const all = await getPublicCombinedArticles();
  return all.find((a) => a.slug === slug || String(a.id) === String(slug)) || null;
}
