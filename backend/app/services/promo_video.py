"""Turn a script into a vertical MP4: AI scenes of the product, big captions and a Korean voice.

A version made of moving stills is ready in about a minute. It is then replaced by one whose
scenes really move. Scenes are cached, so a changed caption or another script reuses them.
"""

import asyncio
import hashlib
import json
import logging
import re
import subprocess
import tempfile
import time
import uuid
import wave
from pathlib import Path

import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont

from app.services import local_ai
from app.services.ai_image_gen import GENERATED_DIR, read_reference
from app.services.product_identity import describe_product, place_scene, use_scene

logger = logging.getLogger(__name__)

W, H, FPS = 1080, 1920, 30
MAX_SCENES = 20
SCENE_DIR = GENERATED_DIR / "scenes"
FONT = "C:/Windows/Fonts/malgunbd.ttf"
KEEP = "The product keeps its exact shape, color, material and proportions. Realistic photo, no text, no logo."

# kind -> (still prompt, motion prompt or None when a slow zoom is enough)
SHOTS = {
    "use": ("{use} Vertical photo, natural daylight. " + KEEP,
            "The person moves naturally and gently with a slight smile, steady camera, realistic. The product stays solid and keeps its shape."),
    "place": ("The product from image 1 ({subject}) {place}, seen from slightly above, "
              "warm morning light, nobody in the picture. Vertical lifestyle product photo. " + KEEP,
              "Slow cinematic push-in toward the product, soft sunlight moving across the scene. The product stays perfectly still and solid."),
    "hero": ("The product from image 1 ({subject}) alone in the center on a smooth pastel studio background, soft shadow. "
             "Vertical commercial product photo. " + KEEP,
             "The camera slowly orbits a little around the product, studio light glides over its surface. The product is rigid and unchanged."),
    "detail": ("Close-up of the product from image 1 ({subject}) showing its material and finish, soft side light. "
               "Vertical macro product photo. " + KEEP, None),
}
# Which shot each scene of the script shows. Scenes repeat a shot only with another framing.
SEQUENCE = ("use", "place", "hero", "detail", "use", "place", "hero")

_jobs: dict[str, dict] = {}
_tasks: set[asyncio.Task] = set()


def _ffmpeg(*args: str) -> None:
    done = subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error", *args], capture_output=True)
    if done.returncode:
        raise RuntimeError(f"ffmpeg: {done.stderr.decode(errors='replace')[-400:]}")


def _speak(lines: list[str], folder: Path) -> list[float]:
    """voice-0.wav and so on, spoken by the Korean voice of Windows. Returns their lengths, 0 where there is none."""
    (folder / "lines.json").write_text(json.dumps(lines, ensure_ascii=False), encoding="utf-8")
    script = """
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$lines = ConvertFrom-Json (Get-Content -Raw -Encoding UTF8 lines.json)
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
$voice.SelectVoiceByHints('NotSet', 'NotSet', 0, [Globalization.CultureInfo]'ko-KR')
if ($voice.Voice.Culture.Name -ne 'ko-KR') { exit 3 }
$voice.Rate = 2
for ($i = 0; $i -lt $lines.Count; $i++) {
  if ($lines[$i]) { $voice.SetOutputToWaveFile("$pwd\\voice-$i.wav"); $voice.Speak($lines[$i]) }
}
$voice.Dispose()
"""
    (folder / "speak.ps1").write_text(script, encoding="utf-8-sig")
    done = subprocess.run(["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "speak.ps1"], cwd=folder, capture_output=True,
                          creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    if done.returncode:
        logger.warning("no Korean voice: %s", done.stderr.decode(errors="replace")[-200:])
        return [0.0] * len(lines)
    lengths = []
    for i in range(len(lines)):
        path = folder / f"voice-{i}.wav"
        if path.exists():
            with wave.open(str(path)) as w:
                lengths.append(w.getnframes() / w.getframerate())
        else:
            lengths.append(0.0)
    return lengths


def _wrap(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont, width: int) -> list[str]:
    lines = [""]
    for word in text.split():
        trial = f"{lines[-1]} {word}".strip()
        if lines[-1] and draw.textlength(trial, font) > width:
            lines.append(word)
        else:
            lines[-1] = trial
    return [line for line in lines if line]


def _caption(text: str, path: Path, big: bool) -> None:
    """The caption as a transparent picture, above the area that the apps cover with their buttons."""
    image = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    size = 88 if big else 74
    while True:
        font = ImageFont.truetype(FONT, size)
        lines = _wrap(draw, text, font, W - 200)
        if size <= 48 or (len(lines) <= 3 and all(draw.textlength(line, font) <= W - 200 for line in lines)):
            break
        size -= 6
    step = int(size * 1.35)
    y = int(H * 0.74) - step * len(lines)
    if lines:
        shade = Image.new("L", (1, H), 0)
        top, bottom = y - 160, int(H * 0.74) + 200
        for row in range(max(0, top), min(H, bottom)):
            edge = min(row - top, bottom - row) / 180
            shade.putpixel((0, row), int(150 * min(1, edge)))
        image.paste((0, 0, 0, 255), (0, 0), shade.resize((W, H)))
        draw = ImageDraw.Draw(image)
    for line in lines:
        draw.text(((W - draw.textlength(line, font)) / 2, y), line, font=font, fill="white", stroke_width=3, stroke_fill=(0, 0, 0, 170))
        y += step
    draw.text((48, 150), "AI로 만든 영상", font=ImageFont.truetype(FONT, 30), fill=(255, 255, 255, 210), stroke_width=2, stroke_fill=(0, 0, 0, 140))
    image.save(path)


def _compose(scenes: list[dict], shots: dict[str, Path], out: Path) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        voices = _speak([s["narration"] for s in scenes], folder)
        used: dict[str, int] = {}
        for i, scene in enumerate(scenes):
            seconds = max(scene["duration"], voices[i] + 0.4 if voices[i] else 0)
            kind = SEQUENCE[i % len(SEQUENCE)]
            again = used.get(kind, 0)
            used[kind] = again + 1
            source = shots[kind]
            _caption(scene["text"], folder / "caption.png", big=i == 0)
            # A shot that comes back is mirrored and closer, so that it reads as another cut.
            zoom = 1 + 0.14 * (again % 3)
            fill = f"scale={int(W * zoom / 2) * 2}:{int(H * zoom / 2) * 2}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H}"
            mirror = ",hflip" if again % 2 else ""
            if source.suffix == ".mp4":
                length = local_ai.CLIP_FRAMES / local_ai.CLIP_FPS
                video = ["-i", str(source)]
                picture = f"[0:v]setpts={max(1, seconds / length + 0.02):.4f}*PTS,{fill}{mirror},unsharp=5:5:0.5,fps={FPS}"
            else:
                frames = int(seconds * FPS) + 1
                video = ["-loop", "1", "-framerate", str(FPS), "-i", str(source)]
                # Zooming a doubled picture avoids the shaking of whole-pixel steps.
                picture = (f"[0:v]{fill}{mirror},scale={W * 2}:{H * 2},"
                           f"zoompan=z='1+0.10*on/{frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s={W}x{H}:fps={FPS}")
            fade = ",fade=in:st=0:d=0.25:alpha=1" if i else ""
            sound = ["-i", str(folder / f"voice-{i}.wav")] if voices[i] else ["-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono"]
            _ffmpeg(*video, "-loop", "1", "-framerate", str(FPS), "-i", str(folder / "caption.png"), *sound,
                    "-filter_complex", f"{picture}[bg];[1:v]format=rgba{fade}[text];[bg][text]overlay=0:0,format=yuv420p[v];[2:a]apad[a]",
                    "-map", "[v]", "-map", "[a]", "-t", f"{seconds:.3f}", "-r", str(FPS), "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
                    "-c:a", "aac", "-ar", "44100", "-ac", "2", "-b:a", "128k", str(folder / f"part-{i}.mp4"))
        (folder / "parts.txt").write_text("".join(f"file 'part-{i}.mp4'\n" for i in range(len(scenes))), encoding="utf-8")
        _ffmpeg("-f", "concat", "-safe", "0", "-i", str(folder / "parts.txt"), "-c", "copy", "-movflags", "+faststart", str(folder / "all.mp4"))
        out.write_bytes((folder / "all.mp4").read_bytes())


async def _make(job: dict, name: str, scenes: list[dict], reference: bytes) -> None:
    subject = (await describe_product(name))[0] or "product"
    key = hashlib.sha256(reference + subject.encode()).hexdigest()[:20]
    kinds = list(dict.fromkeys(SEQUENCE[i % len(SEQUENCE)] for i in range(len(scenes))))
    SCENE_DIR.mkdir(exist_ok=True)
    prefix = uuid.uuid4().hex

    job["total"] = len(kinds) + sum(1 for k in kinds if SHOTS[k][1])
    stills: dict[str, Path] = {}
    for kind in kinds:
        job["step"] = f"장면 그리는 중 ({len(stills) + 1}/{len(kinds)})"
        path = SCENE_DIR / f"{key}-{kind}.png"
        if not path.exists():
            prompt = SHOTS[kind][0].format(subject=subject, use=use_scene(subject), place=place_scene(subject))
            path.write_bytes(await local_ai.redraw(prompt, reference, 864, 1536, seed=7))
        stills[kind] = path
        job["done"] += 1

    shots = {k: clip if (clip := SCENE_DIR / f"{key}-{k}.mp4").exists() else p for k, p in stills.items()}
    moving = [k for k in kinds if SHOTS[k][1]]
    if any(shots[k].suffix != ".mp4" for k in moving):
        job["step"] = "먼저 볼 영상을 합치는 중"
        out = GENERATED_DIR / f"{prefix}-0.mp4"
        await asyncio.to_thread(_compose, scenes, stills, out)
        job["url"] = f"/generated/{out.name}"
    for i, kind in enumerate(moving):
        if shots[kind].suffix != ".mp4":
            job["step"] = f"장면을 움직이게 만드는 중 ({i + 1}/{len(moving)})"
            clip = SCENE_DIR / f"{key}-{kind}.mp4"
            clip.write_bytes(await local_ai.animate(SHOTS[kind][1], stills[kind].read_bytes(), seed=7))
            shots[kind] = clip
        job["done"] += 1
    job["step"] = "자막과 음성을 합치는 중"
    out = GENERATED_DIR / f"{prefix}-1.mp4"
    await asyncio.to_thread(_compose, scenes, shots, out)
    job.update(url=f"/generated/{out.name}", status="done", step="")
    (GENERATED_DIR / f"{prefix}-0.mp4").unlink(missing_ok=True)


async def _guard(job: dict, *args) -> None:
    try:
        await _make(job, *args)
    except Exception as exc:
        logger.exception("video rendering failed")
        job.update(status="error", step=type(exc).__name__)


def start(name: str, scenes: list[dict], reference: str) -> dict:
    """Begin a video. Raises ValueError when the input cannot be used."""
    clean = []
    for s in scenes[:MAX_SCENES]:
        text, narration = (re.sub(r"\s+", " ", str(s.get(k) or "")).strip()[:300] for k in ("text", "narration"))
        try:
            duration = float(s.get("duration") or 0)
        except (TypeError, ValueError):
            duration = 0
        clean.append({"text": text, "narration": narration, "duration": min(max(duration, 1.0), 15.0)})
    if not clean:
        raise ValueError("no scenes")
    picture = read_reference(reference)
    if not picture:
        raise ValueError("no picture")
    job = {"id": uuid.uuid4().hex, "status": "running", "step": "준비 중", "done": 0, "total": 1, "url": "", "started": time.time()}
    for old in [k for k, v in _jobs.items() if v["status"] != "running" and time.time() - v["started"] > 86400]:
        del _jobs[old]
    _jobs[job["id"]] = job
    task = asyncio.create_task(_guard(job, name, clean, picture))
    _tasks.add(task)
    task.add_done_callback(_tasks.discard)
    return job


def status(job_id: str) -> dict | None:
    return _jobs.get(job_id)
