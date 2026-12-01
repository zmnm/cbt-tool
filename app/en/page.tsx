import type { Metadata } from "next";
import CbtWorkspace from "@/components/CbtWorkspace";

export const metadata: Metadata = {
  title: { absolute: "CBT Cognitive Conceptualization Assistant" },
  description:
    "A CBT cognitive conceptualization assistant for therapists and supervisors, with CBT Analysis and Warm Chat modes.",
};

export default function EnglishHomePage() {
  return <CbtWorkspace />;
}
