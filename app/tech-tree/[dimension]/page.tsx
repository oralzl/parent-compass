import { TechTreeNodeView } from "@/components/TechTreeNodeView";

const DIMENSIONS: Record<string, string> = {
  "body-senses": "body_senses",
  "language-symbols": "language_symbols",
  "cognition-exploration": "cognition_exploration",
  "creative-expression": "creative_expression",
  "learning-execution": "learning_execution",
  "social-emotional": "emotion_self__social_relationships",
  "parent-environment-response": "parent_environment_response"
};

type PageProps = {
  params: Promise<{ dimension: string }>;
};

export default async function DimensionTechTreePage({ params }: PageProps) {
  const { dimension } = await params;
  return <TechTreeNodeView dimension={DIMENSIONS[dimension] ?? dimension} />;
}
