"""Multi-provider AI image generation service.

0. The AI on this computer (see local_ai), when it is installed
Priority order (tries free first):
1. Pollinations.ai — completely free, no API key needed
2. Hugging Face Inference API — free tier
3. OpenAI DALL-E 3 — paid, needs API key
4. Stability AI — paid, needs API key

Falls back to SVG product renderer if all fail.
"""

import asyncio
import base64
import binascii
import hashlib
import io
import logging
import re
import time
import urllib.parse
from pathlib import Path

import httpx
from PIL import Image

from app.core.config import settings
from app.services import local_ai
from app.services.product_renderer import render_product_svg

logger = logging.getLogger(__name__)

GENERATED_DIR = Path(__file__).resolve().parent.parent.parent / "generated_images"
GENERATED_DIR.mkdir(exist_ok=True)

_provider_status: dict[str, dict] = {
    "pollinations": {"failures": 0, "last_fail": 0},
    "huggingface": {"failures": 0, "last_fail": 0},
    "openai": {"failures": 0, "last_fail": 0},
    "stability": {"failures": 0, "last_fail": 0},
}


def _cache_key(prompt: str, w: int, h: int) -> str:
    return hashlib.md5(f"{prompt}_{w}x{h}".encode()).hexdigest()


def _cached_path(key: str) -> Path | None:
    for ext in (".png", ".jpg", ".webp"):
        p = GENERATED_DIR / f"{key}{ext}"
        if p.exists():
            return p
    return None


MAX_REFERENCE = 20_000_000
UPLOAD_DIR = GENERATED_DIR.parent / "uploads" / "products"


def read_reference(source: str) -> bytes | None:
    """The picture behind a /generated or upload address, or inside a data URL. None when it is not usable."""
    if source.startswith("data:image/"):
        try:
            data = base64.b64decode(source.partition(",")[2], validate=True)
        except binascii.Error:
            return None
        return data if 0 < len(data) <= MAX_REFERENCE else None
    for prefix, folder in (("/generated/", GENERATED_DIR), ("/api/v1/uploads/files/", UPLOAD_DIR)):
        name = source.removeprefix(prefix)
        # Only a plain file name: the address comes from the browser.
        if name != source and re.fullmatch(r"[\w-][\w.-]*", name) and (folder / name).is_file():
            return (folder / name).read_bytes()
    return None


def _is_provider_available(name: str) -> bool:
    s = _provider_status[name]
    if s["failures"] >= 3 and time.time() - s["last_fail"] < 300:
        return False
    return True


def _mark_fail(name: str):
    _provider_status[name]["failures"] += 1
    _provider_status[name]["last_fail"] = time.time()


def _mark_ok(name: str):
    _provider_status[name]["failures"] = 0


_running: dict[str, asyncio.Task] = {}


async def generate_product_image(
    prompt: str,
    negative_prompt: str = "",
    width: int = 800,
    height: int = 800,
    category: str = "electronics",
    product_name: str = "",
    variant: int = 0,
    edit_prompt: str = "",
    reference: str = "",
) -> dict:
    """`edit_prompt` shows the product of the `reference` picture in another scene, so that all pictures show the same product."""
    local = local_ai.images_available()
    picture = read_reference(reference) if local and edit_prompt and reference else None
    if picture:
        key = _cache_key(f"local {hashlib.md5(picture).hexdigest()} {edit_prompt}", width, height)
    else:
        key = _cache_key(f"local {prompt}" if local else prompt, width, height)
    cached = _cached_path(key)
    if cached:
        return {"url": f"/generated/{cached.name}", "provider": "cache", "cached": True}

    # After a page refresh the same image is asked for again while the first request is still at work.
    task = _running.get(key)
    if not task:
        task = asyncio.create_task(_create_image(key, prompt, negative_prompt, width, height, category, product_name, variant, edit_prompt, picture))
        _running[key] = task
        task.add_done_callback(lambda _: _running.pop(key, None))
    return await asyncio.shield(task)


async def _create_image(
    key: str, prompt: str, negative_prompt: str, width: int, height: int, category: str, product_name: str, variant: int,
    edit_prompt: str = "", picture: bytes | None = None,
) -> dict:
    if local_ai.images_available():
        try:
            # Drawn at the size the models know best; the page scales it.
            scale = 1024 / max(width, height)
            size = int(width * scale), int(height * scale)
            data = await (local_ai.redraw(edit_prompt, picture, *size) if picture else local_ai.draw(prompt, *size))
            path = GENERATED_DIR / f"{key}.jpg"
            Image.open(io.BytesIO(data)).convert("RGB").save(path, "JPEG", quality=92)
            return {"url": f"/generated/{path.name}", "provider": "local", "cached": False}
        except Exception as exc:
            logger.warning("image generation on this computer failed: %r", exc)

    providers = [
        ("pollinations", _gen_pollinations),
        ("huggingface", _gen_huggingface),
        ("openai", _gen_openai),
        ("stability", _gen_stability),
    ]

    for name, fn in providers:
        if not _is_provider_available(name):
            continue
        api_key = _get_api_key(name)
        if name not in ("pollinations",) and not api_key:
            continue
        try:
            img_bytes, ext = await fn(prompt, negative_prompt, width, height, api_key)
            if img_bytes and len(img_bytes) > 1000:
                path = GENERATED_DIR / f"{key}{ext}"
                path.write_bytes(img_bytes)
                _mark_ok(name)
                return {"url": f"/generated/{path.name}", "provider": name, "cached": False}
        except Exception as exc:
            detail = exc.response.status_code if isinstance(exc, httpx.HTTPStatusError) else repr(exc)
            logger.warning("image generation via %s failed: %s", name, detail)
            _mark_fail(name)
            continue

    svg = render_product_svg(category, product_name, variant)
    return {"url": "", "svg": svg, "provider": "svg_fallback", "cached": False}


async def generate_thumbnail_images(
    prompts: list[dict], category: str = "electronics", product_name: str = "",
) -> list[dict]:
    results = []
    for i, p in enumerate(prompts):
        result = await generate_product_image(
            prompt=p["prompt"], negative_prompt=p.get("negative_prompt", ""),
            width=p.get("width", 800), height=p.get("height", 800),
            category=category, product_name=product_name, variant=i,
        )
        results.append(result)
    return results


def _get_api_key(provider: str) -> str:
    keys = {
        "huggingface": settings.hf_api_token,
        "openai": settings.openai_api_key,
        "stability": settings.stability_api_key,
    }
    return keys.get(provider, "")


def get_provider_status() -> dict:
    result = {}
    for name, s in _provider_status.items():
        has_key = name == "pollinations" or bool(_get_api_key(name))
        result[name] = {
            "available": _is_provider_available(name) and has_key,
            "has_key": has_key,
            "failures": s["failures"],
            "free": name in ("pollinations", "huggingface"),
        }
    return result


_pollinations_last_call = 0.0
_pollinations_lock = asyncio.Lock()


async def _gen_pollinations(prompt: str, negative: str, w: int, h: int, key: str) -> tuple[bytes, str]:
    # The free tier allows one image per 45s, so parallel requests must queue.
    async with _pollinations_lock:
        try:
            return await _request_pollinations(prompt, negative, w, h, key)
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code < 500:
                raise
            return await _request_pollinations(prompt, negative, w, h, key)


async def _request_pollinations(prompt: str, negative: str, w: int, h: int, _key: str) -> tuple[bytes, str]:
    global _pollinations_last_call
    now = time.time()
    wait = 46 - (now - _pollinations_last_call)
    if wait > 0:
        await asyncio.sleep(wait)

    short = prompt[:500]
    encoded = urllib.parse.quote(short)
    url = f"https://image.pollinations.ai/prompt/{encoded}?width={min(w, 1024)}&height={min(h, 1024)}&nologo=true"
    async with httpx.AsyncClient(timeout=90) as client:
        resp = await client.get(url, follow_redirects=True)
        _pollinations_last_call = time.time()
        if resp.status_code == 402:
            data = resp.json()
            retry_msg = data.get("error", {}).get("message", "")
            if "Retry after" in retry_msg:
                m = re.search(r"Retry after (\d+)s", retry_msg)
                if m:
                    await asyncio.sleep(int(m.group(1)) + 2)
                    resp = await client.get(url, follow_redirects=True)
                    _pollinations_last_call = time.time()
        resp.raise_for_status()
        ct = resp.headers.get("content-type", "")
        ext = ".webp" if "webp" in ct else ".jpg" if "jpeg" in ct else ".png"
        return resp.content, ext


async def _gen_huggingface(prompt: str, negative: str, w: int, h: int, key: str) -> tuple[bytes, str]:
    url = "https://api-inference.huggingface.co/models/stabilityai/stable-diffusion-xl-base-1.0"
    payload = {"inputs": prompt, "parameters": {"negative_prompt": negative, "width": min(w, 1024), "height": min(h, 1024)}}
    async with httpx.AsyncClient(timeout=120) as client:
        resp = await client.post(url, json=payload, headers={"Authorization": f"Bearer {key}"})
        resp.raise_for_status()
        return resp.content, ".png"


async def _gen_openai(prompt: str, negative: str, w: int, h: int, key: str) -> tuple[bytes, str]:
    size = "1024x1024"
    async with httpx.AsyncClient(timeout=60) as client:
        resp = await client.post(
            "https://api.openai.com/v1/images/generations",
            json={"model": "dall-e-3", "prompt": prompt[:4000], "n": 1, "size": size, "quality": "standard", "response_format": "url"},
            headers={"Authorization": f"Bearer {key}"},
        )
        resp.raise_for_status()
        img_url = resp.json()["data"][0]["url"]
        img_resp = await client.get(img_url)
        return img_resp.content, ".png"


async def _gen_stability(prompt: str, negative: str, w: int, h: int, key: str) -> tuple[bytes, str]:
    async with httpx.AsyncClient(timeout=60) as client:
        resp = await client.post(
            "https://api.stability.ai/v1/generation/stable-diffusion-xl-1024-v1-0/text-to-image",
            json={
                "text_prompts": [{"text": prompt, "weight": 1}, {"text": negative, "weight": -1}],
                "cfg_scale": 7, "width": min(w, 1024), "height": min(h, 1024), "steps": 30, "samples": 1,
            },
            headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json", "Accept": "image/png"},
        )
        resp.raise_for_status()
        return resp.content, ".png"
