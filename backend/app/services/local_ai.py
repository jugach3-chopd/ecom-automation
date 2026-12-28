"""Images and video clips made on this computer's graphics card, through a ComfyUI install.

Used when ComfyUI and its models are present. It draws products far more accurately than the
free web service, leaves no watermark, and nothing is sent outside this computer.
"""

import asyncio
import io
import logging
import os
import random
import subprocess
import time
import uuid
from pathlib import Path

import httpx
from PIL import Image

from app.core.config import settings

logger = logging.getLogger(__name__)

IMAGE_MODEL = "z_image_turbo_int8_convrot.safetensors"
EDIT_MODEL = "flux-2-klein-4b-fp8.safetensors"
VIDEO_MODEL = "Wan2_1-I2V-14B-480p_fp8_e4m3fn_scaled_KJ.safetensors"
VIDEO_LORA = "lightx2v_I2V_14B_480p_cfg_step_distill_rank64_bf16.safetensors"
CLIP_FPS = 16
CLIP_FRAMES = 65
IDLE_SECONDS = 600
STILL_VIDEO = "blurry, distorted, deformed, morphing, melting, extra objects, text, watermark, static"

_lock = asyncio.Lock()
_server: subprocess.Popen | None = None
_idle: asyncio.Task | None = None


def _folder() -> Path:
    return Path(settings.comfyui_dir)


def _python() -> Path:
    return _folder() / "venv" / "Scripts" / "python.exe"


def _has(*files: str) -> bool:
    return _python().exists() and all((_folder() / "models" / f).exists() for f in files)


def images_available() -> bool:
    return _has(f"diffusion_models/{IMAGE_MODEL}", f"diffusion_models/{EDIT_MODEL}",
                "text_encoders/qwen_3_4b.safetensors", "vae/ae.safetensors", "vae/flux2-vae.safetensors")


def video_available() -> bool:
    return _has(f"diffusion_models/{VIDEO_MODEL}", f"loras/{VIDEO_LORA}",
                "text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors", "vae/Wan2_1_VAE_bf16.safetensors")


async def _up(client: httpx.AsyncClient) -> bool:
    try:
        return (await client.get("/system_stats", timeout=5)).status_code == 200
    except httpx.HTTPError:
        return False


async def _ensure_server(client: httpx.AsyncClient) -> None:
    global _server
    if await _up(client):
        return
    out = Path(__file__).resolve().parents[2] / "generated_images" / "comfyui"
    out.mkdir(parents=True, exist_ok=True)
    with open(out / "server.log", "w", encoding="utf-8") as log:
        _server = subprocess.Popen(
            [str(_python()), "-u", "main.py", "--port", str(httpx.URL(settings.comfyui_url).port), "--output-directory", str(out)],
            cwd=_folder(), stdout=log, stderr=subprocess.STDOUT, env={**os.environ, "PYTHONUTF8": "1"},
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
    for _ in range(120):
        await asyncio.sleep(2)
        if await _up(client):
            return
        if _server.poll() is not None:
            break
    raise RuntimeError("ComfyUI did not start, see generated_images/comfyui/server.log")


async def _stop_when_idle() -> None:
    """Give the graphics memory back when nothing was asked for a while. Only stops a server started here."""
    global _server
    await asyncio.sleep(IDLE_SECONDS)
    async with _lock:
        if _server and _server.poll() is None:
            # The venv launcher starts the real process as a child, so the whole tree has to end.
            subprocess.run(["taskkill", "/PID", str(_server.pid), "/T", "/F"], capture_output=True)
        _server = None


async def _run(graph: dict, output: str, uploads: dict[str, bytes] | None = None, timeout: int = 900) -> bytes:
    """Run one workflow and return the file its `output` node made."""
    global _idle
    if _idle:
        _idle.cancel()
        _idle = None
    try:
        async with _lock, httpx.AsyncClient(base_url=settings.comfyui_url, timeout=60) as client:
            await _ensure_server(client)
            for name, data in (uploads or {}).items():
                (await client.post("/upload/image", files={"image": (name, data)}, data={"overwrite": "true"})).raise_for_status()
            resp = await client.post("/prompt", json={"prompt": graph, "client_id": uuid.uuid4().hex})
            if resp.status_code != 200:
                raise RuntimeError(f"ComfyUI refused the workflow: {resp.text[:500]}")
            job = resp.json()["prompt_id"]
            end = time.time() + timeout
            while time.time() < end:
                await asyncio.sleep(1)
                entry = (await client.get(f"/history/{job}")).json().get(job)
                if not entry:
                    continue
                if entry["status"].get("status_str") != "success":
                    errors = [m[1].get("exception_message", "") for m in entry["status"].get("messages", []) if m[0] == "execution_error"]
                    raise RuntimeError(f"ComfyUI failed: {errors[:1]}")
                made = entry["outputs"][output]
                file = next(f for files in made.values() if isinstance(files, list) for f in files if isinstance(f, dict))
                got = await client.get("/view", params={"filename": file["filename"], "subfolder": file["subfolder"], "type": file["type"]})
                got.raise_for_status()
                return got.content
            await client.post("/interrupt")
            raise TimeoutError("ComfyUI took too long")
    finally:
        _idle = asyncio.create_task(_stop_when_idle())


def _node(kind: str, **inputs) -> dict:
    return {"class_type": kind, "inputs": inputs}


async def draw(prompt: str, width: int, height: int, seed: int | None = None) -> bytes:
    """A new picture (PNG) from a description."""
    return await _run({
        "1": _node("UNETLoader", unet_name=IMAGE_MODEL, weight_dtype="default"),
        "2": _node("ModelSamplingAuraFlow", model=["1", 0], shift=3.0),
        "3": _node("CLIPLoader", clip_name="qwen_3_4b.safetensors", type="lumina2", device="default"),
        "4": _node("VAELoader", vae_name="ae.safetensors"),
        "5": _node("CLIPTextEncode", clip=["3", 0], text=prompt),
        "6": _node("ConditioningZeroOut", conditioning=["5", 0]),
        "7": _node("EmptySD3LatentImage", width=width // 16 * 16, height=height // 16 * 16, batch_size=1),
        "8": _node("KSampler", model=["2", 0], positive=["5", 0], negative=["6", 0], latent_image=["7", 0],
                   seed=random.randrange(2**32) if seed is None else seed, steps=8, cfg=1.0,
                   sampler_name="res_multistep", scheduler="simple", denoise=1.0),
        "9": _node("VAEDecode", samples=["8", 0], vae=["4", 0]),
        "10": _node("PreviewImage", images=["9", 0]),
    }, "10")


async def redraw(prompt: str, reference: bytes, width: int, height: int, seed: int | None = None) -> bytes:
    """The product of `reference` in another scene (PNG). The prompt calls it "the product from image 1"."""
    name = f"ecom_{uuid.uuid4().hex}.png"
    buffer = io.BytesIO()
    Image.open(io.BytesIO(reference)).convert("RGB").save(buffer, "PNG")
    w, h = width // 16 * 16, height // 16 * 16
    try:
        return await _run({
            "1": _node("UNETLoader", unet_name=EDIT_MODEL, weight_dtype="default"),
            "2": _node("CLIPLoader", clip_name="qwen_3_4b.safetensors", type="flux2", device="default"),
            "3": _node("VAELoader", vae_name="flux2-vae.safetensors"),
            "4": _node("CLIPTextEncode", clip=["2", 0], text=prompt),
            "5": _node("ConditioningZeroOut", conditioning=["4", 0]),
            "6": _node("LoadImage", image=name),
            "7": _node("ImageScaleToTotalPixels", image=["6", 0], upscale_method="lanczos", megapixels=1.0, resolution_steps=1),
            "8": _node("VAEEncode", pixels=["7", 0], vae=["3", 0]),
            "9": _node("ReferenceLatent", conditioning=["4", 0], latent=["8", 0]),
            "10": _node("ReferenceLatent", conditioning=["5", 0], latent=["8", 0]),
            "16": _node("EmptyFlux2LatentImage", width=w, height=h, batch_size=1),
            "17": _node("Flux2Scheduler", steps=4, width=w, height=h),
            "18": _node("CFGGuider", model=["1", 0], positive=["9", 0], negative=["10", 0], cfg=1.0),
            "19": _node("KSamplerSelect", sampler_name="euler"),
            "20": _node("RandomNoise", noise_seed=random.randrange(2**32) if seed is None else seed),
            "21": _node("SamplerCustomAdvanced", noise=["20", 0], guider=["18", 0], sampler=["19", 0], sigmas=["17", 0], latent_image=["16", 0]),
            "22": _node("VAEDecode", samples=["21", 0], vae=["3", 0]),
            "23": _node("PreviewImage", images=["22", 0]),
        }, "23", {name: buffer.getvalue()})
    finally:
        (_folder() / "input" / name).unlink(missing_ok=True)


async def animate(prompt: str, picture: bytes, width: int = 432, height: int = 768, seed: int = 0) -> bytes:
    """A four-second silent clip (MP4) that starts from `picture`."""
    name = f"ecom_{uuid.uuid4().hex}.png"
    try:
        return await _run({
            "1": _node("UNETLoader", unet_name=VIDEO_MODEL, weight_dtype="default"),
            "2": _node("LoraLoaderModelOnly", model=["1", 0], lora_name=VIDEO_LORA, strength_model=1.0),
            "3": _node("ModelSamplingSD3", model=["2", 0], shift=5.0),
            "4": _node("CLIPLoader", clip_name="umt5_xxl_fp8_e4m3fn_scaled.safetensors", type="wan", device="default"),
            "5": _node("VAELoader", vae_name="Wan2_1_VAE_bf16.safetensors"),
            "6": _node("LoadImage", image=name),
            "7": _node("CLIPTextEncode", clip=["4", 0], text=prompt),
            "8": _node("CLIPTextEncode", clip=["4", 0], text=STILL_VIDEO),
            "9": _node("WanImageToVideo", positive=["7", 0], negative=["8", 0], vae=["5", 0], width=width, height=height,
                       length=CLIP_FRAMES, batch_size=1, start_image=["6", 0]),
            "10": _node("KSampler", model=["3", 0], positive=["9", 0], negative=["9", 1], latent_image=["9", 2], seed=seed,
                        steps=4, cfg=1.0, sampler_name="euler", scheduler="simple", denoise=1.0),
            "11": _node("VAEDecode", samples=["10", 0], vae=["5", 0]),
            "12": _node("CreateVideo", images=["11", 0], fps=CLIP_FPS),
            "13": _node("SaveVideo", video=["12", 0], filename_prefix="clip", format="mp4", codec="h264"),
        }, "13", {name: picture})
    finally:
        (_folder() / "input" / name).unlink(missing_ok=True)
