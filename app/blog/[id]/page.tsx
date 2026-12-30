import { redirect } from "next/navigation";
import { getArticleUrl } from "@/data/articles";
import { getPublicArticleBySlug } from "@/lib/blog-service";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function ArticleDetailRedirect({ params }: PageProps) {
  const { id } = await params;
  const article = await getPublicArticleBySlug(id);

  if (article) {
    redirect(getArticleUrl(article));
  } else {
    redirect("/categories");
  }
}
