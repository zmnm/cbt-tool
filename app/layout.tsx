import type { Metadata, Viewport } from "next";
import AppNav from "@/components/AppNav";
import { LanguageProvider } from "@/lib/i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "CBT 认知概念化助手",
    template: "%s · CBT 认知概念化助手",
  },
  description:
    "面向心理咨询师与督导师的 CBT 认知概念化辅助工具，包含「思维梳理」与「舒心闲谈」两种模式。",
  applicationName: "CBT 认知概念化助手",
  keywords: ["CBT", "认知行为治疗", "认知概念化", "心理咨询", "督导", "舒心闲谈"],
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0f766e",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-slate-50">
        <LanguageProvider>
          <AppNav />
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}

