import type { Metadata } from "next";
import ReparentingWorkspace from "@/components/ReparentingWorkspace";

export const metadata: Metadata = {
  title: { absolute: "ほっと雑談" },
  description:
    "ほっと雑談：理想の親のような無条件の受け止めで、まず感情を受け止め、やさしいソクラテス式の問いかけで自動思考と核心信念に気づくお手伝いをします。",
};

export default function JapaneseReparentingPage() {
  return <ReparentingWorkspace />;
}
