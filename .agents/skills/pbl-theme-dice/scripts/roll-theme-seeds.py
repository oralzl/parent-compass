#!/usr/bin/env python3
"""Roll random PBL theme seeds from references/theme-seeds.json.

This script is intentionally dumb: it only rolls dice. It does not score,
optimize, or compose activities. Let the LLM do that after the roll.
"""

from __future__ import annotations

import argparse
import json
import random
import sys
from pathlib import Path
from typing import Any


DEFAULT_COUNT = 4
MIN_COUNT = 1
MAX_COUNT = 8


def load_seed_bank(path: Path) -> dict[str, list[Any]]:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise SystemExit(f"Seed file not found: {path}")
    except json.JSONDecodeError as exc:
        raise SystemExit(f"Seed file is invalid JSON: {path}: {exc}")

    categories = data.get("categories")
    if not isinstance(categories, dict) or not categories:
        raise SystemExit("Seed file must contain a non-empty 'categories' object")

    clean: dict[str, list[Any]] = {}
    for category, values in categories.items():
        if not isinstance(category, str) or not category.strip():
            continue
        if not isinstance(values, list):
            continue
        usable = [value for value in values if value]
        if usable:
            clean[category] = usable

    if not clean:
        raise SystemExit("No usable seed categories found")
    return clean


def normalize_seed(raw: Any) -> tuple[str, dict[str, Any]]:
    if isinstance(raw, str):
        return raw, {}
    if isinstance(raw, dict):
        seed = raw.get("seed") or raw.get("name") or raw.get("value")
        if not seed:
            return json.dumps(raw, ensure_ascii=False), {}
        extras = {k: v for k, v in raw.items() if k not in {"seed", "name", "value"}}
        return str(seed), extras
    return str(raw), {}


def roll(categories: dict[str, list[Any]], count: int, rng: random.Random) -> list[dict[str, Any]]:
    category_names = list(categories.keys())
    rng.shuffle(category_names)
    chosen_categories = category_names[: min(count, len(category_names))]

    results: list[dict[str, Any]] = []
    for category in chosen_categories:
        raw = rng.choice(categories[category])
        seed, extras = normalize_seed(raw)
        item = {"type": category, "seed": seed}
        item.update(extras)
        results.append(item)
    return results


def parse_args(argv: list[str]) -> argparse.Namespace:
    script_dir = Path(__file__).resolve().parent
    default_seed_file = script_dir.parent / "references" / "theme-seeds.json"

    parser = argparse.ArgumentParser(description="Roll random child-safe PBL theme seeds.")
    parser.add_argument(
        "--seed-file",
        type=Path,
        default=default_seed_file,
        help="Path to theme-seeds.json. Defaults to the skill's references/theme-seeds.json.",
    )
    parser.add_argument(
        "--count",
        type=int,
        default=DEFAULT_COUNT,
        help=f"Number of seeds to roll. Default: {DEFAULT_COUNT}; max: {MAX_COUNT}.",
    )
    parser.add_argument(
        "--categories",
        nargs="*",
        help="Optional category allowlist, e.g. --categories material place phenomenon role.",
    )
    parser.add_argument(
        "--seed",
        type=int,
        help="Optional deterministic RNG seed for debugging/replay. Omit for real randomness.",
    )
    parser.add_argument(
        "--compact",
        action="store_true",
        help="Print compact JSON instead of pretty JSON.",
    )
    parser.add_argument(
        "--list-categories",
        action="store_true",
        help="List available categories and exit.",
    )
    return parser.parse_args(argv)


def main(argv: list[str]) -> int:
    args = parse_args(argv)
    categories = load_seed_bank(args.seed_file.expanduser())

    if args.list_categories:
        print(json.dumps(list(categories.keys()), ensure_ascii=False, indent=2))
        return 0

    if args.categories:
        missing = [name for name in args.categories if name not in categories]
        if missing:
            raise SystemExit(f"Unknown categories: {', '.join(missing)}")
        categories = {name: categories[name] for name in args.categories}

    count = max(MIN_COUNT, min(args.count, MAX_COUNT))
    rng: random.Random
    if args.seed is None:
        rng = random.SystemRandom()
    else:
        rng = random.Random(args.seed)

    results = roll(categories, count, rng)
    print(json.dumps(results, ensure_ascii=False, separators=(",", ":") if args.compact else None, indent=None if args.compact else 2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
