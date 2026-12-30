"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  FaBold,
  FaItalic,
  FaUnderline,
  FaListUl,
  FaListOl,
  FaQuoteRight,
  FaLink,
  FaImage,
  FaTable,
  FaMinus,
  FaUndo,
  FaRedo,
  FaRemoveFormat,
  FaCode,
} from "react-icons/fa";
import { normalizeInternalLinksInHtml, normalizeLinkHref } from "@/lib/blog-links";
import { stripHtml } from "@/lib/blog-types";

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function convertInlineMarkdown(line: string): string {
  return line
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label: string, rawHref: string) => {
      const { href, isInternal } = normalizeLinkHref(rawHref);
      const attrs = isInternal
        ? `href="${escapeHtml(href)}"`
        : `href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer"`;
      return `<a ${attrs}>${escapeHtml(label)}</a>`;
    })
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/__([^_]+)__/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
}

function looksLikeMarkdown(text: string): boolean {
  return /(^|\n)\s{0,3}(#{1,3}\s+|[-*]\s+|\d+\.\s+|>\s+|\|.*\|)|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)/m.test(
    text
  );
}

function markdownToCleanHtml(md: string): string {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i += 1;
      continue;
    }

    if (/^---+$/.test(line)) {
      out.push("<hr />");
      i += 1;
      continue;
    }

    const h3 = line.match(/^###\s+(.+)$/);
    if (h3) {
      out.push(`<h3>${convertInlineMarkdown(h3[1])}</h3>`);
      i += 1;
      continue;
    }

    const h2 = line.match(/^#{1,2}\s+(.+)$/);
    if (h2) {
      out.push(`<h2>${convertInlineMarkdown(h2[1])}</h2>`);
      i += 1;
      continue;
    }

    if (line.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(convertInlineMarkdown(lines[i].trim().replace(/^>\s?/, "")));
        i += 1;
      }
      out.push(`<blockquote>${quoteLines.join(" ")}</blockquote>`);
      continue;
    }

    if (/^\|.*\|$/.test(line)) {
      const rows: string[][] = [];
      while (i < lines.length && /^\|.*\|$/.test(lines[i].trim())) {
        const cells = lines[i]
          .trim()
          .slice(1, -1)
          .split("|")
          .map((c) => c.trim());
        rows.push(cells);
        i += 1;
      }
      if (rows.length > 0) {
        const hasSep = rows[1]?.every((c) => /^:?-{3,}:?$/.test(c));
        const header = rows[0];
        const body = hasSep ? rows.slice(2) : rows.slice(1);
        out.push(
          `<table><thead><tr>${header
            .map((h) => `<th>${convertInlineMarkdown(h)}</th>`)
            .join("")}</tr></thead><tbody>${body
            .map(
              (r) =>
                `<tr>${r.map((c) => `<td>${convertInlineMarkdown(c)}</td>`).join("")}</tr>`
            )
            .join("")}</tbody></table>`
        );
      }
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(convertInlineMarkdown(lines[i].trim().replace(/^[-*]\s+/, "")));
        i += 1;
      }
      out.push(`<ul>${items.map((item) => `<li>${item}</li>`).join("")}</ul>`);
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(convertInlineMarkdown(lines[i].trim().replace(/^\d+\.\s+/, "")));
        i += 1;
      }
      out.push(`<ol>${items.map((item) => `<li>${item}</li>`).join("")}</ol>`);
      continue;
    }

    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,3}\s+|[-*]\s+|\d+\.\s+|>\s+|\|.*\|$|---+$)/.test(lines[i].trim())
    ) {
      paraLines.push(convertInlineMarkdown(lines[i].trim()));
      i += 1;
    }
    out.push(`<p>${paraLines.join(" ")}</p>`);
  }

  return normalizeInternalLinksInHtml(out.join("\n"));
}

function cleanPastedRichHtml(rawHtml: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, "text/html");
  const allowedTags = new Set([
    "P",
    "H2",
    "H3",
    "H4",
    "STRONG",
    "B",
    "EM",
    "I",
    "U",
    "UL",
    "OL",
    "LI",
    "BLOCKQUOTE",
    "A",
    "TABLE",
    "THEAD",
    "TBODY",
    "TR",
    "TH",
    "TD",
    "HR",
    "BR",
    "IMG",
  ]);

  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return escapeHtml(node.textContent || "");
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return "";
    }

    const el = node as HTMLElement;
    let tag = el.tagName.toUpperCase();

    if (tag === "STYLE" || tag === "SCRIPT" || tag === "META" || tag === "LINK") {
      return "";
    }

    if (tag === "H1") tag = "H2";
    if (tag === "DIV") tag = "P";

    // Unwrap Google Docs' outer <b style="font-weight:normal" id="docs-internal-guid-..."> wrapper
    if (tag === "B" || tag === "STRONG") {
      const fontWeight = (el.style?.fontWeight || "").toLowerCase().trim();
      const isGoogleDocsGuid = (el.id || "").startsWith("docs-internal-guid-");
      const numericWeight = Number(fontWeight);
      const isNotBold =
        isGoogleDocsGuid ||
        fontWeight === "normal" ||
        fontWeight === "lighter" ||
        (!Number.isNaN(numericWeight) && numericWeight > 0 && numericWeight < 600);

      const inner = Array.from(el.childNodes).map(walk).join("");
      if (!inner) return "";

      const containsBlockElements = /<(p|h[1-6]|ul|ol|li|blockquote|table|hr)\b/i.test(inner);
      if (isNotBold || containsBlockElements) {
        return inner;
      }
      return `<strong>${inner}</strong>`;
    }

    // Handle Google Docs bold/italic spans
    if (tag === "SPAN") {
      const weight = (el.style?.fontWeight || "").toLowerCase().trim();
      const style = (el.style?.fontStyle || "").toLowerCase().trim();
      const textDecoration = (el.style?.textDecoration || "").toLowerCase().trim();
      const inner = Array.from(el.childNodes).map(walk).join("");
      if (!inner) return "";
      let wrapped = inner;
      const numericWeight = Number(weight);
      if (
        weight === "bold" ||
        weight === "bolder" ||
        (!Number.isNaN(numericWeight) && numericWeight >= 600)
      ) {
        wrapped = `<strong>${wrapped}</strong>`;
      }
      if (style === "italic") {
        wrapped = `<em>${wrapped}</em>`;
      }
      if (textDecoration.includes("underline") && !el.closest("a")) {
        wrapped = `<u>${wrapped}</u>`;
      }
      return wrapped;
    }

    if (!allowedTags.has(tag)) {
      return Array.from(el.childNodes).map(walk).join("");
    }

    if (tag === "BR") return "<br />";
    if (tag === "HR") return "<hr />";

    if (tag === "IMG") {
      const src = el.getAttribute("src");
      if (!src) return "";
      const alt = el.getAttribute("alt") || "Article image";
      return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" />`;
    }

    const inner = Array.from(el.childNodes).map(walk).join("").trim();
    if (!inner && tag !== "TD" && tag !== "TH") {
      return "";
    }

    if (tag === "A") {
      const href = el.getAttribute("href") || "#";
      const { href: normalized, isInternal } = normalizeLinkHref(href);
      const attrs = isInternal
        ? `href="${escapeHtml(normalized)}"`
        : `href="${escapeHtml(normalized)}" target="_blank" rel="noopener noreferrer"`;
      return `<a ${attrs}>${inner}</a>`;
    }

    const lower = tag.toLowerCase();
    const mapped = lower === "b" ? "strong" : lower === "i" ? "em" : lower;
    if (mapped === "p" && el.getAttribute("dir")?.toLowerCase() === "rtl") {
      return `<p dir="rtl" class="text-2xl font-arabic leading-loose text-right">${inner}</p>`;
    }
    return `<${mapped}>${inner}</${mapped}>`;
  };

  const cleaned = Array.from(doc.body.childNodes).map(walk).join("\n");
  return normalizeInternalLinksInHtml(cleaned);
}

export default function RichTextEditor({ value, onChange }: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [sourceMode, setSourceMode] = useState(false);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkText, setLinkText] = useState("");
  const [uploadingInline, setUploadingInline] = useState(false);
  const savedRangeRef = useRef<Range | null>(null);

  useEffect(() => {
    if (!sourceMode && editorRef.current && editorRef.current.innerHTML !== value) {
      editorRef.current.innerHTML = value || "";
    }
  }, [value, sourceMode]);

  const emitChange = () => {
    if (!editorRef.current) return;
    const normalized = normalizeInternalLinksInHtml(editorRef.current.innerHTML);
    onChange(normalized);
  };

  const exec = (command: string, commandValue?: string) => {
    if (sourceMode) return;
    editorRef.current?.focus();
    document.execCommand(command, false, commandValue);
    emitChange();
  };

  const insertHtmlAtCursor = (html: string) => {
    editorRef.current?.focus();
    document.execCommand("insertHTML", false, html);
    emitChange();
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const html = e.clipboardData.getData("text/html");
    const plain = e.clipboardData.getData("text/plain");

    if (html && html.trim()) {
      e.preventDefault();
      const cleaned = cleanPastedRichHtml(html);
      insertHtmlAtCursor(cleaned);
      return;
    }

    if (plain && looksLikeMarkdown(plain)) {
      e.preventDefault();
      const converted = markdownToCleanHtml(plain);
      insertHtmlAtCursor(converted);
    }
  };

  const openLinkModal = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
      setLinkText(sel.toString());
    } else {
      savedRangeRef.current = null;
      setLinkText("");
    }
    setLinkUrl("");
    setLinkModalOpen(true);
  };

  const applyLink = () => {
    if (!linkUrl.trim()) {
      setLinkModalOpen(false);
      return;
    }
    const { href, isInternal } = normalizeLinkHref(linkUrl);
    const label = escapeHtml(linkText.trim() || href);
    const attrs = isInternal
      ? `href="${escapeHtml(href)}"`
      : `href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer"`;

    if (savedRangeRef.current && editorRef.current) {
      editorRef.current.focus();
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(savedRangeRef.current);
    }

    insertHtmlAtCursor(`<a ${attrs}>${label}</a>`);
    setLinkModalOpen(false);
  };

  const handleInlineImageUpload = async (file: File) => {
    setUploadingInline(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (res.ok && data.url) {
        insertHtmlAtCursor(`<img src="${escapeHtml(data.url)}" alt="${escapeHtml(file.name.replace(/\.[^.]+$/, ""))}" />`);
      }
    } finally {
      setUploadingInline(false);
    }
  };

  const insertTable = () => {
    insertHtmlAtCursor(
      `<table><thead><tr><th>Column 1</th><th>Column 2</th></tr></thead><tbody><tr><td>Value 1</td><td>Value 2</td></tr></tbody></table><p><br /></p>`
    );
  };

  const insertArabicRtlBlock = () => {
    insertHtmlAtCursor(
      `<p class="text-2xl font-arabic leading-loose text-right" dir="rtl">اكتب النص العربي أو الأردو هنا</p><p><br /></p>`
    );
  };

  const plainText = stripHtml(value);
  const wordCount = plainText ? plainText.split(/\s+/).filter(Boolean).length : 0;
  const charCount = plainText.length;

  return (
    <div className="border border-[#EBE3D5] rounded-2xl overflow-hidden bg-white">
      <input
        ref={imageInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,image/avif"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleInlineImageUpload(file);
          e.target.value = "";
        }}
      />

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1 p-2.5 bg-[#FAF7F2] border-b border-[#EBE3D5]">
        <button
          type="button"
          onClick={() => exec("bold")}
          disabled={sourceMode}
          className="p-2 rounded-lg text-xs text-gray-700 hover:bg-white hover:text-[#0A3A2F] disabled:opacity-40 cursor-pointer"
          title="Bold"
        >
          <FaBold />
        </button>
        <button
          type="button"
          onClick={() => exec("italic")}
          disabled={sourceMode}
          className="p-2 rounded-lg text-xs text-gray-700 hover:bg-white hover:text-[#0A3A2F] disabled:opacity-40 cursor-pointer"
          title="Italic"
        >
          <FaItalic />
        </button>
        <button
          type="button"
          onClick={() => exec("underline")}
          disabled={sourceMode}
          className="p-2 rounded-lg text-xs text-gray-700 hover:bg-white hover:text-[#0A3A2F] disabled:opacity-40 cursor-pointer"
          title="Underline"
        >
          <FaUnderline />
        </button>

        <span className="w-px h-5 bg-[#E2D9C8] mx-1" />

        <button
          type="button"
          onClick={() => exec("formatBlock", "H2")}
          disabled={sourceMode}
          className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-gray-700 hover:bg-white hover:text-[#0A3A2F] disabled:opacity-40 cursor-pointer"
          title="Heading 2"
        >
          H2
        </button>
        <button
          type="button"
          onClick={() => exec("formatBlock", "H3")}
          disabled={sourceMode}
          className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-gray-700 hover:bg-white hover:text-[#0A3A2F] disabled:opacity-40 cursor-pointer"
          title="Heading 3"
        >
          H3
        </button>
        <button
          type="button"
          onClick={() => exec("formatBlock", "P")}
          disabled={sourceMode}
          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-gray-700 hover:bg-white hover:text-[#0A3A2F] disabled:opacity-40 cursor-pointer"
          title="Paragraph"
        >
          P
        </button>

        <span className="w-px h-5 bg-[#E2D9C8] mx-1" />

        <button
          type="button"
          onClick={() => exec("insertUnorderedList")}
          disabled={sourceMode}
          className="p-2 rounded-lg text-xs text-gray-700 hover:bg-white hover:text-[#0A3A2F] disabled:opacity-40 cursor-pointer"
          title="Bullet List"
        >
          <FaListUl />
        </button>
        <button
          type="button"
          onClick={() => exec("insertOrderedList")}
          disabled={sourceMode}
          className="p-2 rounded-lg text-xs text-gray-700 hover:bg-white hover:text-[#0A3A2F] disabled:opacity-40 cursor-pointer"
          title="Numbered List"
        >
          <FaListOl />
        </button>
        <button
          type="button"
          onClick={() => exec("formatBlock", "BLOCKQUOTE")}
          disabled={sourceMode}
          className="p-2 rounded-lg text-xs text-gray-700 hover:bg-white hover:text-[#0A3A2F] disabled:opacity-40 cursor-pointer"
          title="Blockquote"
        >
          <FaQuoteRight />
        </button>

        <span className="w-px h-5 bg-[#E2D9C8] mx-1" />

        <button
          type="button"
          onClick={openLinkModal}
          disabled={sourceMode}
          className="p-2 rounded-lg text-xs text-gray-700 hover:bg-white hover:text-[#0A3A2F] disabled:opacity-40 cursor-pointer"
          title="Insert Link"
        >
          <FaLink />
        </button>
        <button
          type="button"
          onClick={() => imageInputRef.current?.click()}
          disabled={sourceMode || uploadingInline}
          className="p-2 rounded-lg text-xs text-gray-700 hover:bg-white hover:text-[#0A3A2F] disabled:opacity-40 cursor-pointer"
          title="Upload Inline Image"
        >
          <FaImage />
        </button>
        <button
          type="button"
          onClick={insertTable}
          disabled={sourceMode}
          className="p-2 rounded-lg text-xs text-gray-700 hover:bg-white hover:text-[#0A3A2F] disabled:opacity-40 cursor-pointer"
          title="Insert Table"
        >
          <FaTable />
        </button>
        <button
          type="button"
          onClick={() => exec("insertHorizontalRule")}
          disabled={sourceMode}
          className="p-2 rounded-lg text-xs text-gray-700 hover:bg-white hover:text-[#0A3A2F] disabled:opacity-40 cursor-pointer"
          title="Horizontal Rule"
        >
          <FaMinus />
        </button>
        <button
          type="button"
          onClick={insertArabicRtlBlock}
          disabled={sourceMode}
          className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-[#0A3A2F] bg-amber-50 border border-amber-200 hover:bg-amber-100 disabled:opacity-40 cursor-pointer"
          title="Insert Arabic / Urdu RTL Block"
        >
          RTL عربي
        </button>

        <span className="w-px h-5 bg-[#E2D9C8] mx-1" />

        <button
          type="button"
          onClick={() => exec("undo")}
          disabled={sourceMode}
          className="p-2 rounded-lg text-xs text-gray-700 hover:bg-white hover:text-[#0A3A2F] disabled:opacity-40 cursor-pointer"
          title="Undo"
        >
          <FaUndo />
        </button>
        <button
          type="button"
          onClick={() => exec("redo")}
          disabled={sourceMode}
          className="p-2 rounded-lg text-xs text-gray-700 hover:bg-white hover:text-[#0A3A2F] disabled:opacity-40 cursor-pointer"
          title="Redo"
        >
          <FaRedo />
        </button>
        <button
          type="button"
          onClick={() => exec("removeFormat")}
          disabled={sourceMode}
          className="p-2 rounded-lg text-xs text-gray-700 hover:bg-white hover:text-[#0A3A2F] disabled:opacity-40 cursor-pointer"
          title="Clear Formatting"
        >
          <FaRemoveFormat />
        </button>

        <button
          type="button"
          onClick={() => setSourceMode((prev) => !prev)}
          className={`ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            sourceMode
              ? "bg-[#0A3A2F] text-white"
              : "bg-white border border-gray-200 text-gray-700 hover:border-[#0A3A2F]"
          }`}
        >
          <FaCode />
          <span>{sourceMode ? "Visual Editor" : "HTML Source"}</span>
        </button>
      </div>

      {/* Link Modal */}
      {linkModalOpen && (
        <div className="p-4 bg-amber-50/70 border-b border-amber-200 flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
          <div className="flex-1">
            <label className="block text-[11px] font-bold text-gray-600 mb-1">
              Link Text
            </label>
            <input
              type="text"
              value={linkText}
              onChange={(e) => setLinkText(e.target.value)}
              placeholder="Anchor text"
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-gray-200 bg-white"
            />
          </div>
          <div className="flex-1">
            <label className="block text-[11px] font-bold text-gray-600 mb-1">
              URL (almuslims.com URLs auto-convert to relative paths)
            </label>
            <input
              type="text"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="/holy-quran/surah-al-mulk or https://..."
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-gray-200 bg-white"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={applyLink}
              className="px-4 py-1.5 rounded-lg bg-[#0A3A2F] text-white text-xs font-bold cursor-pointer"
            >
              Insert
            </button>
            <button
              type="button"
              onClick={() => setLinkModalOpen(false)}
              className="px-3 py-1.5 rounded-lg bg-white border border-gray-200 text-gray-600 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Editor Surface */}
      {sourceMode ? (
        <textarea
          value={value}
          onChange={(e) => onChange(normalizeInternalLinksInHtml(e.target.value))}
          rows={18}
          className="w-full p-5 font-mono text-xs text-gray-800 focus:outline-none resize-y min-h-[420px]"
          placeholder="<h2>Section Heading</h2><p>Write or paste HTML here...</p>"
        />
      ) : (
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={emitChange}
          onPaste={handlePaste}
          className="prose prose-lg max-w-none prose-emerald text-gray-800 article-body p-5 sm:p-6 min-h-[420px] max-h-[680px] overflow-y-auto focus:outline-none"
        />
      )}

      {/* Footer Counter */}
      <div className="px-4 py-2.5 bg-[#FAF7F2] border-t border-[#EBE3D5] flex items-center justify-between text-[11px] text-gray-500">
        <span>Smart Paste enabled: Google Docs, Word &amp; Markdown auto-clean</span>
        <span className="font-semibold text-[#0A3A2F]">
          {wordCount} words · {charCount} characters
        </span>
      </div>
    </div>
  );
}
