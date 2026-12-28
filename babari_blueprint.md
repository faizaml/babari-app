# babari — Product & Technical Blueprint
**Tagline:** Connecting Value. Creating More.  
**Target Sektor:** UMKM Digital / Coffee Shop (15–100+ SKU)  
**Tujuan:** Menjaga margin bersih, melikuidasi dead-stock, dan mengeksekusi penyesuaian harga serta negosiasi supplier (RFQ) secara otonom dengan kontrol Human-in-the-Loop (HITL).

---

## 1. Tech Stack
- **Backend:** Python, FastAPI, SQLAlchemy, SQLite (`babari.db`), PyJWT, Passlib (bcrypt), `google-genai` (Gemini Function Calling & Structured Output), `httpx` (Telegram Bot API).
- **Frontend:** React (Vite), Tailwind CSS, React Router, Lucide Icons, Recharts.
- **Design System:** Apple Bento minimalis, glassmorphism, palet pastel sky-blue (`#DBEAFE`), lavender (`#E0E7FF`), off-white (`#F8FAFC`), dan deep navy (`#0F172A`) ke royal blue (`#2563EB`).

---

## 2. 8 Sistem Inti
1. **Auth & Store Guardrail:** Register/Login multi-toko (JWT) + tombol **1-Klik Akun Demo** (`demo@babari.id` / `demo123`, toko *Kopi Senja*, 15 SKU). Guardrail default: `min_margin_pct = 15%`, `deadstock_days = 20`.
2. **Universal Data Ingestion:**
   - **CSV Auto-Mapper:** Gemini Structured Output memetakan kolom CSV/Excel bebas format ke schema baku `skus`.
   - **AI Web Scraper & Chat Parser:** Menarik data produk/harga dari URL katalog atau teks chat WA supplier, lalu menampilkan layar *Preview & Confirm* (untuk melengkapi HPP jika kosong).
3. **Dual-Layer Price Watcher:**
   - **Lapisan Internal (Source of Truth):** Membandingkan harga nota/chat supplier terbaru vs `previous_price` toko sendiri.
   - **Lapisan Eksternal:** Widget tren harga komoditas pasar (*early warning* & bahan argumen negosiasi RFQ).
4. **Deterministic Margin Audit Engine (Pure Python — 0% Halusinasi):**
   - Rumus wajib di Python: `margin_bersih = selling_price - hpp - (selling_price * admin_fee_pct / 100)`
   - Persentase: `margin_pct = (margin_bersih / selling_price) * 100`
5. **Agentic Brain (Gemini Function Calling):**
   - Read-only tools: `audit_sku_margins()` dan `simulate_price_and_bundle()`.
   - Agen menganalisis krisis, menyusun usulan harga aman/bundling & draf RFQ, lalu **berhenti otomatis** di status `PENDING_APPROVAL`.
6. **Human-in-the-Loop Approval Gate (State Machine):**
   - State lock ketat: `PENDING_APPROVAL` -> `EXECUTING` -> `EXECUTED` (atau `REJECTED`).
   - Mendukung **Approve**, **Edit Manual**, dan **Reject**.
7. **Action Executor & Live Storefront:**
   - Hanya berjalan setelah di-Approve manusia: mengupdate harga & mengaktifkan banner bundling di database/Storefront secara live, serta mengirim pesan RFQ ke Telegram Bot (`TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID`).
8. **Live Agent Trace & Audit Trail:**
   - Mencatat setiap langkah reasoning AI, JSON payload tool calling, user approver, timestamp, dan dampak Rupiah (dengan fitur Export CSV).

---

## 3. Skema Database (5 Tabel)
1. **`users`**: `id`, `name`, `email`, `password_hash`, `store_name`, `min_margin_pct` (default 15.0), `deadstock_days` (default 20).
2. **`skus`**: `id`, `user_id`, `sku_code`, `name`, `hpp`, `previous_hpp`, `selling_price`, `admin_fee_pct`, `stock`, `days_unsold`, `is_bundled`, `bundle_price`, `supplier_name`, `updated_at`.
3. **`pending_approvals`**: `id`, `user_id`, `status` (`PENDING_APPROVAL`, `EXECUTING`, `EXECUTED`, `REJECTED`), `action_type`, `proposed_changes_json`, `rfq_message`, `projected_savings_idr`, `created_at`.
4. **`agent_traces`**: `id`, `user_id`, `run_id`, `step_order`, `step_type` (`TRIGGER`, `TOOL_CALL`, `CHECKPOINT`), `title`, `payload_json`, `created_at`.
5. **`audit_logs`**: `id`, `user_id`, `tool_name`, `trigger_source`, `approver_name`, `financial_impact_idr`, `status`, `webhook_response`, `created_at`.

---

## 4. Pembagian Halaman Frontend (8 Rute)
- `/login` — Login, Register, & tombol **1-Klik Akun Demo**.
- `/onboarding` — Wizard 3 langkah (otomatis muncul jika `sku_count === 0`): Setup Guardrail -> Upload CSV / AI Scraper -> Preview & Konfirmasi HPP.
- `/` — **Homepage Command Center**: Kartu Profit Bisa Diselamatkan, Total Dead-Stock, Status Margin (+ Simulator HPP +15% & Admin 8%), Grafik Margin Harian, Tabel Kesehatan SKU, tombol "+ Update Data", dan CTA "Jalankan babari Agent".
- `/trace` — **Live Agent Trace**: Timeline reasoning AI, blok JSON tool calling, dan status checkpoint.
- `/approvals` — **Approval Gate**: Kartu usulan harga (editable), bundling dead-stock, pratinjau RFQ Telegram, tombol Approve/Edit/Reject, & preview Mobile PWA.
- `/storefront` — **Mini Storefront**: Etalase katalog publik live (auto-polling 3 detik) yang menampilkan harga terupdate & banner Auto-Bundle.
- `/audit` — **Webhook & Audit Log**: Pratinjau pesan Telegram terkirim (`200 OK`), metrik agen, tabel audit, & Export CSV.
- `/mobile` — **Mobile Companion PWA (390px)**: Tampilan khusus HP untuk 1-tap Approve/Reject.