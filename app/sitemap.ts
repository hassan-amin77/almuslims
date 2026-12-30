import { MetadataRoute } from "next";
import { getArticleUrl } from "@/data/articles";
import { getPublicCombinedArticles } from "@/lib/blog-service";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://almuslims.com";

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}` },
    { url: `${baseUrl}/categories/` },
    { url: `${baseUrl}/holy-quran/` },
    { url: `${baseUrl}/dua-collection/` },
    { url: `${baseUrl}/seerah/` },
    { url: `${baseUrl}/names-of-allah/` },
    { url: `${baseUrl}/prayer-times/` },
    { url: `${baseUrl}/about-us/` },
    { url: `${baseUrl}/contact/` },
    { url: `${baseUrl}/privacy-policy/` },
    { url: `${baseUrl}/terms-and-conditions/` },
  ];

  const allArticles = await getPublicCombinedArticles();

  const articleRoutes: MetadataRoute.Sitemap = allArticles
    .filter((article) => !article.noindex)
    .map((article) => {
      const articlePath = getArticleUrl(article).replace(/\/$/, "");
      return {
        url: `${baseUrl}${articlePath}/`,
      };
    });

  return [...staticRoutes, ...articleRoutes];
}
