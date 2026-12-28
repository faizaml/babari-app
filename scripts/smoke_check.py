#!/usr/bin/env python3
"""
Smoke test script for babari backend & frontend servers.

Usage:
  backend/.venv/bin/python scripts/smoke_check.py
  backend/.venv/bin/python scripts/smoke_check.py --execute   # Also tests Approve -> Telegram -> 409 Conflict
"""

from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.request

BACKEND_URL = "http://127.0.0.1:8000"
FRONTEND_URL = "http://localhost:5173"


def http_request(
    url: str,
    *,
    method: str = "GET",
    payload: dict | None = None,
    token: str | None = None,
    timeout: float = 30.0,
) -> tuple[int, str]:
    headers = {}
    data = None
    if payload is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(payload).encode("utf-8")
    if token:
        headers["Authorization"] = f"Bearer {token}"

    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return resp.status, resp.read().decode("utf-8")
    except urllib.error.HTTPError as err:
        return err.code, err.read().decode("utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="Smoke check for babari app")
    parser.add_argument(
        "--execute",
        action="store_true",
        help="Also test POST /api/approvals/{id}/approve, Telegram delivery, and duplicate 409 check.",
    )
    args = parser.parse_args()

    # 1. Backend Health
    status, body = http_request(f"{BACKEND_URL}/api/health")
    assert status == 200, f"Backend health check failed ({status}): {body}"
    print(f"[OK] Backend health ({BACKEND_URL}/api/health): {body}")

    # 2. Frontend Dev Server Check (non-fatal warning if stopped)
    try:
        fe_status, _ = http_request(f"{FRONTEND_URL}/", timeout=5.0)
        if fe_status == 200:
            print(f"[OK] Frontend dev server ({FRONTEND_URL}/): HTTP 200")
        else:
            print(f"[WARN] Frontend returned HTTP {fe_status}")
    except Exception as exc:
        print(f"[WARN] Frontend dev server unreachable at {FRONTEND_URL}: {exc}")

    # 3. Demo Login & Profile
    status, body = http_request(
        f"{BACKEND_URL}/api/auth/login",
        method="POST",
        payload={"email": "demo@babari.id", "password": "demo123"},
    )
    assert status == 200, f"Demo login failed ({status}): {body}"
    login_data = json.loads(body)
    token = login_data["access_token"]
    user = login_data["user"]
    print(f"[OK] Demo login: {user['email']} ({user['store_name']}, {user['sku_count']} SKUs)")

    status, body = http_request(f"{BACKEND_URL}/api/auth/me", token=token)
    assert status == 200, f"/api/auth/me failed ({status}): {body}"

    # 4. Dashboard KPI, Simulator & Market Index
    status, body = http_request(f"{BACKEND_URL}/api/dashboard/summary", token=token)
    assert status == 200, f"Dashboard summary failed ({status}): {body}"
    summary = json.loads(body)
    assert summary["total_skus"] >= 1
    print(
        f"[OK] Dashboard KPI: avg_margin={summary['avg_margin_pct']}%, "
        f"deadstock_val=Rp {int(summary['total_deadstock_value_idr']):,}"
    )

    status, sim_body = http_request(
        f"{BACKEND_URL}/api/dashboard/summary?hpp_boost_pct=15&admin_fee_pct=8",
        token=token,
    )
    assert status == 200, f"Dashboard simulation failed ({status}): {sim_body}"
    sim_summary = json.loads(sim_body)
    print(f"[OK] Crisis simulator (+15% HPP, 8% admin): avg_margin={sim_summary['avg_margin_pct']}%")

    status, mkt_body = http_request(f"{BACKEND_URL}/api/market-index", token=token)
    assert status == 200, f"Market index failed ({status}): {mkt_body}"
    mkt = json.loads(mkt_body)
    print(f"[OK] Market Index: +{mkt['overall_coffee_index_change_pct']}%")

    # 5. Agent Run & Traces
    status, agent_body = http_request(
        f"{BACKEND_URL}/api/agent/run",
        method="POST",
        payload={},
        token=token,
        timeout=45.0,
    )
    assert status == 200, f"Agent run failed ({status}): {agent_body}"
    agent_data = json.loads(agent_body)
    assert agent_data["status"] == "PENDING_APPROVAL"
    approval_id = agent_data["pending_approval"]["id"]
    print(
        f"[OK] Agent run ({agent_data['ai_model_used']}): run_id={agent_data['run_id']}, "
        f"approval_id={approval_id}, status={agent_data['status']}"
    )

    status, traces_body = http_request(
        f"{BACKEND_URL}/api/agent/traces?run_id={agent_data['run_id']}",
        token=token,
    )
    assert status == 200, f"Agent traces failed ({status}): {traces_body}"
    traces = json.loads(traces_body)
    print(f"[OK] Agent traces: {[t['step_type'] for t in traces]}")

    # 6. Optional Approval Execution + Double-click 409 check
    if args.execute:
        status, app_body = http_request(
            f"{BACKEND_URL}/api/approvals/{approval_id}/approve",
            method="POST",
            payload={},
            token=token,
        )
        assert status == 200, f"Approval execution failed ({status}): {app_body}"
        app_data = json.loads(app_body)
        tg_ok = (app_data.get("telegram_result") or {}).get("ok")
        print(f"[OK] Approval #{approval_id} executed: status={app_data['approval']['status']}, telegram_ok={tg_ok}")

        dup_status, _ = http_request(
            f"{BACKEND_URL}/api/approvals/{approval_id}/approve",
            method="POST",
            payload={},
            token=token,
        )
        assert dup_status == 409, f"Expected 409 Conflict on duplicate approve, got {dup_status}"
        print("[OK] Duplicate approval lock verified: HTTP 409 Conflict")

    # 7. Audit Logs & CSV Export
    status, audit_body = http_request(f"{BACKEND_URL}/api/audit-logs", token=token)
    assert status == 200, f"Audit logs failed ({status}): {audit_body}"
    audit_data = json.loads(audit_body)
    print(f"[OK] Audit logs: total={audit_data['total']}, executed={audit_data['executed_count']}")

    status, csv_body = http_request(f"{BACKEND_URL}/api/audit-logs/export.csv", token=token)
    assert status == 200 and "tool_name" in csv_body, f"CSV export failed ({status})"
    print(f"[OK] CSV export verified ({len(csv_body.splitlines())} lines)")

    return 0


if __name__ == "__main__":
    sys.exit(main())
