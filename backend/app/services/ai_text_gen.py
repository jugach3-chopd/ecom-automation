"""Multi-provider JSON text generation: Gemini -> OpenAI -> Pollinations (keyless)."""

import asyncio
import json
import logging
import re
import time

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

MAX_ATTEMPTS = 3

_pollinations_lock = asyncio.Lock()
_free_again_at = 0.0


class DailyLimit(Exception):
    """The keyless service has given all its replies for today."""


def ai_status() -> dict:
    """Which service writes, and in how many minutes the free one answers again (0 when it is available)."""
    wait = max(0, _free_again_at - time.time())
    return {"provider": text_provider(), "wait_minutes": round(wait / 60) if text_provider() == "pollinations" else 0}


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
    global _free_again_at
    if time.time() < _free_again_at:
        raise DailyLimit
    async with _pollinations_lock:
        for _ in range(2):
            try:
                return await _chat("https://text.pollinations.ai/openai", "openai", prompt, {})
            except httpx.HTTPStatusError as exc:
                retry_after = exc.response.headers.get("retry-after", "")
                if exc.response.status_code == 402 and retry_after.isdigit() and int(retry_after) > 600:
                    _free_again_at = time.time() + int(retry_after)
                    raise DailyLimit from exc
                if exc.response.status_code not in (402, 429) or not retry_after.isdigit() or int(retry_after) > 60:
                    raise
                await asyncio.sleep(int(retry_after) + 1)
        return await _chat("https://text.pollinations.ai/openai", "openai", prompt, {})


def text_provider() -> str:
    return "gemini" if settings.gemini_api_key else "openai" if settings.openai_api_key else "pollinations"


async def proofread(data: dict, source: str, context: str, validate) -> dict:
    """Let the small keyless model correct its own Korean once. The larger models do not need it."""
    if source != "pollinations":
        return data
    prompt = f"""당신은 까다로운 한국어 교열 편집자입니다. 아래 JSON은 초안입니다. 같은 구조와 항목 수로 고친 JSON만 출력하세요.

## 사실 (여기 없는 재질, 성능, 효과, 수치가 초안에 있으면 지울 것)
{context}

## 고치는 방법
- 뜻이 통하지 않는 비유, 조사나 어미가 틀린 문장, 번역투를 자연스러운 존댓말로 다시 쓸 것.
- 짧은 문구는 끊긴 문장이 아니라 그대로 광고에 쓸 수 있는 완성된 말로 만들 것.
- 서로 같은 말을 하는 항목은 하나를 다른 구체적 내용으로 바꿀 것.
- 괜찮은 문장은 그대로 두고, 길이를 줄이지 말 것. JSON의 키 이름은 바꾸지 말 것.

## 초안
{json.dumps(data, ensure_ascii=False)}"""
    try:
        fixed = parse_json_object(await _pollinations(prompt))
        validate(fixed, True)
        return fixed
    except Exception as exc:
        logger.warning("proofreading skipped: %s", type(exc).__name__)
        return data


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
            except DailyLimit:
                logger.warning("the free text service has reached its daily limit")
                break
            except Exception as exc:
                # Status only: str(exc) can carry the request URL.
                detail = exc.response.status_code if isinstance(exc, httpx.HTTPStatusError) else repr(exc)
                # Identical prompts return a cached identical answer, so say what was wrong.
                feedback = f"\n\n이전 답변의 문제: {str(detail)[:200]}. 이 문제를 고쳐 처음부터 다시 작성하세요."
                logger.warning("text generation via %s failed (attempt %d): %s", name, attempt + 1, detail)
    return None
