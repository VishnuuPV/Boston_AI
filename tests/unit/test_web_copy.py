"""Rules for the text on the web pages that a reader could otherwise break without noticing (Step 8, D-069):
explanations and tour texts quote no measured figure and no model name, and every tour stop exists on a page."""
from __future__ import annotations

import re
from pathlib import Path

import pytest

SRC = Path(__file__).resolve().parents[2] / "web" / "src"
EXPLAIN = sorted((SRC / "lib" / "explain").glob("*.tsx"))
TOUR = SRC / "lib" / "tour.ts"

# a figure with a measured unit, a k-of-n result, a percentage, or the name of a model or weights file
MEASURED = re.compile(r"\b\d+(\.\d+)?\s?(ms|MB|GB|images/s|fps)\b|\b\d+\s?/\s?\d+\b|\b\d+ of \d+\b|\d\s?%|percent\b", re.I)
MODEL = re.compile(r"gemma|qwen|moondream|yolo11|yoloe|\.pt\b", re.I)
# general statements, not results: what p99 means
ALLOWED = {"99 of 100"}


def _text(p: Path) -> str:
    code = p.read_text(encoding="utf-8")
    code = re.sub(r"^\s*//.*$", "", code, flags=re.M)
    return re.sub(r"\$\{[^}]*\}|\{[^{}\n]*\}", " ", code)  # live values are allowed


@pytest.mark.parametrize("path", [*EXPLAIN, TOUR], ids=lambda p: p.name)
def test_explanations_quote_no_result(path: Path) -> None:
    text = _text(path)
    found = [m.group(0) for m in MEASURED.finditer(text) if m.group(0) not in ALLOWED]
    found += [m.group(0) for m in MODEL.finditer(text)]
    assert not found, f"{path.name}: type no figure or model name, pass the live value in: {found}"


def test_every_tour_stop_is_on_a_page() -> None:
    targets = re.findall(r'target: "([\w-]+)"', TOUR.read_text(encoding="utf-8"))
    pages = "\n".join(p.read_text(encoding="utf-8") for p in SRC.rglob("*.tsx"))
    marked = set(re.findall(r'data-tour="([\w-]+)"', pages)) | set(re.findall(r'data-tour=\{[^}]*"([\w-]+)"', pages))
    assert targets and not [t for t in targets if t not in marked]


def test_the_camera_wall_says_its_g_numbers_are_tentative() -> None:
    player = (SRC / "player" / "Player.tsx").read_text(encoding="utf-8")
    assert "hasGids && " in player and "<Tentative />" in player


def test_tentative_stays_visible_in_the_shared_label() -> None:
    ui = (SRC / "components" / "ui.tsx").read_text(encoding="utf-8")
    assert "TENTATIVE identity" in ui
