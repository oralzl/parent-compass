export const dimensions = [
  "body_senses",
  "language_symbols",
  "cognition_exploration",
  "learning_execution",
  "emotion_self",
  "social_relationships",
  "creative_expression",
  "parent_environment_response"
] as const;

export type Dimension = (typeof dimensions)[number];

export const dimensionLabels: Record<Dimension, string> = {
  body_senses: "身体与感官",
  language_symbols: "语言与符号",
  cognition_exploration: "认知与探索",
  learning_execution: "学习方式 / 执行功能",
  emotion_self: "情绪与自我",
  social_relationships: "社会关系",
  creative_expression: "创造与表达通道",
  parent_environment_response: "父母 / 环境响应"
};

export const rawLogSources = ["explicit", "inferred", "manual_web", "import"] as const;
export type RawLogSource = (typeof rawLogSources)[number];

export const insightStatuses = ["draft", "accepted", "rejected", "superseded"] as const;
export type InsightStatus = (typeof insightStatuses)[number];

export const pblStatuses = ["draft", "accepted", "rejected", "done"] as const;
export type PblStatus = (typeof pblStatuses)[number];

export const pblProjectStatuses = ["planned", "active", "completed"] as const;
export type PblProjectStatus = (typeof pblProjectStatuses)[number];

export const childTechTreeFlagTypes = ["baseline", "observed", "proximal", "not_relevant"] as const;
export type ChildTechTreeFlagType = (typeof childTechTreeFlagTypes)[number];

export function isDimension(value: string): value is Dimension {
  return dimensions.includes(value as Dimension);
}
