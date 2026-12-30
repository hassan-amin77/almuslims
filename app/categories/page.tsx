import React from "react";
import CategoriesClient from "@/components/modules/blog/CategoriesClient";
import { getPublicCombinedArticles } from "@/lib/blog-service";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CategoriesPage() {
  const allArticles = await getPublicCombinedArticles();
  return <CategoriesClient initialArticles={allArticles} />;
}
