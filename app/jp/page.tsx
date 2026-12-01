import type { Metadata } from "next";
import CbtWorkspace from "@/components/CbtWorkspace";

export const metadata: Metadata = {
  title: { absolute: "CBT 認知概念化アシスタント" },
  description:
    "臨床心理士・スーパーバイザー向けの CBT 認知概念化サポートツール。「思考の整理」と「ほっと雑談」の 2 モードを備えています。",
};

export default function JapaneseHomePage() {
  return <CbtWorkspace />;
}
