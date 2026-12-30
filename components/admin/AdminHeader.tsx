"use client";

import React from "react";
import Link from "next/link";
import { FaBars, FaPlus } from "react-icons/fa";

interface AdminHeaderProps {
  title: string;
  subtitle?: string;
  username?: string;
  onMenuClick: () => void;
}

export default function AdminHeader({
  title,
  subtitle,
  username,
  onMenuClick,
}: AdminHeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-[#EBE3D5] px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 cursor-pointer"
          aria-label="Open menu"
        >
          <FaBars />
        </button>
        <div>
          <h1 className="font-heading text-lg sm:text-xl font-bold text-[#0A3A2F] leading-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        {username && (
          <span className="hidden sm:inline-flex items-center px-3 py-1 rounded-full bg-[#FAF7F2] border border-[#EBE3D5] text-xs font-semibold text-[#0A3A2F]">
            Admin: {username}
          </span>
        )}
        <Link
          href="/admin/posts/new"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0A3A2F] hover:bg-[#072B23] text-white text-xs font-bold transition-colors shadow-sm"
        >
          <FaPlus className="text-[10px]" />
          <span>New Post</span>
        </Link>
      </div>
    </header>
  );
}
