"""데이터 모델. 모든 업무 테이블에 company_id가 있고, 조회는 항상 company_id로 제한한다."""
from __future__ import annotations

import uuid
from datetime import date, datetime, timezone

from sqlalchemy import (JSON, Date, DateTime, Float, ForeignKey, ForeignKeyConstraint, Index, Integer,
                        String, Text, UniqueConstraint, create_engine, text)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker

from .config import settings



def Json(none_as_null: bool = False):
    return JSON(none_as_null=none_as_null).with_variant(JSONB(none_as_null=none_as_null), "postgresql")


engine = create_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(engine, expire_on_commit=False)


def new_id() -> str:
    return str(uuid.uuid4())


def now() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class Company(Base):
    __tablename__ = "companies"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(80))
    ingest_key_hash: Mapped[str | None] = mapped_column(String(64), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class User(Base):
    __tablename__ = "users"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.id", ondelete="CASCADE"), index=True)
    email: Mapped[str] = mapped_column(String(254), unique=True)
    name: Mapped[str] = mapped_column(String(40))
    role: Mapped[str] = mapped_column(String(10))  # admin | member
    password_hash: Mapped[str] = mapped_column(String(200))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Product(Base):
    __tablename__ = "products"
    __table_args__ = (UniqueConstraint("company_id", "id"), UniqueConstraint("company_id", "name_key"))
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    name_key: Mapped[str] = mapped_column(String(120))
    brand: Mapped[str] = mapped_column(String(80))
    maker: Mapped[str] = mapped_column(String(80), default="")
    category: Mapped[str] = mapped_column(String(60), default="")
    channels: Mapped[list] = mapped_column(Json(), default=list)
    price: Mapped[float | None] = mapped_column(Float)
    url: Mapped[str] = mapped_column(String(500), default="")
    image: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Review(Base):
    __tablename__ = "reviews"
    __table_args__ = (
        ForeignKeyConstraint(["company_id", "product_id"], ["products.company_id", "products.id"], ondelete="CASCADE"),
        UniqueConstraint("company_id", "dup_key"),
        Index("ix_reviews_company_date", "company_id", "date"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    company_id: Mapped[str] = mapped_column(String(36))
    product_id: Mapped[str] = mapped_column(String(36), index=True)
    date: Mapped[date] = mapped_column(Date)
    hour: Mapped[int | None] = mapped_column(Integer)
    content: Mapped[str] = mapped_column(Text)
    rating: Mapped[float | None] = mapped_column(Float)
    option: Mapped[str] = mapped_column(String(100), default="")
    author: Mapped[str] = mapped_column(String(20), default="")
    channel: Mapped[str] = mapped_column(String(60), default="")
    likes: Mapped[int] = mapped_column(Integer, default=0)
    source: Mapped[str] = mapped_column(String(200), default="")
    dup_key: Mapped[str] = mapped_column(String(64))
    analysis: Mapped[dict] = mapped_column(Json())
    skin: Mapped[str] = mapped_column(String(40), default="", server_default="")
    ai_result: Mapped[dict | None] = mapped_column(Json(none_as_null=True))
    human_label: Mapped[dict | None] = mapped_column(Json(none_as_null=True))


class Traffic(Base):
    __tablename__ = "traffic"
    __table_args__ = (
        ForeignKeyConstraint(["company_id", "product_id"], ["products.company_id", "products.id"], ondelete="CASCADE"),
        UniqueConstraint("company_id", "product_id", "date", "slot"),
    )
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    company_id: Mapped[str] = mapped_column(String(36))
    product_id: Mapped[str] = mapped_column(String(36))
    date: Mapped[date] = mapped_column(Date)
    slot: Mapped[int] = mapped_column(Integer)  # 0~23, 시간 정보가 없으면 -1
    views: Mapped[int] = mapped_column(Integer)
    orders: Mapped[int | None] = mapped_column(Integer)


class Insight(Base):
    __tablename__ = "insights"
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.id", ondelete="CASCADE"), primary_key=True)
    key: Mapped[str] = mapped_column(String(120), primary_key=True)
    value: Mapped[dict] = mapped_column(Json())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)


def migrate() -> None:
    """이전 버전에서 만든 DB를 맞춘다. 여러 번 실행해도 결과는 같다."""
    with engine.begin() as c:
        for sql in ("ALTER TABLE reviews ADD COLUMN IF NOT EXISTS skin VARCHAR(40) NOT NULL DEFAULT ''",
                    "ALTER TABLE reviews ADD COLUMN IF NOT EXISTS ai_result JSONB",
                    "ALTER TABLE reviews ADD COLUMN IF NOT EXISTS human_label JSONB"):
            c.execute(text(sql))
        # 1.1까지 쓰던 자사/경쟁사 구분 열. 지우지 않고, 새 제품을 등록할 때 비워 둘 수 있게만 한다
        if c.execute(text("SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'products' AND column_name = 'own'")).first():
            c.execute(text("ALTER TABLE products ALTER COLUMN own SET DEFAULT true"))


def get_db():
    with SessionLocal() as s:
        yield s


__all__ = ["Base", "Session", "engine"]
