"""Analysis history model for storing market analysis results."""

from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, DateTime, Text
from app.core.database import Base


class AnalysisHistory(Base):
    __tablename__ = "analysis_history"

    id = Column(Integer, primary_key=True, autoincrement=True)
    keyword = Column(String(200), nullable=False, index=True)
    platform = Column(String(50), nullable=False)
    region = Column(String(10), default="kr")
    total_score = Column(Float, default=0)
    demand_score = Column(Float, default=0)
    competition_score = Column(Float, default=0)
    margin_score = Column(Float, default=0)
    trend_score = Column(Float, default=0)
    recommendation = Column(String(50), default="")
    avg_price = Column(Integer, default=0)
    median_price = Column(Integer, default=0)
    product_count = Column(Integer, default=0)
    seller_count = Column(Integer, default=0)
    avg_review = Column(Integer, default=0)
    est_margin_pct = Column(Float, default=0)
    result_json = Column(Text, default="{}")
    created_at = Column(DateTime, default=datetime.utcnow)
