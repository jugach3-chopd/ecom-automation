"""Multi-provider JSON text generation: Gemini -> OpenAI -> Pollinations (keyless)."""

import asyncio
import json
import logging
import re

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

MAX_ATTEMPTS = 3

_pollinations_lock = asyncio.Lock()


def parse_json_object(text: str) -> dict:
    match = re.search(r"\{.*\}", text, re.S)
    if not match:
        raise ValueError("no JSON object in model response")
    return json.loads(match.group(0), strict=False)


async def _gemini(prompt: str) -> str:
    async with httpx.AsyncClient(timeout=90) as client:
        resp = await client.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/{settings.gemini_model}:generateContent",
            headers={"x-goog-api-key": settings.gemini_api_key},
            json={
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"responseMimeType": "application/json"},
            },
        )
        resp.raise_for_status()
        return resp.json()["candidates"][0]["content"]["parts"][0]["text"]


async def _chat(url: str, model: str, prompt: str, headers: dict) -> str:
    async with httpx.AsyncClient(timeout=90) as client:
        resp = await client.post(
            url,
            headers=headers,
            json={
                "model": model,
                "messages": [{"role": "user", "content": prompt}],
                "response_format": {"type": "json_object"},
            },
        )
        resp.raise_for_status()
        return resp.json()["choices"][0]["message"]["content"]


async def _openai(prompt: str) -> str:
    return await _chat(
        "https://api.openai.com/v1/chat/completions", settings.openai_text_model, prompt,
        {"Authorization": f"Bearer {settings.openai_api_key}"},
    )


async def _pollinations(prompt: str) -> str:
    # The free tier allows one reply per 45s and says how long to wait in Retry-After.
    async with _pollinations_lock:
        for _ in range(2):
            try:
                return await _chat("https://text.pollinations.ai/openai", "openai", prompt, {})
            except httpx.HTTPStatusError as exc:
                retry_after = exc.response.headers.get("retry-after", "")
                if exc.response.status_code not in (402, 429) or not retry_after.isdigit() or int(retry_after) > 60:
                    raise
                await asyncio.sleep(int(retry_after) + 1)
        return await _chat("https://text.pollinations.ai/openai", "openai", prompt, {})


async def generate_json(prompt: str, validate) -> tuple[dict, str] | None:
    """Return (validated data, provider), or None when every provider fails.

    `validate(data, final)` raises on unusable data; on the final attempt it may
    repair minor problems in place instead.
    """
    providers = []
    if settings.gemini_api_key:
        providers.append(("gemini", _gemini))
    if settings.openai_api_key:
        providers.append(("openai", _openai))
    providers.append(("pollinations", _pollinations))

    for name, call in providers:
        feedback = ""
        for attempt in range(MAX_ATTEMPTS):
            try:
                data = parse_json_object(await call(prompt + feedback))
                validate(data, attempt == MAX_ATTEMPTS - 1)
                return data, name
            except Exception as exc:
                # Status only: str(exc) can carry the request URL.
                detail = exc.response.status_code if isinstance(exc, httpx.HTTPStatusError) else repr(exc)
                # Identical prompts return a cached identical answer, so say what was wrong.
                feedback = f"\n\n이전 답변의 문제: {str(detail)[:200]}. 이 문제를 고쳐 처음부터 다시 작성하세요."
                logger.warning("text generation via %s failed (attempt %d): %s", name, attempt + 1, detail)
    return None
