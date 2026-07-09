import { loadLocalEnv } from "../lib/env";
import {
  createChild,
  createInsight,
  createPblOpportunity,
  createRawLog,
  getActiveChild,
  listChildren,
  listRawLogs,
  migrate,
  updateChild
} from "../lib/db";

export async function seedDemoData() {
  loadLocalEnv();
  await migrate();

  const allChildren = await listChildren();
  let child = allChildren.find((item) => item.is_active) ?? null;
  if (!child && allChildren[0]) {
    child = await updateChild(allChildren[0].id, { is_active: true });
  }
  child ??= await getActiveChild();
  if (!child) {
    child = await createChild({
      name_or_nickname: "小观察员",
      birthday: null,
      notes: "demo child",
      is_active: true
    });
  }

  const existingDemo = await listRawLogs({ q: "demo:" });
  if (existingDemo.length > 0) {
    return;
  }

  const log1 = await createRawLog({
    child_id: child.id,
    content: "demo: 洗澡时反复把杯子装满再倒掉，说“水跑掉了”，持续玩了十五分钟，不太愿意结束。",
    source: "manual_web",
    scene: "洗澡",
    participants: ["孩子", "爸爸"],
    metadata: { demo: true }
  });
  const log2 = await createRawLog({
    child_id: child.id,
    content: "demo: 搭积木时把高塔推倒三次，每次都笑，然后换成更宽的底座继续搭。",
    source: "manual_web",
    scene: "客厅",
    participants: ["孩子", "妈妈"],
    metadata: { demo: true }
  });
  const log3 = await createRawLog({
    child_id: child.id,
    content: "demo: 睡前听故事时用手势补充情节，把小熊藏到枕头下面，说它在找家。",
    source: "manual_web",
    scene: "睡前",
    participants: ["孩子", "爸爸"],
    metadata: { demo: true }
  });

  const insight1 = await createInsight({
    child_id: child.id,
    source_log_ids: [log1.id],
    primary_dimension: "cognition_exploration",
    secondary_dimensions: ["body_senses", "language_symbols"],
    title: "用倒水游戏验证“去哪里”的问题",
    evidence: "反复装满、倒掉，并说“水跑掉了”。",
    interpretation: "孩子正在通过重复动作观察容器、水流和消失之间的关系。",
    follow_up_observation: "下次观察她是否会改变容器、速度或倾倒位置。",
    generated_by: "demo-seed",
    model: "demo"
  });
  const insight2 = await createInsight({
    child_id: child.id,
    source_log_ids: [log2.id],
    primary_dimension: "learning_execution",
    secondary_dimensions: ["cognition_exploration"],
    title: "失败后能调整结构继续尝试",
    evidence: "推倒三次后换成更宽的底座继续搭。",
    interpretation: "孩子在试错后能更新方法，说明坚持和策略切换正在出现。",
    follow_up_observation: "观察她遇到更难结构时是否需要大人提示才能继续。",
    generated_by: "demo-seed",
    model: "demo"
  });
  await createInsight({
    child_id: child.id,
    source_log_ids: [log3.id],
    primary_dimension: "creative_expression",
    secondary_dimensions: ["language_symbols", "emotion_self"],
    title: "睡前故事里出现“找家”的安全感主题",
    evidence: "用手势补充情节，把小熊藏到枕头下面，说它在找家。",
    interpretation: "孩子把关系和安全感主题放进假装故事中表达。",
    follow_up_observation: "继续观察她是否反复出现“找家”“藏起来”等故事母题。",
    generated_by: "demo-seed",
    model: "demo"
  });

  await createPblOpportunity({
    child_id: child.id,
    source_insight_ids: [insight1.id, insight2.id],
    title: "水和积木都在问：东西为什么会变？",
    why_now: "孩子近期对重复试验、结构变化和结果差异表现出持续兴趣。",
    suggested_next_step: "提供不同大小的杯子、漏斗和积木底板，让孩子自由比较“怎么变”和“为什么变”。",
    materials: ["透明杯", "漏斗", "浅盆", "积木底板"],
    risk_or_caution: "保持水量少、地面防滑，活动结束前提前预告收尾。",
    generated_by: "demo-seed",
    model: "demo"
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seedDemoData()
    .then(() => console.log("Demo data ready."))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}
