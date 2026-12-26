"""FastAPI application entry point."""

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.market import router as market_router
from app.api.sourcing import router as sourcing_router
from app.api.proxy import router as proxy_router
from app.api.content import router as content_router
from app.api.promotion import router as promotion_router
from app.api.marketing import router as marketing_router
from app.api.uploads import router as uploads_router
from app.api.competitor import router as competitor_router
from app.services.scheduler import init_scheduler
from app.core.database import init_db


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    init_scheduler()
    yield


app = FastAPI(
    title="EcomAutomation API",
    description="이커머스 자동화 플랫폼 - 시장분석, 소싱, 콘텐츠, 마케팅 파이프라인",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(market_router, prefix="/api/v1")
app.include_router(sourcing_router, prefix="/api/v1")
app.include_router(proxy_router, prefix="/api/v1")
app.include_router(content_router, prefix="/api/v1")
app.include_router(promotion_router, prefix="/api/v1")
app.include_router(marketing_router, prefix="/api/v1")
app.include_router(uploads_router, prefix="/api/v1")
app.include_router(competitor_router, prefix="/api/v1")

UPLOAD_DIR = Path(__file__).resolve().parent.parent / "uploads" / "products"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/api/v1/uploads/files", StaticFiles(directory=str(UPLOAD_DIR)), name="product-uploads")

GENERATED_DIR = Path(__file__).resolve().parent.parent / "generated_images"
GENERATED_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/generated", StaticFiles(directory=str(GENERATED_DIR)), name="generated-images")


@app.get("/")
async def root():
    return {"app": "EcomAutomation", "version": "0.1.0", "status": "running"}


@app.get("/api/v1/health")
async def health():
    return {"status": "healthy"}
