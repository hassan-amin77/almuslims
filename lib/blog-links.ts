const DEFAULT_SITE_HOSTS = [
  "almuslims.com",
  "www.almuslims.com",
  "localhost",
  "127.0.0.1",
];

function getSiteHosts(): Set<string> {
  const hosts = new Set(DEFAULT_SITE_HOSTS);
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL;
  if (baseUrl) {
    try {
      const parsed = new URL(baseUrl);
      hosts.add(parsed.hostname.toLowerCase());
      if (parsed.hostname.startsWith("www.")) {
        hosts.add(parsed.hostname.slice(4).toLowerCase());
      } else {
        hosts.add(`www.${parsed.hostname.toLowerCase()}`);
      }
    } catch {
      // ignore invalid env URL
    }
  }
  return hosts;
}

export function normalizeLinkHref(href: string): {
  href: string;
  isInternal: boolean;
} {
  const trimmed = (href || "").trim();
  if (!trimmed) {
    return { href: "#", isInternal: true };
  }

  if (trimmed.startsWith("/") || trimmed.startsWith("#")) {
    return { href: trimmed, isInternal: true };
  }

  // Block dangerous script/data schemes
  if (/^(javascript|vbscript|data):/i.test(trimmed)) {
    return { href: "#", isInternal: true };
  }

  if (trimmed.startsWith("mailto:") || trimmed.startsWith("tel:")) {
    return { href: trimmed, isInternal: false };
  }

  try {
    const url = new URL(trimmed);
    const hosts = getSiteHosts();
    if (hosts.has(url.hostname.toLowerCase())) {
      const relative = `${url.pathname || "/"}${url.search || ""}${url.hash || ""}`;
      return { href: relative, isInternal: true };
    }
    return { href: trimmed, isInternal: false };
  } catch {
    // Handle relative-like strings without protocol
    if (!/^[a-z]+:/i.test(trimmed)) {
      return { href: trimmed.startsWith("/") ? trimmed : `/${trimmed}`, isInternal: true };
    }
    return { href: trimmed, isInternal: false };
  }
}

export function normalizeInternalLinksInHtml(html: string): string {
  if (!html) return html;

  return html.replace(/<a\b([^>]*?)>/gi, (fullMatch, attrs: string) => {
    const hrefMatch = attrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    if (!hrefMatch) return fullMatch;

    const rawHref = hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? "";
    const { href, isInternal } = normalizeLinkHref(rawHref);

    // Strip existing href, target, and rel so we rebuild them cleanly
    const cleanedAttrs = attrs
      .replace(/\bhref\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
      .replace(/\btarget\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
      .replace(/\brel\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
      .trim();

    const safeHref = href.replace(/"/g, "&quot;");
    const attrParts = [`href="${safeHref}"`];
    if (cleanedAttrs) {
      attrParts.push(cleanedAttrs);
    }

    if (!isInternal && /^https?:\/\//i.test(href)) {
      attrParts.push('target="_blank"', 'rel="noopener noreferrer"');
    }

    return `<a ${attrParts.join(" ")}>`;
  });
}
