"use client";

import React, { useRef, useState } from "react";
import { FaCloudUploadAlt, FaSpinner, FaTrash, FaImage } from "react-icons/fa";

interface FeaturedImageUploaderProps {
  value: string;
  onChange: (url: string) => void;
}

export default function FeaturedImageUploader({
  value,
  onChange,
}: FeaturedImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const uploadFile = async (file: File) => {
    setError(null);
    if (file.size > 4.5 * 1024 * 1024) {
      setError("Image must be 4.5 MB or smaller.");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Upload failed");
      }
      onChange(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void uploadFile(file);
    }
  };

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,image/avif"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void uploadFile(file);
          e.target.value = "";
        }}
      />

      {value ? (
        <div className="relative rounded-2xl overflow-hidden border border-[#EBE3D5] bg-[#FAF7F2]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value}
            alt="Featured preview"
            className="w-full h-48 object-cover"
          />
          <div className="p-3 bg-white border-t border-gray-100 flex items-center justify-between gap-2">
            <span className="text-xs text-gray-500 truncate flex-1">{value}</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={uploading}
                className="px-3 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#F0EBE1] text-[#0A3A2F] text-xs font-semibold cursor-pointer"
              >
                {uploading ? "Uploading..." : "Replace"}
              </button>
              <button
                type="button"
                onClick={() => onChange("")}
                className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 cursor-pointer"
                title="Remove image"
              >
                <FaTrash className="text-xs" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => !uploading && inputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
            dragging
              ? "border-[#0A3A2F] bg-emerald-50/50"
              : "border-[#D9CFC0] bg-[#FAF7F2]/60 hover:border-[#D48C46]"
          }`}
        >
          {uploading ? (
            <div className="flex flex-col items-center gap-2 text-[#0A3A2F]">
              <FaSpinner className="animate-spin text-2xl" />
              <span className="text-xs font-semibold">Uploading image...</span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div className="w-11 h-11 rounded-full bg-white shadow-xs flex items-center justify-center text-[#D48C46]">
                <FaCloudUploadAlt className="text-xl" />
              </div>
              <p className="text-xs font-bold text-[#0A3A2F]">
                Click or drag &amp; drop featured image
              </p>
              <p className="text-[11px] text-gray-500">
                JPG, PNG, WebP, GIF, SVG, AVIF (max 4.5 MB)
              </p>
            </div>
          )}
        </div>
      )}

      <div className="flex items-center gap-2">
        <FaImage className="text-gray-400 text-xs shrink-0" />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Or paste an image URL (e.g. /blogs/... or https://...)"
          className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 bg-white focus:outline-none focus:border-[#0A3A2F]"
        />
      </div>

      {error && (
        <p className="text-xs font-semibold text-red-600">{error}</p>
      )}
    </div>
  );
}
