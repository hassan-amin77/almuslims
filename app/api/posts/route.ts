import { NextResponse } from "next/server";
import { getPublicCombinedArticles } from "@/lib/blog-service";
import { getArticleUrl } from "@/data/articles";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const all = await getPublicCombinedArticles();
    const items = all.map((a) => ({
      id: a.id,
      slug: a.slug,
      title: a.title,
      category: a.category,
      categoryId: a.categoryId,
      excerpt: a.excerpt,
      url: getArticleUrl(a),
      date: a.date,
      displayDate: a.displayDate,
      readTime: a.readTime,
      image: a.image,
    }));
    return NextResponse.json({ articles: items });
  } catch (error) {
    console.error("GET /api/posts error:", error);
    return NextResponse.json({ articles: [] }, { status: 500 });
  }
}
