"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  FaThLarge,
  FaFileAlt,
  FaPlusCircle,
  FaExternalLinkAlt,
  FaSignOutAlt,
  FaTimes,
} from "react-icons/fa";

interface AdminSidebarProps {
  open: boolean;
  onClose: () => void;
}

const navItems = [
  { label: "Dashboard", href: "/admin", icon: FaThLarge },
  { label: "All Blog Posts", href: "/admin/posts", icon: FaFileAlt },
  { label: "New Blog Post", href: "/admin/posts/new", icon: FaPlusCircle },
];

export default function AdminSidebar({ open, onClose }: AdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } finally {
      router.push("/admin/login");
      router.refresh();
    }
  };

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed top-0 left-0 z-50 h-full w-64 bg-[#0A3A2F] text-white flex flex-col justify-between transition-transform duration-300 lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div>
          <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
            <Link href="/admin" className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-[#D48C46] text-[#0A3A2F] font-bold flex items-center justify-center text-sm">
                A
              </span>
              <div>
                <span className="font-heading font-bold text-base tracking-wide block leading-none">
                  AlMuslims
                </span>
                <span className="text-[10px] uppercase tracking-widest text-amber-200/80">
                  Blog Studio
                </span>
              </div>
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="lg:hidden p-1.5 text-white/70 hover:text-white cursor-pointer"
              aria-label="Close sidebar"
            >
              <FaTimes />
            </button>
          </div>

          <nav className="p-4 space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/admin"
                  ? pathname === "/admin" || pathname === "/admin/"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onClose}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? "bg-[#D48C46] text-[#0A3A2F] font-bold shadow-md"
                      : "text-white/80 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="text-sm shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-white/10 space-y-2">
          <Link
            href="/"
            target="_blank"
            className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-medium text-white/80 hover:bg-white/10 hover:text-white transition-colors"
          >
            <FaExternalLinkAlt className="text-xs" />
            <span>View Live Website</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold text-red-200 hover:bg-red-500/20 hover:text-white transition-colors cursor-pointer"
          >
            <FaSignOutAlt className="text-xs" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
