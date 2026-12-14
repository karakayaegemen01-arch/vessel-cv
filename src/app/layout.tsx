import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/core/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vessel CV · Crew Management",
  description: "Denizcilik mürettebat yönetim sistemi ve Crew Portal",
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b3a6e",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <body className="font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
