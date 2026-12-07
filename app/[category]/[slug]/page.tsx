import React from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { articles, getArticleCategoryPath, getArticleUrl } from "@/data/articles";
import ArticleView from "@/components/modules/blog/ArticleView";

interface PageProps {
  params: Promise<{ category: string; slug: string }>;
}

function findArticleByCategoryAndSlug(category: string, slug: string) {
  const normalizedCategory = category.toLowerCase().trim();
  return articles.find(
    (a) =>
      (a.slug === slug || String(a.id) === String(slug)) &&
      (getArticleCategoryPath(a.categoryId) === normalizedCategory ||
        a.categoryId.toLowerCase() === normalizedCategory ||
        a.category.toLowerCase().replace(/\s+/g, "-") === normalizedCategory)
  );
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { category, slug } = await params;
  const article = findArticleByCategoryAndSlug(category, slug);

  if (!article) {
    return {
      title: "Article Not Found — AlMuslims",
    };
  }

  const title = article.metaTitle || article.title;
  const description = article.metaDescription || article.excerpt;
  const canonicalUrl = `${getArticleUrl(article).replace(/\/$/, "")}/`;

  return {
    title,
    description,
    robots: article.noindex
      ? {
          index: false,
          follow: false,
          googleBot: {
            index: false,
            follow: false,
          },
        }
      : undefined,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      images: article.image ? [{ url: article.image }] : undefined,
    },
    twitter: {
      title,
      description,
      images: article.image ? [article.image] : undefined,
    },
  };
}

export default async function CategoryArticlePage({ params }: PageProps) {
  const { category, slug } = await params;

  if (category.toLowerCase() === "duas") {
    const legacyArticle = articles.find((a) => a.slug === slug || String(a.id) === String(slug));
    if (legacyArticle) {
      redirect(getArticleUrl(legacyArticle));
    }
  }

  const article = findArticleByCategoryAndSlug(category, slug);

  if (!article) {
    notFound();
  }

  return <ArticleView article={article} />;
}
