"""Pydantic request and response schemas for Auth, SKUs, Simulation, Ingestion, Agent, and Approvals."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


def _strip_required(value: str, label: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{label} tidak boleh kosong.")
    return cleaned


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    store_name: str = Field(min_length=1, max_length=160)
    business_type: str = Field(default="Kopi & Minuman", max_length=80)
    name: str | None = Field(default=None, max_length=120)
    min_margin_pct: float = Field(default=15.0, ge=0.0, le=95.0)
    deadstock_days: int = Field(default=20, ge=1, le=365)

    @field_validator("store_name")
    @classmethod
    def validate_store_name(cls, v: str) -> str:
        return _strip_required(v, "Nama toko")

    @field_validator("business_type")
    @classmethod
    def validate_business_type(cls, v: str) -> str:
        return _strip_required(v, "Jenis usaha")

    @field_validator("password")
    @classmethod
    def validate_password_not_blank(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Password tidak boleh hanya berisi spasi.")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class GuardrailUpdateRequest(BaseModel):
    store_name: str | None = Field(default=None, min_length=1, max_length=160)
    business_type: str | None = Field(default=None, min_length=1, max_length=80)
    min_margin_pct: float = Field(ge=0.0, le=95.0)
    deadstock_days: int = Field(ge=1, le=365)


class ProfileUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    email: EmailStr | None = None
    store_name: str | None = Field(default=None, min_length=1, max_length=160)
    business_type: str | None = Field(default=None, min_length=1, max_length=80)
    min_margin_pct: float | None = Field(default=None, ge=0.0, le=95.0)
    deadstock_days: int | None = Field(default=None, ge=1, le=365)

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str | None) -> str | None:
        return _strip_required(v, "Nama pemilik") if v is not None else None

    @field_validator("store_name")
    @classmethod
    def validate_store(cls, v: str | None) -> str | None:
        return _strip_required(v, "Nama toko") if v is not None else None

    @field_validator("business_type")
    @classmethod
    def validate_btype(cls, v: str | None) -> str | None:
        return _strip_required(v, "Jenis usaha") if v is not None else None


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=6, max_length=128)

    @field_validator("new_password")
    @classmethod
    def validate_new_pw(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Password baru tidak boleh hanya berisi spasi.")
        return v


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ForgotPasswordResponse(BaseModel):
    message: str
    expires_in_minutes: int = 15
    dev_reset_code: str | None = None


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    reset_code: str = Field(min_length=4, max_length=32)
    new_password: str = Field(min_length=6, max_length=128)

    @field_validator("reset_code")
    @classmethod
    def validate_code(cls, v: str) -> str:
        return _strip_required(v, "Kode reset").upper()

    @field_validator("new_password")
    @classmethod
    def validate_pw(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Password baru tidak boleh hanya berisi spasi.")
        return v


class SimpleMessageResponse(BaseModel):
    message: str


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: EmailStr
    store_name: str
    business_type: str = "Kopi & Minuman"
    min_margin_pct: float
    deadstock_days: int
    qris_image_url: str | None = None
    sku_count: int = 0


class QrisUpdateRequest(BaseModel):
    qris_image_url: str | None = Field(default=None, max_length=2_500_000)


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class SimulationParams(BaseModel):
    hpp_boost_pct: float = 0.0
    admin_fee_pct: float | None = None


class SKUOut(BaseModel):
    id: int
    user_id: int
    sku_code: str
    name: str
    hpp: float
    previous_hpp: float | None
    effective_hpp: float
    selling_price: float
    admin_fee_pct: float
    effective_admin_fee_pct: float
    admin_fee_idr: float
    margin_bersih: float
    margin_pct: float
    stock: int
    days_unsold: int
    is_bundled: bool
    bundle_price: float | None
    supplier_name: str | None
    status: str
    status_label: str
    is_low_margin: bool
    is_deadstock: bool
    hpp_change_pct: float | None
    updated_at: datetime


class SKUListResponse(BaseModel):
    skus: list[SKUOut]
    total: int
    min_margin_pct: float
    deadstock_days: int
    simulation: SimulationParams


class MarginTrendPoint(BaseModel):
    day: str
    margin_pct: float
    baseline_pct: float


class DashboardSummaryResponse(BaseModel):
    store_name: str
    min_margin_pct: float
    deadstock_days: int
    total_skus: int
    healthy_sku_count: int
    low_margin_count: int
    deadstock_count: int
    avg_margin_pct: float
    weighted_margin_pct: float
    margin_status: str
    total_deadstock_value_idr: float
    total_deadstock_retail_value_idr: float
    potential_liquidation_idr: float
    recoverable_profit_idr: float
    pending_approvals_count: int
    executed_actions_count: int
    today_revenue_idr: float = 0.0
    today_orders_count: int = 0
    total_revenue_idr: float = 0.0
    pending_payment_orders_count: int = 0
    simulation: SimulationParams
    priority_skus: list[SKUOut]
    margin_trend: list[MarginTrendPoint]
    metadata: dict[str, Any] = Field(default_factory=dict)


# --- Crisis Simulator & Dual-Layer Price Watcher ---


class HPPSpikeRequest(BaseModel):
    spike_pct: float = Field(default=15.0, ge=-50.0, le=300.0)
    sku_codes: list[str] | None = Field(
        default=None,
        description="Opsional daftar sku_code target. Kosongkan untuk menaikkan semua SKU toko.",
    )


class AdminHikeRequest(BaseModel):
    admin_fee_pct: float = Field(default=8.0, ge=0.0, le=95.0)
    sku_codes: list[str] | None = Field(
        default=None,
        description="Opsional daftar sku_code target. Kosongkan untuk mengubah semua SKU toko.",
    )


class SimulatedSKUDelta(BaseModel):
    sku_code: str
    name: str
    previous_hpp: float | None
    new_hpp: float
    delta_idr: float
    delta_pct: float
    admin_fee_pct: float
    margin_pct: float
    status: str


class CrisisSimulationResponse(BaseModel):
    scenario: str
    updated_count: int
    updated_skus: list[SimulatedSKUDelta]
    summary: DashboardSummaryResponse


class CommodityTrendPoint(BaseModel):
    day: str
    index_value: float


class CommodityIndexItem(BaseModel):
    commodity_code: str
    name: str
    category: str
    benchmark_price_idr: float
    unit: str
    weekly_change_pct: float
    monthly_change_pct: float
    early_warning_level: str
    note: str
    trend_series: list[CommodityTrendPoint]


class InternalVsMarketAlert(BaseModel):
    sku_code: str
    name: str
    supplier_name: str | None
    previous_hpp: float
    current_hpp: float
    internal_hike_pct: float
    market_benchmark_pct: float
    spread_pct: float
    verdict: str
    recommendation: str


class MarketIndexResponse(BaseModel):
    layer: str = "EXTERNAL_COMMODITY_BENCHMARK"
    overall_coffee_index_change_pct: float
    updated_at: datetime
    commodities: list[CommodityIndexItem]
    internal_vs_market_alerts: list[InternalVsMarketAlert] = Field(default_factory=list)


# --- Universal Data Ingestion ---


class IngestedSKUItem(BaseModel):
    sku_code: str = Field(
        description="Kode SKU unik huruf kapital, misal KOP-01. Buat kode singkat jika tidak tersedia."
    )
    name: str = Field(description="Nama produk.")
    hpp: float | None = Field(
        default=None,
        description="Harga Pokok Penjualan / harga modal supplier per unit dalam Rupiah. Isi null jika tidak ada.",
    )
    selling_price: float | None = Field(
        default=None,
        description="Harga jual ke pelanggan per unit dalam Rupiah. Isi null jika tidak ada.",
    )
    admin_fee_pct: float = Field(
        default=6.0,
        description="Persentase biaya admin platform/marketplace (default 6.0).",
    )
    stock: int = Field(default=0, description="Jumlah stok unit.")
    days_unsold: int = Field(default=0, description="Lama hari belum terjual.")
    supplier_name: str | None = Field(
        default=None, description="Nama atau kontak supplier jika tercantum."
    )


class IngestedSKUList(BaseModel):
    items: list[IngestedSKUItem]
    source_summary: str = Field(description="Ringkasan singkat sumber data.")


class ChatParserRequest(BaseModel):
    text: str = Field(min_length=3, max_length=20000)
    source_hint: str = Field(default="whatsapp")


class IngestPreviewItem(BaseModel):
    sku_code: str
    name: str
    hpp: float | None
    previous_hpp: float | None = None
    selling_price: float | None
    admin_fee_pct: float
    stock: int
    days_unsold: int
    supplier_name: str | None = None
    is_existing_sku: bool = False
    needs_hpp_confirmation: bool
    needs_selling_price_confirmation: bool
    suggested_hpp_estimate: float | None = None
    missing_fields: list[str]
    confirmation_note: str


class IngestPreviewResponse(BaseModel):
    source_type: str
    source_summary: str
    ai_model_used: str
    total_detected: int
    needs_confirmation_count: int
    ready_count: int
    items: list[IngestPreviewItem]


class IngestConfirmItem(BaseModel):
    sku_code: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=255)
    hpp: float = Field(gt=0)
    selling_price: float = Field(gt=0)
    admin_fee_pct: float = Field(default=6.0, ge=0.0, le=95.0)
    stock: int = Field(default=0, ge=0)
    days_unsold: int = Field(default=0, ge=0)
    supplier_name: str | None = Field(default=None, max_length=255)


class IngestConfirmRequest(BaseModel):
    items: list[IngestConfirmItem] = Field(min_length=1)


class IngestConfirmResponse(BaseModel):
    saved_count: int
    created_count: int
    updated_count: int
    skus: list[SKUOut]


# --- Agentic Brain & Traces ---


class AgentRunRequest(BaseModel):
    focus_prompt: str | None = Field(
        default=None,
        max_length=1000,
        description="Instruksi tambahan opsional untuk babari Agent.",
    )


class AgentTraceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    run_id: str
    step_order: int
    step_type: str
    title: str
    payload: dict[str, Any] | list[Any] | None = None
    created_at: datetime


class PendingApprovalOut(BaseModel):
    id: int
    user_id: int
    status: str
    action_type: str
    proposed_changes: dict[str, Any]
    rfq_message: str | None
    projected_savings_idr: float
    created_at: datetime


class AgentRunResponse(BaseModel):
    run_id: str
    status: str
    ai_model_used: str
    traces: list[AgentTraceOut]
    pending_approval: PendingApprovalOut


# --- Approval Gate & Audit Logs ---


class PriceUpdateRevision(BaseModel):
    sku_code: str
    proposed_price: float = Field(gt=0)


class ApprovalEditRequest(BaseModel):
    price_updates: list[PriceUpdateRevision] | None = None
    bundle_price: float | None = Field(default=None, gt=0)
    rfq_message: str | None = Field(default=None, min_length=1, max_length=4000)


class ApprovalApproveRequest(BaseModel):
    price_updates: list[PriceUpdateRevision] | None = None
    bundle_price: float | None = Field(default=None, gt=0)
    rfq_message: str | None = Field(default=None, min_length=1, max_length=4000)
    approver_name: str | None = Field(default=None, max_length=120)
    enabled_price_skus: list[str] | None = None
    apply_bundle: bool = True
    send_rfq: bool = True


class ApprovalRejectRequest(BaseModel):
    reason: str | None = Field(default=None, max_length=500)
    approver_name: str | None = Field(default=None, max_length=120)


class AuditLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    tool_name: str
    trigger_source: str
    approver_name: str
    financial_impact_idr: float
    status: str
    webhook_response: str | None
    created_at: datetime


class ApprovalActionResponse(BaseModel):
    approval: PendingApprovalOut
    updated_skus: list[SKUOut] = Field(default_factory=list)
    telegram_result: dict[str, Any] | None = None
    audit_logs: list[AuditLogOut] = Field(default_factory=list)


class AuditLogListResponse(BaseModel):
    logs: list[AuditLogOut]
    total: int
    executed_count: int
    rejected_count: int
    total_financial_impact_idr: float


# --- SKU Menu Admin & POS Orders / Kitchen Display ---


class SKUCreateRequest(BaseModel):
    sku_code: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=255)
    hpp: float = Field(gt=0)
    selling_price: float = Field(gt=0)
    admin_fee_pct: float = Field(default=6.0, ge=0.0, le=95.0)
    stock: int = Field(default=0, ge=0)
    days_unsold: int = Field(default=0, ge=0)
    supplier_name: str | None = Field(default=None, max_length=255)


class SKUUpdateRequest(BaseModel):
    sku_code: str | None = Field(default=None, min_length=1, max_length=64)
    name: str | None = Field(default=None, min_length=1, max_length=255)
    hpp: float | None = Field(default=None, gt=0)
    selling_price: float | None = Field(default=None, gt=0)
    admin_fee_pct: float | None = Field(default=None, ge=0.0, le=95.0)
    stock: int | None = Field(default=None, ge=0)
    days_unsold: int | None = Field(default=None, ge=0)
    supplier_name: str | None = Field(default=None, max_length=255)


class OrderItemInput(BaseModel):
    sku_id: int
    quantity: int = Field(gt=0, le=999)


class OrderCreateRequest(BaseModel):
    customer_name: str = Field(default="Pelanggan Umum", max_length=120)
    payment_method: str = Field(default="QRIS", max_length=32)
    cash_received: float | None = Field(default=None, ge=0)
    notes: str | None = Field(default=None, max_length=500)
    items: list[OrderItemInput] = Field(min_length=1)


class OrderItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    sku_id: int | None
    sku_code: str
    sku_name: str
    unit_price: float
    quantity: int
    subtotal: float


class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    order_code: str
    customer_name: str
    payment_method: str
    payment_status: str = "LUNAS"
    payment_ref: str | None = None
    cash_received: float | None = None
    change_amount: float | None = None
    total_amount: float
    status: str
    notes: str | None
    created_at: datetime
    updated_at: datetime
    items: list[OrderItemOut] = Field(default_factory=list)


class OrderStatusUpdateRequest(BaseModel):
    status: str = Field(pattern="^(MENUNGGU|DIMASAK|SIAP)$")
