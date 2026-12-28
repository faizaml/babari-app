"""SQLAlchemy ORM models for the 5 core babari tables."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    """Store owner account and margin/deadstock guardrail settings."""

    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    store_name = Column(String(160), nullable=False)
    business_type = Column(String(80), nullable=False, default="Kopi & Minuman")
    min_margin_pct = Column(Float, nullable=False, default=15.0)
    deadstock_days = Column(Integer, nullable=False, default=20)
    qris_image_url = Column(Text, nullable=True)

    skus = relationship("SKU", back_populates="user", cascade="all, delete-orphan")
    orders = relationship("Order", back_populates="user", cascade="all, delete-orphan")
    pending_approvals = relationship(
        "PendingApproval", back_populates="user", cascade="all, delete-orphan"
    )
    agent_traces = relationship(
        "AgentTrace", back_populates="user", cascade="all, delete-orphan"
    )
    audit_logs = relationship(
        "AuditLog", back_populates="user", cascade="all, delete-orphan"
    )


class SKU(Base):
    """Store inventory item with HPP, selling price, fee, and deadstock metadata."""

    __tablename__ = "skus"
    __table_args__ = (
        UniqueConstraint("user_id", "sku_code", name="uq_skus_user_sku_code"),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    sku_code = Column(String(64), nullable=False, index=True)
    name = Column(String(255), nullable=False)
    hpp = Column(Float, nullable=False)
    previous_hpp = Column(Float, nullable=True)
    selling_price = Column(Float, nullable=False)
    admin_fee_pct = Column(Float, nullable=False, default=6.0)
    stock = Column(Integer, nullable=False, default=0)
    days_unsold = Column(Integer, nullable=False, default=0)
    is_bundled = Column(Boolean, nullable=False, default=False)
    bundle_price = Column(Float, nullable=True)
    supplier_name = Column(String(255), nullable=True)
    updated_at = Column(
        DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow
    )

    user = relationship("User", back_populates="skus")


class PendingApproval(Base):
    """Human-in-the-Loop approval gate state machine record."""

    __tablename__ = "pending_approvals"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    status = Column(
        String(32), nullable=False, default="PENDING_APPROVAL", index=True
    )
    action_type = Column(String(100), nullable=False)
    proposed_changes_json = Column(Text, nullable=False)
    rfq_message = Column(Text, nullable=True)
    projected_savings_idr = Column(Float, nullable=False, default=0.0)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow)

    user = relationship("User", back_populates="pending_approvals")


class AgentTrace(Base):
    """Step-by-step autonomous agent reasoning and tool-calling trace."""

    __tablename__ = "agent_traces"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    run_id = Column(String(64), nullable=False, index=True)
    step_order = Column(Integer, nullable=False)
    step_type = Column(String(32), nullable=False)
    title = Column(String(255), nullable=False)
    payload_json = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow)

    user = relationship("User", back_populates="agent_traces")


class AuditLog(Base):
    """Immutable execution log for approved agent actions and webhooks."""

    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    tool_name = Column(String(120), nullable=False)
    trigger_source = Column(String(255), nullable=False)
    approver_name = Column(String(120), nullable=False)
    financial_impact_idr = Column(Float, nullable=False, default=0.0)
    status = Column(String(32), nullable=False)
    webhook_response = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow)

    user = relationship("User", back_populates="audit_logs")


class Order(Base):
    """POS mini order created from /storefront checkout."""

    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    order_code = Column(String(32), nullable=False, index=True)
    customer_name = Column(String(120), nullable=False, default="Pelanggan Umum")
    payment_method = Column(String(32), nullable=False, default="QRIS")
    payment_status = Column(String(24), nullable=False, default="LUNAS", index=True)
    payment_ref = Column(String(64), nullable=True)
    cash_received = Column(Float, nullable=True)
    change_amount = Column(Float, nullable=True)
    total_amount = Column(Float, nullable=False, default=0.0)
    status = Column(String(24), nullable=False, default="MENUNGGU", index=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow)
    updated_at = Column(
        DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow
    )

    user = relationship("User", back_populates="orders")
    items = relationship(
        "OrderItem", back_populates="order", cascade="all, delete-orphan"
    )


class OrderItem(Base):
    """Line item belonging to a POS Order."""

    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(
        Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True
    )
    sku_id = Column(
        Integer, ForeignKey("skus.id", ondelete="SET NULL"), nullable=True, index=True
    )
    sku_code = Column(String(64), nullable=False)
    sku_name = Column(String(255), nullable=False)
    unit_price = Column(Float, nullable=False)
    quantity = Column(Integer, nullable=False)
    subtotal = Column(Float, nullable=False)

    order = relationship("Order", back_populates="items")


class PasswordResetToken(Base):
    """Hashed one-time password reset token with expiration."""

    __tablename__ = "password_reset_tokens"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    token_hash = Column(String(64), unique=True, nullable=False, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    used = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow)
