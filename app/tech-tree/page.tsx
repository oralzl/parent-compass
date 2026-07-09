import type { Metadata } from "next";
import { TechTreeNodeView } from "@/components/TechTreeNodeView";

export const metadata: Metadata = {
  title: "儿童发展科技树 · Node View",
  description: "DB-driven animated view of the objective child-development tech tree"
};

export default function TechTreePage() {
  return <TechTreeNodeView />;
}
