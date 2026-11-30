import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { absolute: "温柔再抚育模式" },
  description:
    "温柔再抚育模式：以理想父母般的无条件接纳，先接住情绪，再用温和的苏格拉底式提问陪你觉察自动思维与核心信念。",
};

export default function ReparentingLayout({ children }: LayoutProps<"/reparenting">) {
  return children;
}
