"""Thumbnail concepts: image prompts plus the text laid over the image."""

from dataclasses import dataclass, field
from enum import Enum

from app.services.product_identity import place_scene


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

KEEP = "keeping its exact shape, color, material and proportions. Realistic photo, soft light, no text, no logo."

# (style, name, color, prompt, prompt for redrawing the first picture's product). Camera and lens terms are left out on purpose: they make image models draw portraits.
CONCEPTS = [
    (ThumbnailStyle.CLEAN_WHITE, "깨끗한 흰 배경", "#FF6B35",
     "{subject}, the whole product standing on the floor with generous empty margins on every side, product fills half of the picture height, commercial product photo, plain white background, soft light, sharp focus, no text, no logo", ""),
    (ThumbnailStyle.LIFESTYLE, "생활 속 장면", "#C8956C",
     "{subject} placed in a bright everyday setting, product in the center, realistic product photo, natural light",
     "The product from image 1 ({subject}) {place}, bright natural light, seen in a real lived-in scene with softly blurred surroundings, whole product in the middle, the surface it stands on fills the bottom third of the picture, " + KEEP),
    (ThumbnailStyle.GRADIENT, "컬러 배경", "#6366F1",
     "{subject}, whole product clearly visible, minimal commercial product photo, smooth pastel gradient background, soft light",
     "The product from image 1 ({subject}) from a slightly different angle, whole product standing in the middle, plain floor fills the bottom third of the picture, on a smooth pastel gradient studio background, " + KEEP),
]


def generate_thumbnail_variants(spec: ThumbnailSpec) -> list[dict]:
    platform = PLATFORM_SPECS.get(spec.platform, PLATFORM_SPECS["smartstore"])
    # The only badge the seller's own input can prove is a discount.
    badge = ""
    if spec.original_price > spec.price > 0:
        percent = int((1 - spec.price / spec.original_price) * 100)
        badge = f"{percent}% 할인" if percent else ""

    variants = []
    for i, (style, concept, color, prompt, edit) in enumerate(CONCEPTS):
        text = spec.texts[i % len(spec.texts)] if spec.texts else spec.product_name
        variants.append({
            "variant": chr(65 + i),
            "style": style.value,
            "concept": concept,
            "color": color,
            "prompt": prompt.format(subject=spec.subject) if spec.subject else "",
            "edit_prompt": edit.format(subject=spec.subject, place=place_scene(spec.subject)) if spec.subject else "",
            "text": text if platform["text"] else "",
            "badge": badge if platform["text"] else "",
            "dimensions": platform["size"],
        })
    return variants
