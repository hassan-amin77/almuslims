import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Admin Panel — AlMuslims",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="min-h-screen bg-[#FAF7F2]">{children}</div>;
}
