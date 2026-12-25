"""Image upload API endpoints."""

import uuid
import shutil
from pathlib import Path

from fastapi import APIRouter, UploadFile, File, HTTPException

router = APIRouter(prefix="/uploads", tags=["uploads"])

UPLOAD_DIR = Path(__file__).resolve().parent.parent.parent / "uploads" / "products"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
MAX_SIZE = 10 * 1024 * 1024  # 10MB


@router.post("/product-image")
async def upload_product_image(file: UploadFile = File(...)):
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(400, f"지원하지 않는 파일 형식입니다. (허용: jpg, png, webp, gif)")

    contents = await file.read()
    if len(contents) > MAX_SIZE:
        raise HTTPException(400, "파일 크기가 10MB를 초과합니다.")

    ext = file.filename.rsplit(".", 1)[-1] if "." in file.filename else "jpg"
    filename = f"{uuid.uuid4().hex[:12]}.{ext}"
    filepath = UPLOAD_DIR / filename

    with open(filepath, "wb") as f:
        f.write(contents)

    return {
        "url": f"/api/v1/uploads/files/{filename}",
        "filename": filename,
        "size": len(contents),
    }


@router.post("/product-images")
async def upload_multiple_images(files: list[UploadFile] = File(...)):
    results = []
    for file in files[:5]:  # max 5 images
        if file.content_type not in ALLOWED_TYPES:
            continue
        contents = await file.read()
        if len(contents) > MAX_SIZE:
            continue
        ext = file.filename.rsplit(".", 1)[-1] if "." in file.filename else "jpg"
        filename = f"{uuid.uuid4().hex[:12]}.{ext}"
        filepath = UPLOAD_DIR / filename
        with open(filepath, "wb") as f:
            f.write(contents)
        results.append({
            "url": f"/api/v1/uploads/files/{filename}",
            "filename": filename,
            "size": len(contents),
        })
    return {"images": results}


@router.delete("/product-image/{filename}")
async def delete_product_image(filename: str):
    filepath = UPLOAD_DIR / filename
    if filepath.exists():
        filepath.unlink()
        return {"deleted": True}
    raise HTTPException(404, "파일을 찾을 수 없습니다.")
