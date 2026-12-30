import React from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getArticleUrl } from "@/data/articles";
import {
  getPublicArticleByCategoryAndSlug,
  getPublicArticleBySlug,
  getPublicCombinedArticles,
} from "@/lib/blog-service";
import { processArticleHtml } from "@/lib/blog-html";
import ArticleView from "@/components/modules/blog/ArticleView";
import {
  BlogPostingJsonLd,
  BreadcrumbJsonLd,
  FAQPageJsonLd,
} from "@/components/seo/JsonLd";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface PageProps {
  params: Promise<{ category: string; slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { category, slug } = await params;
  const article = await getPublicArticleByCategoryAndSlug(category, slug);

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
      : {
          index: true,
          follow: true,
        },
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
    const legacyArticle = await getPublicArticleBySlug(slug);
    if (legacyArticle) {
      redirect(getArticleUrl(legacyArticle));
    }
  }

  const article = await getPublicArticleByCategoryAndSlug(category, slug);

  if (!article) {
    notFound();
  }

  const { html: processedHtml, toc } = processArticleHtml(article.content);
  const allArticles = await getPublicCombinedArticles();

  const primaryRelated = allArticles
    .filter((a) => a.id !== article.id && a.slug !== article.slug)
    .filter((a) => a.categoryId === article.categoryId);

  let relatedArticles = primaryRelated.slice(0, 3);
  if (relatedArticles.length < 3) {
    const used = new Set(relatedArticles.map((a) => a.slug));
    const extras = allArticles.filter(
      (a) => a.slug !== article.slug && !used.has(a.slug)
    );
    relatedArticles = [...relatedArticles, ...extras].slice(0, 3);
  }

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://almuslims.com";
  const articlePath = `${getArticleUrl(article).replace(/\/$/, "")}/`;
  const fullUrl = `${baseUrl}${articlePath}`;

  const breadcrumbs = [
    { name: "Home", url: baseUrl },
    {
      name: article.category,
      url: `${baseUrl}/categories?category=${article.categoryId}`,
    },
    { name: article.title, url: fullUrl },
  ];

  const enrichedArticle = {
    ...article,
    content: processedHtml,
    tableOfContents:
      article.tableOfContents && article.tableOfContents.length > 0
        ? article.tableOfContents
        : toc,
  };

  return (
    <>
      <BlogPostingJsonLd
        title={article.metaTitle || article.title}
        excerpt={article.metaDescription || article.excerpt}
        image={article.image}
        datePublished={article.date}
        author={article.author}
        url={fullUrl}
        category={article.category}
      />
      <BreadcrumbJsonLd items={breadcrumbs} />
      {article.faqs && article.faqs.length > 0 && (
        <FAQPageJsonLd faqs={article.faqs} />
      )}
      <ArticleView
        article={enrichedArticle}
        relatedArticles={relatedArticles}
      />
    </>
  );
}
