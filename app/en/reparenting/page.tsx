import type { Metadata } from "next";
import ReparentingWorkspace from "@/components/ReparentingWorkspace";

export const metadata: Metadata = {
  title: { absolute: "Warm Chat" },
  description:
    "Warm Chat: meet yourself with the unconditional acceptance of an ideal parent, settle the emotion first, then gently explore automatic thoughts and core beliefs through Socratic questions.",
};

export default function EnglishReparentingPage() {
  return <ReparentingWorkspace />;
}
