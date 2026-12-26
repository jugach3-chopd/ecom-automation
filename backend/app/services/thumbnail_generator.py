"""Thumbnail concepts: image prompts plus the text laid over the image."""

from dataclasses import dataclass, field
from enum import Enum


class ThumbnailStyle(str, Enum):
    CLEAN_WHITE = "clean_white"
    LIFESTYLE = "lifestyle"
    GRADIENT = "gradient"


@dataclass
class ThumbnailSpec:
    product_name: str
    subject: str | None = None  # English description of the product, None when unknown
    platform: str = "smartstore"
    texts: list[str] = field(default_factory=list)
    price: int = 0
    original_price: int = 0


PLATFORM_SPECS = {
    "smartstore": {"size": (800, 800), "text": True},
    "coupang": {"size": (500, 500), "text": True},
    "amazon": {"size": (1000, 1000), "text": False},  # Amazon: no text on main image
    "11st": {"size": (640, 640), "text": True},
}

# Camera and lens terms are left out on purpose: they make image models draw portraits.
CONCEPTS = [
    (ThumbnailStyle.CLEAN_WHITE, "깨끗한 흰 배경", "#FF6B35",
     "{subject}, whole product clearly visible, commercial product photo, plain white background, soft light, sharp focus"),
    (ThumbnailStyle.LIFESTYLE, "생활 속 장면", "#C8956C",
     "{subject} placed in a bright everyday setting, product in the center, realistic product photo, natural light"),
    (ThumbnailStyle.GRADIENT, "컬러 배경", "#6366F1",
     "{subject}, whole product clearly visible, minimal commercial product photo, smooth pastel gradient background, soft light"),
]


def generate_thumbnail_variants(spec: ThumbnailSpec) -> list[dict]:
    platform = PLATFORM_SPECS.get(spec.platform, PLATFORM_SPECS["smartstore"])
    # The only badge the seller's own input can prove is a discount.
    badge = ""
    if spec.original_price > spec.price > 0:
        percent = int((1 - spec.price / spec.original_price) * 100)
        badge = f"{percent}% 할인" if percent else ""

    variants = []
    for i, (style, concept, color, prompt) in enumerate(CONCEPTS):
        text = spec.texts[i % len(spec.texts)] if spec.texts else spec.product_name
        variants.append({
            "variant": chr(65 + i),
            "style": style.value,
            "concept": concept,
            "color": color,
            "prompt": prompt.format(subject=spec.subject) if spec.subject else "",
            "text": text if platform["text"] else "",
            "badge": badge if platform["text"] else "",
            "dimensions": platform["size"],
        })
    return variants
