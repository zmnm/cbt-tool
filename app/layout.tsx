import type { Metadata, Viewport } from "next";
import AppNav from "@/components/AppNav";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "CBT 认知概念化助手",
    template: "%s · CBT 认知概念化助手",
  },
  description:
    "面向心理咨询师与督导师的 CBT 认知概念化辅助工具，以及温柔再抚育模式：从脱敏材料出发，生成结构化概念化或四层暖心回信。",
  applicationName: "CBT 认知概念化助手",
  keywords: ["CBT", "认知行为治疗", "认知概念化", "心理咨询", "督导", "再抚育"],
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
        <AppNav />
        {children}
      </body>
    </html>
  );
}

