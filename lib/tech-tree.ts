import { execFileSync } from "node:child_process";
import path from "node:path";

export const TECH_TREE_DB_PATH = path.join(process.cwd(), "data", "child-development-tech-tree.db");

export type TechTreeNode = {
  id: string;
  label: string;
  english: string | null;
  check_text: string;
  domain: string;
  cluster: string;
  source_granularity: string | null;
  batch_id: string | null;
  forbidden_json: string;
  created_at: number;
  out_degree: number;
  in_degree: number;
  forbidden: unknown[];
};

export type TechTreeEdge = {
  id: string;
  from_node_id: string;
  to_node_id: string;
  edge_type: string;
  strength: string;
  strength_value: number | null;
  rationale: string;
  batch_id: string | null;
};

export type TechTreeBatch = {
  id: string;
  title: string;
  created_at: number;
};

export type TechTreeNodeSearchParams = {
  q?: string;
  dimension?: string;
  cluster?: string;
  limit?: number;
};

const DIMENSION_ALIASES: Record<string, string> = {
  "body-senses": "body_senses",
  body_senses: "body_senses",
  "language-symbols": "language_symbols",
  language_symbols: "language_symbols",
  "cognition-exploration": "cognition_exploration",
  cognition_exploration: "cognition_exploration",
  "creative-expression": "creative_expression",
  creative_expression: "creative_expression",
  "learning-execution": "learning_execution",
  learning_execution: "learning_execution",
  "social-emotional": "emotion_self__social_relationships",
  emotion_social: "emotion_self__social_relationships",
  emotion_self__social_relationships: "emotion_self__social_relationships",
  "parent-environment-response": "parent_environment_response",
  parent_environment_response: "parent_environment_response"
};

function sqlString(value: string) {
  return `'${value.replaceAll("'", "''")}'`;
}

function queryJson<T>(sql: string): T[] {
  const output = execFileSync("sqlite3", ["-json", TECH_TREE_DB_PATH, sql], {
    encoding: "utf8",
    maxBuffer: 8 * 1024 * 1024
  }).trim();
  if (!output) return [];
  return JSON.parse(output) as T[];
}

function safeParseArray(value: string) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function normalizeTechTreeDimension(value?: string | null) {
  const raw = value?.trim();
  if (!raw) return "";
  const dimension = DIMENSION_ALIASES[raw] ?? raw;
  if (!/^[a-z_]+$/.test(dimension)) throw new Error("Invalid dimension");
  return dimension;
}

function nodeWhere(params: TechTreeNodeSearchParams) {
  const conditions = ["n.status = 'active'"];
  const dimension = normalizeTechTreeDimension(params.dimension);
  const q = params.q?.trim();
  const cluster = params.cluster?.trim();
  if (dimension) conditions.push(`n.domain = ${sqlString(dimension)}`);
  if (cluster) conditions.push(`n.cluster = ${sqlString(cluster)}`);
  if (q) {
    const pattern = sqlString(`%${q}%`);
    conditions.push(
      `(n.label like ${pattern} or coalesce(n.english, '') like ${pattern} or n.check_text like ${pattern} or n.cluster like ${pattern})`
    );
  }
  return conditions.join(" and ");
}

export function listTechTreeEdges(dimension?: string) {
  const normalizedDimension = normalizeTechTreeDimension(dimension);
  const edgeWhere = normalizedDimension
    ? `e.status = 'active'
       and exists (select 1 from nodes nf where nf.id = e.from_node_id and nf.status = 'active' and nf.domain = ${sqlString(normalizedDimension)})
       and exists (select 1 from nodes nt where nt.id = e.to_node_id and nt.status = 'active' and nt.domain = ${sqlString(normalizedDimension)})`
    : "e.status = 'active'";
  return queryJson<TechTreeEdge>(`
    select id, from_node_id, to_node_id, edge_type, strength, strength_value, rationale, batch_id
    from edges e
    where ${edgeWhere}
    order by created_at, id;
  `);
}

export function listTechTreeNodes(params: TechTreeNodeSearchParams = {}) {
  const where = nodeWhere(params);
  const edgeWhere = "e.status = 'active'";
  const limit = Math.max(1, Math.min(params.limit ?? 500, 1000));
  return queryJson<Omit<TechTreeNode, "forbidden">>(`
    select
      n.id,
      n.label,
      n.english,
      n.check_text,
      n.domain,
      n.cluster,
      n.source_granularity,
      n.batch_id,
      n.forbidden_json,
      n.created_at,
      (select count(*) from edges e where e.from_node_id = n.id and ${edgeWhere}) as out_degree,
      (select count(*) from edges e where e.to_node_id = n.id and ${edgeWhere}) as in_degree
    from nodes n
    where ${where}
    order by n.created_at, n.id
    limit ${limit};
  `).map((node) => ({ ...node, forbidden: safeParseArray(node.forbidden_json) }));
}

export function listTechTreeBatches() {
  return queryJson<TechTreeBatch>(`
    select id, title, created_at
    from growth_batches
    order by created_at, id;
  `);
}

export function getTechTreeNode(nodeId: string) {
  return queryJson<Omit<TechTreeNode, "forbidden">>(`
    select
      n.id,
      n.label,
      n.english,
      n.check_text,
      n.domain,
      n.cluster,
      n.source_granularity,
      n.batch_id,
      n.forbidden_json,
      n.created_at,
      (select count(*) from edges e where e.from_node_id = n.id and e.status = 'active') as out_degree,
      (select count(*) from edges e where e.to_node_id = n.id and e.status = 'active') as in_degree
    from nodes n
    where n.status = 'active' and n.id = ${sqlString(nodeId)}
    limit 1;
  `).map((node) => ({ ...node, forbidden: safeParseArray(node.forbidden_json) }))[0] ?? null;
}

export function getTechTreeNodeWithNeighbors(nodeId: string) {
  const node = getTechTreeNode(nodeId);
  if (!node) return null;
  const edges = listTechTreeEdges();
  const predecessorEdges = edges.filter((edge) => edge.to_node_id === nodeId);
  const successorEdges = edges.filter((edge) => edge.from_node_id === nodeId);
  return {
    node,
    predecessors: predecessorEdges.flatMap((edge) => {
      const predecessor = getTechTreeNode(edge.from_node_id);
      return predecessor ? [{ node: predecessor, edge }] : [];
    }),
    successors: successorEdges.flatMap((edge) => {
      const successor = getTechTreeNode(edge.to_node_id);
      return successor ? [{ node: successor, edge }] : [];
    })
  };
}

export function getTechTreeData(dimension?: string) {
  const nodes = listTechTreeNodes({ dimension, limit: 1000 });
  const nodeIds = new Set(nodes.map((node) => node.id));
  const edges = listTechTreeEdges(dimension).filter((edge) => nodeIds.has(edge.from_node_id) && nodeIds.has(edge.to_node_id));
  const batches = listTechTreeBatches();
  const clusters = nodes.reduce<Record<string, number>>((counts, node) => {
    counts[node.cluster] = (counts[node.cluster] ?? 0) + 1;
    return counts;
  }, {});
  return {
    source: TECH_TREE_DB_PATH,
    view: normalizeTechTreeDimension(dimension) || "all",
    generated_at: new Date().toISOString(),
    counts: {
      nodes: nodes.length,
      edges: edges.length,
      clusters: Object.keys(clusters).length,
      batches: batches.length
    },
    clusters,
    batches,
    nodes,
    edges
  };
}

export function assertActiveTechTreeNodes(nodeIds: string[]) {
  const uniqueIds = [...new Set(nodeIds)];
  const missing = uniqueIds.filter((nodeId) => !getTechTreeNode(nodeId));
  if (missing.length) throw new Error(`Tech-tree node not found: ${missing.join(", ")}`);
}
