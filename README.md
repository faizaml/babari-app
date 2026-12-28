# babari — Autonomous Profit & Cashflow Agent

**Tagline:** *Connecting Value. Creating More.*  
Agentic AI CFO & Margin Protector untuk UMKM (studi kasus *Kopi Senja*) dengan kendali penuh **Human-in-the-Loop (HITL)** dan perhitungan margin deterministik Python (0% halusinasi).

## Struktur Folder
- `backend/` — FastAPI + SQLAlchemy (`babari.db`) + `google-genai` (Structured Output & Function Calling) + Telegram Bot Webhook
- `frontend/` — React + Vite + Tailwind CSS + React Router + Recharts + Framer Motion (`Apple Bento` glassmorphism)
- `scripts/smoke_check.py` — Skrip verifikasi cepat seluruh alur API backend & frontend
- `babari_blueprint.md` — Blueprint teknis & produk

## Menjalankan Server untuk Live Demo

### 1. Menyalakan Backend FastAPI (`http://127.0.0.1:8000`)
Pastikan `backend/.env` sudah terisi (`GEMINI_API_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `JWT_SECRET`, `DATABASE_URL`).

```bash
cd backend
.venv/bin/uvicorn main:app --host 127.0.0.1 --port 8000
```

### 2. Menyalakan Frontend Vite (`http://localhost:5173`)
Di terminal terpisah dari root proyek:

```bash
cd frontend
npm run dev -- --port 5173
```

Buka **`http://localhost:5173`** lalu klik **Coba Akun Demo (1-Klik — Kopi Senja 15 SKU)** (`demo@babari.id` / `demo123`).

## Verifikasi Smoke Test
Jalankan skrip verifikasi end-to-end dari root proyek (saat backend menyala):

```bash
# Cek kesehatan API, login demo, dashboard, simulator, market index, agent run & export CSV:
backend/.venv/bin/python scripts/smoke_check.py

# Termasuk uji eksekusi Approval -> Telegram Webhook -> cek 409 Conflict:
backend/.venv/bin/python scripts/smoke_check.py --execute
```

## Build Produksi Frontend
```bash
npm --prefix frontend run build
```

## Rute Frontend
- `/login` — Login, Register, & 1-Klik Akun Demo
- `/onboarding` — Wizard 3 langkah (Setup Guardrail → Upload CSV/Excel / WA Chat Parser → Konfirmasi HPP)
- `/` — Homepage Command Center (KPI, Simulator HPP +15% / Admin 8%, Market Index, Grafik Recharts, Tabel SKU)
- `/trace` — Live Agent Trace (reasoning timeline & payload JSON tool calling)
- `/approvals` — Human-in-the-Loop Approval Gate (Edit, Approve, Reject, & preview Mobile PWA)
- `/storefront` — Mini Storefront (live auto-polling 3 detik & banner Auto-Bundle)
- `/audit` — Webhook & Audit Trail (preview Telegram + Export CSV)
- `/mobile` — Mobile Companion PWA (`390px`, 1-tap Approve/Reject)
