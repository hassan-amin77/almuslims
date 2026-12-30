import * as cheerio from "cheerio";
import { slugify } from "@/lib/blog-types";
import { normalizeInternalLinksInHtml } from "@/lib/blog-links";

export interface GeneratedTocItem {
  title: string;
  id: string;
  level: 2 | 3;
}

export function processArticleHtml(html: string): {
  html: string;
  toc: GeneratedTocItem[];
} {
  if (!html || !html.trim()) {
    return { html: "", toc: [] };
  }

  const linkNormalized = normalizeInternalLinksInHtml(html);
  const $ = cheerio.load(linkNormalized, null, false);
  const usedIds = new Set<string>();
  const toc: GeneratedTocItem[] = [];

  $("h2, h3").each((_, el) => {
    const $el = $(el);
    const title = $el.text().replace(/\s+/g, " ").trim();
    if (!title) return;

    let id = ($el.attr("id") || "").trim();
    if (!id) {
      id = slugify(title) || `section-${toc.length + 1}`;
    }

    let uniqueId = id;
    let suffix = 2;
    while (usedIds.has(uniqueId)) {
      uniqueId = `${id}-${suffix}`;
      suffix += 1;
    }
    usedIds.add(uniqueId);
    $el.attr("id", uniqueId);

    const tagName = (el as { tagName?: string }).tagName?.toLowerCase();
    toc.push({
      title,
      id: uniqueId,
      level: tagName === "h3" ? 3 : 2,
    });
  });

  return {
    html: $.html(),
    toc,
  };
}
