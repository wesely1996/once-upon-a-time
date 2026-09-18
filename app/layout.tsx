import type { Metadata } from "next";
import { Literata } from "next/font/google";
import { siteConfig } from "@/lib/site";
import "./globals.css";

const literata = Literata({
  variable: "--font-literata",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: `${siteConfig.name} · ${siteConfig.world}`, template: `%s · ${siteConfig.world}` },
  description: siteConfig.description,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="paper" className={literata.variable}>
      <body className="min-h-dvh font-serif antialiased">{children}</body>
    </html>
  );
}
