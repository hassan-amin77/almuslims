import * as cheerio from "cheerio";
import { slugify } from "@/lib/blog-types";
import { normalizeInternalLinksInHtml } from "@/lib/blog-links";

export interface GeneratedTocItem {
  title: string;
  id: string;
  level: 2 | 3;
}

const DANGEROUS_TAGS = "script, iframe, object, embed, form, input, button, textarea, select, base, meta, link, style";

export function sanitizeBlogHtml(html: string): string {
  if (!html || !html.trim()) return "";
  const $ = cheerio.load(html, null, false);

  $(DANGEROUS_TAGS).remove();

  // Unwrap invalid <b>/<strong> wrappers around block elements (e.g. Google Docs paste artifact)
  $("b, strong").each((_, el) => {
    const $el = $(el);
    if (
      $el.find("p, h1, h2, h3, h4, h5, h6, ul, ol, li, blockquote, table, hr, div")
        .length > 0
    ) {
      $el.replaceWith($el.contents());
    }
  });

  $("*").each((_, el) => {
    const attribs = (el as { attribs?: Record<string, string> }).attribs;
    if (!attribs) return;
    const $el = $(el);

    for (const [attrName, attrValue] of Object.entries(attribs)) {
      const lowerName = attrName.toLowerCase();
      if (lowerName.startsWith("on") || lowerName === "srcdoc") {
        $el.removeAttr(attrName);
        continue;
      }
      if (
        (lowerName === "href" || lowerName === "src" || lowerName === "xlink:href") &&
        /^\s*(javascript|vbscript|data:text\/html)/i.test(attrValue || "")
      ) {
        $el.removeAttr(attrName);
      }
    }
  });

  return normalizeInternalLinksInHtml($.html());
}

export function processArticleHtml(html: string): {
  html: string;
  toc: GeneratedTocItem[];
} {
  if (!html || !html.trim()) {
    return { html: "", toc: [] };
  }

  const sanitized = sanitizeBlogHtml(html);
  const $ = cheerio.load(sanitized, null, false);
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
