"""Autonomous Agentic Brain using Gemini Function Calling + Pure Python Margin Engine."""

from __future__ import annotations

import json
import math
import time
import uuid
from typing import Any

from google import genai
from sqlalchemy.orm import Session

from config import settings
from models import AgentTrace, PendingApproval, SKU, User
from schemas import AgentRunResponse, AgentTraceOut, PendingApprovalOut
from services.margin_engine import (
    build_dashboard_summary,
    calculate_sku_margin,
    evaluate_sku,
)
from services.price_watcher import get_market_index

GEMINI_MODEL = "gemini-3.5-flash-lite"

TOOLS_DECLARATION: list[dict[str, Any]] = [
    {
        "type": "function",
        "name": "audit_sku_margins",
        "description": (
            "Read-only audit of all store SKUs using deterministic Python margin math. "
            "Returns flagged low-margin SKUs (< min_margin_pct), dead-stock SKUs (> deadstock_days), "
            "healthy reference SKUs, and Layer 1 vs Layer 2 market benchmark comparison."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "include_healthy": {
                    "type": "boolean",
                    "description": "Include top healthy SKUs for dead-stock bundle pairing.",
                }
            },
            "required": ["include_healthy"],
        },
    },
    {
        "type": "function",
        "name": "simulate_price_and_bundle",
        "description": (
            "Read-only deterministic simulation of safe selling price adjustments to restore "
            "margins above the store guardrail and a dead-stock combo bundle promotion."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "target_margin_pct": {
                    "type": "number",
                    "description": "Target net margin percentage above guardrail (e.g. 17.0).",
                },
                "bundle_discount_pct": {
                    "type": "number",
                    "description": "Bundle discount percentage for dead-stock liquidation (default 15.0).",
                },
            },
            "required": ["target_margin_pct", "bundle_discount_pct"],
        },
    },
]


def _round_up_thousand(amount: float) -> float:
    return float(math.ceil(amount / 1000.0) * 1000)


def _tool_audit_sku_margins(
    db: Session, user: User, include_healthy: bool = True
) -> dict[str, Any]:
    """Read-only deterministic tool auditing store SKU margins and dead-stock."""
    started = time.perf_counter()
    summary = build_dashboard_summary(db=db, user=user)
    market = get_market_index(db=db, user=user)

    flagged_low_margin = [
        {
            "sku_code": s.sku_code,
            "name": s.name,
            "hpp": s.hpp,
            "previous_hpp": s.previous_hpp,
            "hpp_change_pct": s.hpp_change_pct,
            "selling_price": s.selling_price,
            "admin_fee_pct": s.admin_fee_pct,
            "margin_bersih": s.margin_bersih,
            "margin_pct": s.margin_pct,
            "stock": s.stock,
            "supplier_name": s.supplier_name,
            "status": s.status,
        }
        for s in summary.priority_skus
        if s.is_low_margin
    ]

    flagged_deadstock = [
        {
            "sku_code": s.sku_code,
            "name": s.name,
            "hpp": s.hpp,
            "selling_price": s.selling_price,
            "margin_pct": s.margin_pct,
            "stock": s.stock,
            "days_unsold": s.days_unsold,
            "capital_tied_idr": round(s.hpp * s.stock, 2),
            "status": s.status,
        }
        for s in summary.priority_skus
        if s.is_deadstock
    ]

    healthy_refs = []
    if include_healthy:
        healthy_refs = [
            {
                "sku_code": s.sku_code,
                "name": s.name,
                "hpp": s.hpp,
                "selling_price": s.selling_price,
                "margin_pct": s.margin_pct,
                "stock": s.stock,
            }
            for s in summary.priority_skus
            if not s.is_low_margin and not s.is_deadstock
        ][:5]

    elapsed = round(time.perf_counter() - started, 3)
    return {
        "store_name": user.store_name,
        "min_margin_pct": user.min_margin_pct,
        "deadstock_days": user.deadstock_days,
        "avg_margin_pct": summary.avg_margin_pct,
        "total_skus": summary.total_skus,
        "flagged_low_margin_skus": flagged_low_margin,
        "flagged_deadstock_skus": flagged_deadstock,
        "healthy_reference_skus": healthy_refs,
        "market_coffee_index_change_pct": market.overall_coffee_index_change_pct,
        "supplier_vs_market_alerts": [
            a.model_dump() for a in market.internal_vs_market_alerts
        ],
        "execution_seconds": elapsed,
    }


def _tool_simulate_price_and_bundle(
    db: Session,
    user: User,
    target_margin_pct: float | None = None,
    bundle_discount_pct: float = 15.0,
) -> dict[str, Any]:
    """Read-only deterministic simulation for price recovery and dead-stock bundling."""
    started = time.perf_counter()
    raw_skus = (
        db.query(SKU).filter(SKU.user_id == user.id).order_by(SKU.id.asc()).all()
    )
    evaluated = [
        evaluate_sku(
            sku=s,
            min_margin_pct=user.min_margin_pct,
            deadstock_days=user.deadstock_days,
        )
        for s in raw_skus
    ]

    effective_target = max(
        float(target_margin_pct) if target_margin_pct is not None else user.min_margin_pct + 2.0,
        user.min_margin_pct + 0.5,
    )
    discount_pct = max(5.0, min(float(bundle_discount_pct), 40.0))

    price_updates: list[dict[str, Any]] = []
    monthly_repricing_lift_idr = 0.0

    for item in evaluated:
        if not item.is_low_margin:
            continue
        denom = 1.0 - ((effective_target + item.admin_fee_pct) / 100.0)
        if denom <= 0:
            continue
        raw_target_price = item.hpp / denom
        proposed_price = _round_up_thousand(raw_target_price)
        if proposed_price <= item.selling_price:
            proposed_price = _round_up_thousand(item.selling_price + 1000.0)

        projected_metrics = calculate_sku_margin(
            selling_price=proposed_price,
            hpp=item.hpp,
            admin_fee_pct=item.admin_fee_pct,
        )
        margin_delta_per_unit = max(
            0.0, projected_metrics["margin_bersih"] - item.margin_bersih
        )
        monthly_lift = round(margin_delta_per_unit * max(item.stock, 1) * 2.0, 2)
        monthly_repricing_lift_idr += monthly_lift

        price_updates.append(
            {
                "sku_id": item.id,
                "sku_code": item.sku_code,
                "name": item.name,
                "current_hpp": item.hpp,
                "previous_hpp": item.previous_hpp,
                "hpp_change_pct": item.hpp_change_pct,
                "current_price": item.selling_price,
                "proposed_price": proposed_price,
                "admin_fee_pct": item.admin_fee_pct,
                "current_margin_bersih": item.margin_bersih,
                "current_margin_pct": item.margin_pct,
                "projected_margin_bersih": projected_metrics["margin_bersih"],
                "projected_margin_pct": projected_metrics["margin_pct"],
                "stock": item.stock,
                "supplier_name": item.supplier_name,
                "projected_monthly_lift_idr": monthly_lift,
            }
        )

    # Dead-stock bundle pairing: pick primary healthy SKU (prefer KOP-01) + top dead-stock SKU (prefer SRP-02)
    healthy = [s for s in evaluated if not s.is_low_margin and not s.is_deadstock]
    deadstock = [s for s in evaluated if s.is_deadstock]

    bundle_promotions: list[dict[str, Any]] = []
    bundle_cashflow_unlock_idr = 0.0

    if deadstock:
        deadstock_sorted = sorted(
            deadstock,
            key=lambda s: (0 if s.sku_code == "SRP-02" else 1, -s.days_unsold, -s.stock),
        )
        top_deadstock = deadstock_sorted[0]

        healthy_sorted = sorted(
            healthy,
            key=lambda s: (0 if s.sku_code == "KOP-01" else 1, -s.margin_pct),
        )
        primary = healthy_sorted[0] if healthy_sorted else None

        if primary is not None:
            normal_total = primary.selling_price + top_deadstock.selling_price
            bundle_price = round((normal_total * (1.0 - discount_pct / 100.0)) / 1000.0) * 1000.0
            combined_hpp = primary.hpp + top_deadstock.hpp
            avg_admin = (primary.admin_fee_pct + top_deadstock.admin_fee_pct) / 2.0
            bundle_metrics = calculate_sku_margin(
                selling_price=bundle_price,
                hpp=combined_hpp,
                admin_fee_pct=avg_admin,
            )
            # Ensure bundle stays profitable above guardrail if discount was too steep
            if bundle_metrics["margin_pct"] < user.min_margin_pct:
                safe_denom = 1.0 - ((user.min_margin_pct + avg_admin) / 100.0)
                if safe_denom > 0:
                    bundle_price = _round_up_thousand(combined_hpp / safe_denom)
                    bundle_metrics = calculate_sku_margin(
                        selling_price=bundle_price,
                        hpp=combined_hpp,
                        admin_fee_pct=avg_admin,
                    )

            cashflow_unlock = round(top_deadstock.hpp * top_deadstock.stock, 2)
            bundle_cashflow_unlock_idr += cashflow_unlock
            bundle_promotions.append(
                {
                    "primary_sku_id": primary.id,
                    "primary_sku_code": primary.sku_code,
                    "primary_name": primary.name,
                    "deadstock_sku_id": top_deadstock.id,
                    "deadstock_sku_code": top_deadstock.sku_code,
                    "deadstock_name": top_deadstock.name,
                    "deadstock_days_unsold": top_deadstock.days_unsold,
                    "deadstock_stock": top_deadstock.stock,
                    "normal_total_price": normal_total,
                    "bundle_price": bundle_price,
                    "discount_pct": round(((normal_total - bundle_price) / normal_total) * 100.0, 1),
                    "bundle_margin_bersih": bundle_metrics["margin_bersih"],
                    "bundle_margin_pct": bundle_metrics["margin_pct"],
                    "cashflow_unlock_idr": cashflow_unlock,
                    "bundle_title": f"Paket Hemat {primary.name} + {top_deadstock.name}",
                }
            )

    projected_savings_idr = round(monthly_repricing_lift_idr + bundle_cashflow_unlock_idr, 2)
    elapsed = round(time.perf_counter() - started, 3)
    return {
        "target_margin_pct": effective_target,
        "price_updates": price_updates,
        "bundle_promotions": bundle_promotions,
        "monthly_repricing_lift_idr": round(monthly_repricing_lift_idr, 2),
        "bundle_cashflow_unlock_idr": round(bundle_cashflow_unlock_idr, 2),
        "projected_savings_idr": projected_savings_idr,
        "execution_seconds": elapsed,
    }


def _default_rfq_message(
    user: User,
    audit_data: dict[str, Any],
    sim_data: dict[str, Any],
) -> str:
    """Build a crisp fallback Indonesian RFQ message from deterministic audit data."""
    alerts = audit_data.get("supplier_vs_market_alerts") or []
    market_pct = audit_data.get("market_coffee_index_change_pct", 3.2)

    if alerts:
        top = alerts[0]
        supplier = top.get("supplier_name") or "@SupplierKopiNusantara"
        return (
            f"Halo tim {supplier}, kami dari {user.store_name} mencatat kenaikan harga "
            f"{top['name']} sebesar +{top['internal_hike_pct']:.1f}% (dari Rp {int(top['previous_hpp']):,} "
            f"menjadi Rp {int(top['current_hpp']):,}), sementara indeks komoditas pasar minggu ini "
            f"hanya +{market_pct:.1f}%. Mohon penawaran ulang atau harga kontrak stabil untuk order 20 unit berikutnya."
        )

    updates = sim_data.get("price_updates") or []
    if updates:
        u = updates[0]
        supplier = u.get("supplier_name") or "@SupplierKopiNusantara"
        return (
            f"Halo tim {supplier}, kami dari {user.store_name} sedang melakukan audit margin untuk "
            f"{u['name']} (HPP saat ini Rp {int(u['current_hpp']):,}, indeks pasar +{market_pct:.1f}%). "
            f"Mohon penawaran harga kontrak grosir untuk menjaga pasokan rutin bulan ini."
        )

    return (
        f"Halo tim supplier {user.store_name}, mohon konfirmasi daftar harga kontrak terbaru "
        f"mengacu pada indeks komoditas kopi minggu ini (+{market_pct:.1f}%)."
    )


def _extract_json_or_text(raw_text: str | None) -> tuple[str | None, str | None]:
    if not raw_text:
        return None, None
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        cleaned = "\n".join(
            line for line in lines if not line.strip().startswith("```")
        ).strip()
    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict):
            return parsed.get("rfq_message"), parsed.get("agent_summary")
    except json.JSONDecodeError:
        pass
    return None, raw_text.strip()


def _serialize_trace(trace: AgentTrace) -> AgentTraceOut:
    parsed_payload: dict[str, Any] | list[Any] | None = None
    if trace.payload_json:
        try:
            parsed_payload = json.loads(trace.payload_json)
        except json.JSONDecodeError:
            parsed_payload = {"raw": trace.payload_json}
    return AgentTraceOut(
        id=trace.id,
        user_id=trace.user_id,
        run_id=trace.run_id,
        step_order=trace.step_order,
        step_type=trace.step_type,
        title=trace.title,
        payload=parsed_payload,
        created_at=trace.created_at,
    )


def serialize_pending_approval(approval: PendingApproval) -> PendingApprovalOut:
    """Convert PendingApproval ORM row to schema with parsed JSON payload."""
    try:
        proposed = json.loads(approval.proposed_changes_json)
    except json.JSONDecodeError:
        proposed = {}
    return PendingApprovalOut(
        id=approval.id,
        user_id=approval.user_id,
        status=approval.status,
        action_type=approval.action_type,
        proposed_changes=proposed,
        rfq_message=approval.rfq_message,
        projected_savings_idr=float(approval.projected_savings_idr),
        created_at=approval.created_at,
    )


def run_agent_orchestration(
    db: Session,
    user: User,
    focus_prompt: str | None = None,
) -> AgentRunResponse:
    """
    Execute the babari autonomous agent using Gemini Function Calling with
    read-only Python audit/simulation tools, then pause at PENDING_APPROVAL.
    """
    run_id = f"ag_{uuid.uuid4().hex[:6]}"
    traces: list[AgentTrace] = []
    step_order = 1

    # 1. Record TRIGGER step
    market_snapshot = get_market_index(db=db, user=user)
    trigger_payload = {
        "store_name": user.store_name,
        "min_margin_pct": user.min_margin_pct,
        "deadstock_days": user.deadstock_days,
        "market_coffee_index_change_pct": market_snapshot.overall_coffee_index_change_pct,
        "focus_prompt": focus_prompt,
    }
    trigger_trace = AgentTrace(
        user_id=user.id,
        run_id=run_id,
        step_order=step_order,
        step_type="TRIGGER",
        title="Trigger Terdeteksi — Audit Guardrail & Sinyal Harga",
        payload_json=json.dumps(trigger_payload, ensure_ascii=False),
    )
    db.add(trigger_trace)
    traces.append(trigger_trace)
    step_order += 1

    audit_result: dict[str, Any] | None = None
    sim_result: dict[str, Any] | None = None
    ai_rfq_message: str | None = None
    ai_summary: str | None = None
    ai_model_used = GEMINI_MODEL

    system_instruction = (
        "Kamu adalah babari Agent, AI CFO & Margin Protector untuk UMKM toko kopi Indonesia. "
        "Aturan WAJIB:\n"
        "1. Panggil tool `audit_sku_margins` terlebih dahulu untuk memeriksa kondisi SKU sebenarnya.\n"
        "2. Panggil tool `simulate_price_and_bundle` untuk mendapatkan angka matematika deterministik "
        "penyesuaian harga aman dan bundling dead-stock (JANGAN pernah menghitung atau mengarang angka sendiri).\n"
        "3. Setelah memanggil kedua tool, JANGAN mengeksekusi perubahan apa pun. "
        "Berikan ringkasan eksekutif dan draf pesan RFQ negosiasi WhatsApp/Telegram berbahasa Indonesia "
        "yang sopan dan berbasis data (bandingkan kenaikan HPP supplier vs indeks komoditas pasar) dalam format JSON:\n"
        '{"rfq_message": "...", "agent_summary": "..."}'
    )

    user_prompt = (
        f"Lakukan audit margin dan dead-stock untuk toko '{user.store_name}' "
        f"(guardrail: min_margin_pct={user.min_margin_pct}%, deadstock_days={user.deadstock_days} hari). "
        + (f"Fokus tambahan pemilik toko: {focus_prompt}" if focus_prompt else "Susun rencana aksi optimal untuk persetujuan pemilik.")
    )

    if settings.gemini_api_key:
        try:
            client = genai.Client(
                api_key=settings.gemini_api_key,
                http_options={"timeout": 20_000, "retry_options": {"attempts": 1}},
            )
            interaction = client.interactions.create(
                model=GEMINI_MODEL,
                system_instruction=system_instruction,
                input=user_prompt,
                tools=TOOLS_DECLARATION,
                generation_config={"thinking_level": "low"},
            )

            for _turn in range(6):
                function_calls = [
                    step
                    for step in (interaction.steps or [])
                    if getattr(step, "type", None) == "function_call"
                ]
                if not function_calls:
                    break

                function_results: list[dict[str, Any]] = []
                for fc in function_calls:
                    args = getattr(fc, "arguments", None) or {}
                    if fc.name == "audit_sku_margins":
                        tool_out = _tool_audit_sku_margins(
                            db=db,
                            user=user,
                            include_healthy=bool(args.get("include_healthy", True)),
                        )
                        audit_result = tool_out
                    elif fc.name == "simulate_price_and_bundle":
                        tool_out = _tool_simulate_price_and_bundle(
                            db=db,
                            user=user,
                            target_margin_pct=args.get("target_margin_pct"),
                            bundle_discount_pct=float(args.get("bundle_discount_pct", 15.0)),
                        )
                        sim_result = tool_out
                    else:
                        tool_out = {"error": f"Unknown read-only tool: {fc.name}"}

                    tool_trace = AgentTrace(
                        user_id=user.id,
                        run_id=run_id,
                        step_order=step_order,
                        step_type="TOOL_CALL",
                        title=f"Tool Call: {fc.name}()",
                        payload_json=json.dumps(
                            {
                                "tool": fc.name,
                                "arguments": args,
                                "result": tool_out,
                            },
                            ensure_ascii=False,
                        ),
                    )
                    db.add(tool_trace)
                    traces.append(tool_trace)
                    step_order += 1

                    function_results.append(
                        {
                            "type": "function_result",
                            "name": fc.name,
                            "call_id": fc.id,
                            "result": [
                                {
                                    "type": "text",
                                    "text": json.dumps(tool_out, ensure_ascii=False),
                                }
                            ],
                        }
                    )

                interaction = client.interactions.create(
                    model=GEMINI_MODEL,
                    system_instruction=system_instruction,
                    input=function_results,
                    tools=TOOLS_DECLARATION,
                    generation_config={"thinking_level": "low"},
                    previous_interaction_id=interaction.id,
                )

            ai_rfq_message, ai_summary = _extract_json_or_text(interaction.output_text)
        except Exception as exc:
            ai_model_used = f"{GEMINI_MODEL}-deterministic-fallback"
            ai_summary = f"Audit diselesaikan dengan fallback deterministik ({type(exc).__name__})."
    else:
        ai_model_used = "deterministic-fallback"

    # Guarantee both deterministic read-only tools ran even if model skipped one
    if audit_result is None:
        audit_result = _tool_audit_sku_margins(db=db, user=user, include_healthy=True)
        fallback_audit_trace = AgentTrace(
            user_id=user.id,
            run_id=run_id,
            step_order=step_order,
            step_type="TOOL_CALL",
            title="Tool Call: audit_sku_margins()",
            payload_json=json.dumps(
                {"tool": "audit_sku_margins", "arguments": {"include_healthy": True}, "result": audit_result},
                ensure_ascii=False,
            ),
        )
        db.add(fallback_audit_trace)
        traces.append(fallback_audit_trace)
        step_order += 1

    if sim_result is None:
        sim_result = _tool_simulate_price_and_bundle(
            db=db,
            user=user,
            target_margin_pct=user.min_margin_pct + 2.0,
            bundle_discount_pct=15.0,
        )
        fallback_sim_trace = AgentTrace(
            user_id=user.id,
            run_id=run_id,
            step_order=step_order,
            step_type="TOOL_CALL",
            title="Tool Call: simulate_price_and_bundle()",
            payload_json=json.dumps(
                {
                    "tool": "simulate_price_and_bundle",
                    "arguments": {
                        "target_margin_pct": user.min_margin_pct + 2.0,
                        "bundle_discount_pct": 15.0,
                    },
                    "result": sim_result,
                },
                ensure_ascii=False,
            ),
        )
        db.add(fallback_sim_trace)
        traces.append(fallback_sim_trace)
        step_order += 1

    final_rfq = ai_rfq_message or _default_rfq_message(user, audit_result, sim_result)
    final_summary = ai_summary or (
        f"Ditemukan {len(audit_result['flagged_low_margin_skus'])} SKU margin < {user.min_margin_pct}% "
        f"dan {len(audit_result['flagged_deadstock_skus'])} SKU dead-stock > {user.deadstock_days} hari. "
        "Rencana penyesuaian harga, bundling, dan draf RFQ siap disetujui."
    )

    proposed_changes = {
        "run_id": run_id,
        "store_name": user.store_name,
        "min_margin_pct": user.min_margin_pct,
        "market_index_pct": audit_result.get("market_coffee_index_change_pct", 3.2),
        "agent_summary": final_summary,
        "price_updates": sim_result.get("price_updates", []),
        "bundle_promotions": sim_result.get("bundle_promotions", []),
        "monthly_repricing_lift_idr": sim_result.get("monthly_repricing_lift_idr", 0.0),
        "bundle_cashflow_unlock_idr": sim_result.get("bundle_cashflow_unlock_idr", 0.0),
    }

    projected_savings = float(sim_result.get("projected_savings_idr", 0.0))

    # Mandatory HITL checkpoint — stop at PENDING_APPROVAL
    approval = PendingApproval(
        user_id=user.id,
        status="PENDING_APPROVAL",
        action_type="PRICE_BUNDLE_AND_RFQ",
        proposed_changes_json=json.dumps(proposed_changes, ensure_ascii=False),
        rfq_message=final_rfq,
        projected_savings_idr=projected_savings,
    )
    db.add(approval)
    db.flush()

    checkpoint_trace = AgentTrace(
        user_id=user.id,
        run_id=run_id,
        step_order=step_order,
        step_type="CHECKPOINT",
        title="Human-in-the-Loop Checkpoint — Menunggu Persetujuan",
        payload_json=json.dumps(
            {
                "approval_id": approval.id,
                "status": "PENDING_APPROVAL",
                "projected_savings_idr": projected_savings,
                "price_update_count": len(proposed_changes["price_updates"]),
                "bundle_count": len(proposed_changes["bundle_promotions"]),
                "agent_summary": final_summary,
            },
            ensure_ascii=False,
        ),
    )
    db.add(checkpoint_trace)
    traces.append(checkpoint_trace)

    db.commit()
    db.refresh(approval)
    for t in traces:
        db.refresh(t)

    return AgentRunResponse(
        run_id=run_id,
        status="PENDING_APPROVAL",
        ai_model_used=ai_model_used,
        traces=[_serialize_trace(t) for t in traces],
        pending_approval=serialize_pending_approval(approval),
    )


def list_agent_traces(
    db: Session, user: User, run_id: str | None = None
) -> list[AgentTraceOut]:
    """Return agent trace steps for the given run_id or the latest run of this user."""
    target_run_id = run_id
    if not target_run_id:
        latest = (
            db.query(AgentTrace)
            .filter(AgentTrace.user_id == user.id)
            .order_by(AgentTrace.id.desc())
            .first()
        )
        if latest is None:
            return []
        target_run_id = latest.run_id

    rows = (
        db.query(AgentTrace)
        .filter(AgentTrace.user_id == user.id, AgentTrace.run_id == target_run_id)
        .order_by(AgentTrace.step_order.asc(), AgentTrace.id.asc())
        .all()
    )
    return [_serialize_trace(r) for r in rows]
