#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Render an animated DB-driven node view of child-development-tech-tree.db.

This is intentionally not a per-batch HTML artifact. It reads the current SQLite
source of truth and renders the same whole-graph node view every time.
"""

from __future__ import annotations

import math
import re
import sqlite3
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
DB = ROOT / "data" / "child-development-tech-tree.db"
OUT_DIR = ROOT / "public"
DIMENSION_ALIASES = {
    "body-senses": "body_senses",
    "body_senses": "body_senses",
    "language-symbols": "language_symbols",
    "language_symbols": "language_symbols",
    "cognition-exploration": "cognition_exploration",
    "cognition_exploration": "cognition_exploration",
    "creative-expression": "creative_expression",
    "creative_expression": "creative_expression",
    "learning-execution": "learning_execution",
    "learning_execution": "learning_execution",
    "social-emotional": "emotion_self__social_relationships",
    "emotion_self__social_relationships": "emotion_self__social_relationships",
    "parent-environment-response": "parent_environment_response",
    "parent_environment_response": "parent_environment_response",
}
DIMENSION = DIMENSION_ALIASES.get(sys.argv[1], sys.argv[1]) if len(sys.argv) > 1 else ""
OUT_STEM = f"tech-tree-{sys.argv[1]}-node-view" if len(sys.argv) > 1 else "tech-tree-node-view"
OUT_GIF = OUT_DIR / f"{OUT_STEM}.gif"
OUT_PNG = OUT_DIR / f"{OUT_STEM}-poster.png"

W, H = 960, 560
CX, CY = W / 2, H / 2 + 18
RX, RY = W * 0.34, H * 0.31
PALETTE = ["#8bd5ff", "#f6c177", "#a6e3a1", "#f38ba8", "#c4a7e7", "#94e2d5", "#fab387", "#b4befe"]
CLUSTER_LABELS = {
    "basic_social_engagement_soothing": "基础互动/安抚",
    "relationship_orientation_joint_attention": "关系定向/共同注意",
    "distress_attention_helping": "他人困扰/帮助",
    "adult_as_resource": "成人资源/求助",
    "imitation_pretend_play": "模仿/假装游戏",
    "peer_play": "同伴游戏",
    "emotion_regulation_strategy": "情绪调节策略",
    "social_referencing": "社会参照",
    "language_attending_understanding": "语言注意/理解",
    "language_expression_conversation": "表达/对话",
    "symbolic_mapping_picture_action": "图像-动作符号",
    "narrative_event_memory": "事件叙事",
    "sound_rhythm_phonology": "声音/节奏",
    "emergent_literacy_symbols": "早期读写符号",
    "multilingual_mapping": "多语言映射",
    "preverbal_attention": "前语言注意入口",
    "preverbal_turn_taking": "前语言轮替",
    "gesture_intent_request": "手势意图/请求",
    "joint_attention_reference": "共同指向",
    "word_object_mapping": "词物映射",
    "first_words_approximation": "近似词",
    "receptive_direction_action": "听懂说明/动作",
    "functional_symbol_use": "功能性符号使用",
    "book_joint_attention": "书页共同注意",
    "picture_body_labeling": "图/身体指认",
    "sound_gesture_rhythm": "声音-动作-节奏",
    "early_combination_intent": "早期组合表达",
    "language_attention_turntaking": "注意/轮替",
    "gesture_joint_reference": "手势/共同指向",
    "word_meaning_mapping_expression": "词义映射/表达",
    "book_picture_symbol_use": "书页/图像/符号",
    "sound_rhythm_expression": "声音/节奏表达",
    "conversation_question_narrative": "对话/提问/叙事",
    "english_international_use": "英语国际园场景",
    "multimodal_symbol_expression": "多模态符号表达",
    "exploration_active_sensing": "主动探索/感官操弄",
    "cause_effect_prediction": "因果/预测",
    "memory_routine_search": "记忆/流程/搜寻",
    "problem_strategy_planning": "问题解决/计划",
    "observation_comparison_classification": "观察/比较/分类",
    "inquiry_evidence_representation": "提问/验证/证据表达",
    "posture_balance_locomotion": "姿势/平衡/移动",
    "body_planning_strength_safety": "身体计划/用力/安全",
    "fine_motor_tool_use": "手部操作/工具",
    "sensory_material_response": "感官/材料响应",
    "body_signal_self_care_regulation": "身体信号/自理/恢复",
    "rhythm_spatial_body_expression": "节奏/空间/身体表达",
    "body_boundary_safety_scaffold": "身体边界/安全脚手架",
    "sensory_body_signal_scaffold": "身体信号/降档脚手架",
    "body_environment_affordance": "真实身体/材料环境",
    "signal_observation_naming": "观察/命名信号",
    "safety_boundary_trust": "安全/边界/可信通道",
    "minimal_scaffold_autonomy": "最小支架/自主",
    "difficulty_load_regulation": "难度/负荷调节",
    "environment_affordance": "环境供给/真实任务",
    "rules_repair_relationship": "规则/修复/关系",
    "language_symbol_environment": "语言/符号环境",
    "caregiver_coordination": "照护者协作",
    "caregiver_resource_capacity": "成人资源/低成本回应",
    "family_rhythm_transition": "家庭节律/转场",
    "spontaneous_expression_agency": "自发表达/主动选择",
    "pretend_role_story": "假装角色/情节",
    "visual_material_making": "视觉材料/制作",
    "sound_music_rhythm": "声音/音乐/节奏",
    "movement_drama_expression": "身体/戏剧表达",
    "meaning_sharing_collaboration": "意义说明/共同创作",
    "initiative_choice_agency": "主动性/选择入口",
    "attention_engagement": "投入/回到线索",
    "routine_working_steps": "流程/工作步骤",
    "persistence_flexibility": "坚持/换方法",
    "help_scaffold_use": "求助/支架使用",
    "rule_responsibility_organization": "规则/责任/整理",
    "reflection_transfer": "反思/迁移",
}


def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        "/System/Library/Fonts/PingFang.ttc",
        "/System/Library/Fonts/STHeiti Light.ttc",
        "/System/Library/Fonts/Supplemental/Arial Unicode.ttf",
        "/Library/Fonts/Arial Unicode.ttf",
    ]
    for path in candidates:
        try:
            return ImageFont.truetype(path, size=size, index=1 if bold else 0)
        except Exception:
            pass
    return ImageFont.load_default()

FONT_TITLE = font(34, True)
FONT_SUB = font(17)
FONT_SMALL = font(13)
FONT_TINY = font(11)
FONT_NODE = font(14, True)
FONT_LABEL = font(12)


def batch_rank(batch_id: str | None) -> int:
    if not batch_id:
        return 0
    if batch_id == "layer1":
        return 0
    if batch_id == "layer2":
        return 1
    if batch_id == "sr1":
        return 2
    if batch_id.startswith("batch"):
        match = re.search(r"batch(\d+)", batch_id)
        if match:
            return 2 + int(match.group(1))
        return 3
    return 3


def hex_to_rgb(color: str) -> tuple[int, int, int]:
    color = color.lstrip("#")
    return tuple(int(color[i : i + 2], 16) for i in (0, 2, 4))  # type: ignore[return-value]


def blend(a: tuple[int, int, int], b: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    return tuple(round(a[i] * (1 - t) + b[i] * t) for i in range(3))  # type: ignore[return-value]


def load_graph() -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[str]]:
    con = sqlite3.connect(DB)
    con.row_factory = sqlite3.Row
    node_filter = "n.status='active'"
    edge_filter = "e.status='active'"
    if DIMENSION:
        safe_dimension = DIMENSION.replace("'", "''")
        node_filter = f"n.status='active' and n.domain='{safe_dimension}'"
        edge_filter = f"e.status='active' and exists (select 1 from nodes nf where nf.id=e.from_node_id and nf.status='active' and nf.domain='{safe_dimension}') and exists (select 1 from nodes nt where nt.id=e.to_node_id and nt.status='active' and nt.domain='{safe_dimension}')"
    nodes = [dict(row) for row in con.execute(f"""
        select n.*,
          (select count(*) from edges e where e.from_node_id=n.id and {edge_filter}) as out_degree,
          (select count(*) from edges e where e.to_node_id=n.id and {edge_filter}) as in_degree
        from nodes n
        where {node_filter}
        order by n.created_at, n.id
    """)]
    edges = [dict(row) for row in con.execute(f"""
        select * from edges e
        where {edge_filter}
        order by created_at, id
    """)]
    clusters = sorted({n["cluster"] for n in nodes})
    return nodes, edges, clusters


def layout(nodes: list[dict[str, Any]], edges: list[dict[str, Any]], clusters: list[str]) -> dict[str, dict[str, float | str | int]]:
    cluster_index = {c: i for i, c in enumerate(clusters)}
    deg = Counter()
    for e in edges:
        deg[e["from_node_id"]] += 1
        deg[e["to_node_id"]] += 1
    pos: dict[str, dict[str, float | str | int]] = {}
    for i, n in enumerate(nodes):
        ci = cluster_index[n["cluster"]]
        angle = -math.pi / 2 + math.tau * ci / max(1, len(clusters))
        jitter = ((i * 47) % 29) / 29 - 0.5
        ring = 0.72 + (batch_rank(n["batch_id"]) % 5) * 0.055
        x = CX + math.cos(angle + jitter * 0.38) * RX * ring
        y = CY + math.sin(angle + jitter * 0.38) * RY * ring
        r = 8 + min(9, deg[n["id"]]) * 1.15
        pos[n["id"]] = {"x": x, "y": y, "r": r, "color": PALETTE[ci % len(PALETTE)], "batch": batch_rank(n["batch_id"])}
    return pos


def step_layout(pos: dict[str, dict[str, float | str | int]], nodes: list[dict[str, Any]], edges: list[dict[str, Any]], visible: set[str]) -> None:
    node_by_id = {n["id"]: n for n in nodes}
    velocities = defaultdict(lambda: [0.0, 0.0])
    for n in nodes:
        if n["id"] not in visible:
            continue
        p = pos[n["id"]]
        cluster_nodes = [m for m in nodes if m["cluster"] == n["cluster"]]
        # Keep cluster clouds slightly coherent without freezing them.
        cx = sum(float(pos[m["id"]]["x"]) for m in cluster_nodes) / len(cluster_nodes)
        cy = sum(float(pos[m["id"]]["y"]) for m in cluster_nodes) / len(cluster_nodes)
        velocities[n["id"]][0] += (cx - float(p["x"])) * 0.001
        velocities[n["id"]][1] += (cy - float(p["y"])) * 0.001
    for e in edges:
        a, b = e["from_node_id"], e["to_node_id"]
        if a not in visible or b not in visible:
            continue
        pa, pb = pos[a], pos[b]
        dx, dy = float(pb["x"]) - float(pa["x"]), float(pb["y"]) - float(pa["y"])
        d = max(1.0, math.hypot(dx, dy))
        target = 105 + min(72, (float(pa["r"]) + float(pb["r"])) * 2.8)
        f = (d - target) * 0.0009
        fx, fy = dx / d * f, dy / d * f
        velocities[a][0] += fx
        velocities[a][1] += fy
        velocities[b][0] -= fx
        velocities[b][1] -= fy
    visible_nodes = [n for n in nodes if n["id"] in visible]
    for i, a in enumerate(visible_nodes):
        for b in visible_nodes[i + 1 :]:
            pa, pb = pos[a["id"]], pos[b["id"]]
            dx, dy = float(pb["x"]) - float(pa["x"]), float(pb["y"]) - float(pa["y"])
            d2 = dx * dx + dy * dy or 1
            min_d = float(pa["r"]) + float(pb["r"]) + 23
            if d2 < min_d * min_d:
                d = math.sqrt(d2)
                push = (min_d - d) * 0.018
                fx, fy = dx / d * push, dy / d * push
                velocities[a["id"]][0] -= fx
                velocities[a["id"]][1] -= fy
                velocities[b["id"]][0] += fx
                velocities[b["id"]][1] += fy
    for n in visible_nodes:
        p = pos[n["id"]]
        velocities[n["id"]][0] *= 0.9
        velocities[n["id"]][1] *= 0.9
        p["x"] = min(W - 58, max(58, float(p["x"]) + velocities[n["id"]][0]))
        p["y"] = min(H - 58, max(118, float(p["y"]) + velocities[n["id"]][1]))


def draw_text(draw: ImageDraw.ImageDraw, xy: tuple[float, float], text: str, fill: Any, font_obj: Any, anchor: str | None = None) -> None:
    draw.text(xy, text, fill=fill, font=font_obj, anchor=anchor)


def draw_frame(nodes: list[dict[str, Any]], edges: list[dict[str, Any]], clusters: list[str], pos: dict[str, dict[str, float | str | int]], frame: int, max_batch: int) -> Image.Image:
    # Reveal grows, then settles on full graph.
    reveal_batch = min(max_batch, int(frame / 9))
    if frame > 95:
        reveal_batch = max_batch
    visible = {n["id"] for n in nodes if batch_rank(n["batch_id"]) <= reveal_batch}
    for _ in range(2):
        step_layout(pos, nodes, edges, visible)

    img = Image.new("RGB", (W, H), "#05080f")
    pix = img.load()
    assert pix is not None
    for y in range(H):
        for x in range(W):
            d1 = math.hypot((x - W * 0.25) / W, (y - H * 0.08) / H)
            d2 = math.hypot((x - W * 0.75) / W, (y - H * 0.12) / H)
            base = (5, 8, 15)
            c = blend(base, (23, 50, 74), max(0, 1 - d1 * 3.4) * 0.5)
            c = blend(c, (45, 111, 100), max(0, 1 - d2 * 3.2) * 0.22)
            pix[x, y] = c
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)

    node_by_id = {n["id"]: n for n in nodes}
    for e in edges:
        a, b = e["from_node_id"], e["to_node_id"]
        if a not in visible or b not in visible:
            continue
        pa, pb = pos[a], pos[b]
        x1, y1 = float(pa["x"]), float(pa["y"])
        x2, y2 = float(pb["x"]), float(pb["y"])
        alpha = {"weak": 44, "medium": 78, "strong": 132}.get(e["strength"], 65)
        width = {"weak": 1, "medium": 2, "strong": 3}.get(e["strength"], 1)
        d.line((x1, y1, x2, y2), fill=(134, 168, 200, alpha), width=width)
        # arrow head
        ang = math.atan2(y2 - y1, x2 - x1)
        rr = float(pb["r"]) + 4
        ex, ey = x2 - math.cos(ang) * rr, y2 - math.sin(ang) * rr
        arrow = [
            (ex, ey),
            (ex - math.cos(ang - 0.45) * 9, ey - math.sin(ang - 0.45) * 9),
            (ex - math.cos(ang + 0.45) * 9, ey - math.sin(ang + 0.45) * 9),
        ]
        d.polygon(arrow, fill=(134, 168, 200, min(220, alpha + 42)))

    frontier = {n["id"] for n in nodes if n["out_degree"] == 0}
    for n in nodes:
        if n["id"] not in visible:
            continue
        p = pos[n["id"]]
        x, y, r = float(p["x"]), float(p["y"]), float(p["r"])
        color = hex_to_rgb(str(p["color"]))
        pulse = 1 + math.sin(frame * 0.12 + batch_rank(n["batch_id"])) * 0.05
        rr = r * pulse
        d.ellipse((x - rr + 3, y - rr + 5, x + rr + 3, y + rr + 5), fill=(0, 0, 0, 70))
        outline = (255, 209, 102, 245) if n["id"] in frontier else (*color, 230)
        d.ellipse((x - rr, y - rr, x + rr, y + rr), fill=(*color, 225), outline=outline, width=3 if n["id"] in frontier else 2)
        d.text((x, y), n["id"], fill=(5, 12, 20, 255), font=FONT_NODE, anchor="mm")

    img = Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")
    d2 = ImageDraw.Draw(img)
    draw_text(d2, (28, 24), "儿童发展科技树 · DB Node View", (238, 246, 255), FONT_TITLE)
    draw_text(d2, (31, 67), f"{len(visible)}/{len(nodes)} nodes · {len(edges)} probabilistic edges · batch ≤ {reveal_batch}", (188, 208, 230), FONT_SUB)
    draw_text(d2, (31, H - 34), "金色边框 = 当前 frontier · 边强度 = 拓扑置信，不是孩子评分", (180, 194, 210), FONT_SMALL)

    # Legend
    x0, y0 = W - 310, 28
    d2.rounded_rectangle((x0 - 16, y0 - 12, W - 24, y0 + 235), radius=18, fill=(5, 12, 20), outline=(42, 74, 104))
    draw_text(d2, (x0, y0), "Clusters", (238, 246, 255), FONT_SUB)
    counts = Counter(n["cluster"] for n in nodes if n["id"] in visible)
    for i, c in enumerate(clusters):
        yy = y0 + 28 + i * 24
        rgb = hex_to_rgb(PALETTE[i % len(PALETTE)])
        d2.ellipse((x0, yy, x0 + 10, yy + 10), fill=rgb)
        draw_text(d2, (x0 + 18, yy - 3), f"{CLUSTER_LABELS.get(c, c)}  {counts[c]}", (210, 224, 244), FONT_TINY)
    return img


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    nodes, edges, clusters = load_graph()
    max_batch = max(batch_rank(n["batch_id"]) for n in nodes)
    pos = layout(nodes, edges, clusters)
    frames = [draw_frame(nodes, edges, clusters, pos, i, max_batch) for i in range(84)]
    frames[-1].save(OUT_PNG)
    frames[0].save(OUT_GIF, save_all=True, append_images=frames[1:], optimize=True, duration=80, loop=0)
    print({"gif": str(OUT_GIF), "poster": str(OUT_PNG), "nodes": len(nodes), "edges": len(edges), "frames": len(frames), "bytes": OUT_GIF.stat().st_size})


if __name__ == "__main__":
    main()
