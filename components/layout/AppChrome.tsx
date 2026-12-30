"use client";

import React from "react";
import { usePathname } from "next/navigation";
import StickyHeader from "@/components/layout/StickyHeader";
import Footer from "@/components/layout/Footer";
import GlobalSearch from "@/components/layout/GlobalSearch";

export default function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith("/admin");

  if (isAdminRoute) {
    return <>{children}</>;
  }

  return (
    <>
      <StickyHeader />
      <main className="flex-1 w-full pt-[124px] md:pt-[110px]">
        {children}
      </main>
      <Footer />
      <GlobalSearch />
    </>
  );
}
