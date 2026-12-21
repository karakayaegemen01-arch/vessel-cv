import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/core/providers";
import "@fontsource-variable/inter";
import "@fontsource-variable/quicksand";
import "./globals.css";

export const metadata: Metadata = {
  title: "vesselcv.com · Crew Management",
  description: "Denizcilik mürettebat yönetim sistemi ve Crew Portal",
  icons: { icon: "/brand/favicon.png", apple: "/brand/icon-192.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#404041",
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
