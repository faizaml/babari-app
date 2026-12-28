import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Calculator,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Pause,
  SearchCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import { BentoCard, TactileButton, useToast } from '../components/MotionPrimitives';
import { agentApi, approvalsApi, formatIDR } from '../services/api';

function summarizeStep(step) {
  const payload = step.payload || {};
  const result = payload.result || {};

  if (step.step_type === 'TRIGGER') {
    const marketPct = payload.market_coffee_index_change_pct ?? 3.2;
    const minMargin = payload.min_margin_pct ?? 15;
    const deadDays = payload.deadstock_days ?? 20;
    return {
      icon: Zap,
      badge: 'Pemicu Awal',
      summary: `Sistem mendeteksi kebutuhan audit margin & stok untuk ${
        payload.store_name || 'toko Anda'
      } berdasarkan batas aman margin ${minMargin}% dan batas stok macet ${deadDays} hari.`,
      chips: [
        `Min Margin ${minMargin}%`,
        `Dead-Stock >${deadDays} hr`,
        `Indeks Pasar +${marketPct}%`,
      ],
    };
  }

  if (step.step_type === 'TOOL_CALL') {
    const toolName = payload.tool || '';
    if (toolName.includes('audit_sku_margins')) {
      const lowList = result.flagged_low_margin_skus || [];
      const deadList = result.flagged_deadstock_skus || [];
      const totalSkus = result.total_skus ?? 0;
      const chips = [
        `${totalSkus} SKU diaudit`,
        ...lowList.slice(0, 2).map((s) => `${s.sku_code} • ${Number(s.margin_pct).toFixed(1)}%`),
        ...deadList.slice(0, 1).map((s) => `${s.sku_code} • ${s.days_unsold} hr macet`),
      ];
      return {
        icon: SearchCheck,
        badge: 'Audit Deterministik',
        summary: `Memeriksa ${totalSkus} SKU menggunakan perhitungan Python deterministik. Ditemukan ${lowList.length} SKU di bawah margin aman dan ${deadList.length} SKU dead-stock yang menahan modal.`,
        chips,
      };
    }

    if (toolName.includes('simulate_price_and_bundle')) {
      const updates = result.price_updates || [];
      const bundles = result.bundle_promotions || [];
      const totalSavings = result.projected_savings_idr ?? 0;
      const chips = [
        `${updates.length} usulan harga`,
        `${bundles.length} paket bundling`,
        `+${formatIDR(totalSavings)} potensi`,
      ];
      if (updates[0]) {
        chips.push(
          `${updates[0].sku_code} → ${formatIDR(updates[0].proposed_price)}`
        );
      }
      return {
        icon: Calculator,
        badge: 'Simulasi Harga & Bundle',
        summary: `Menyusun ${updates.length} rekomendasi harga aman di atas guardrail toko${
          bundles.length
            ? ` serta ${bundles.length} paket bundling untuk mencairkan stok macet`
            : ''
        } tanpa mengubah database sebelum disetujui.`,
        chips,
      };
    }
  }

  if (step.step_type === 'CHECKPOINT') {
    const savings = payload.projected_savings_idr ?? 0;
    const priceCount = payload.price_update_count ?? 0;
    const bundleCount = payload.bundle_count ?? 0;
    return {
      icon: Pause,
      badge: 'Wajib Disetujui',
      summary:
        payload.agent_summary ||
        'AI berhenti otomatis menunggu Anda. Tidak ada harga menu atau pesan supplier yang dikirim sebelum Anda menekan Setujui.',
      chips: [
        `Status: ${payload.status === 'PENDING_APPROVAL' ? 'Menunggu Anda' : payload.status === 'EXECUTED' ? 'Selesai' : payload.status || 'Menunggu Anda'}`,
        `${priceCount} ubah harga`,
        `${bundleCount} paket promo`,
        `+${formatIDR(savings)}`,
      ],
    };
  }

  return {
    icon: Activity,
    badge: step.step_type,
    summary: step.title,
    chips: [],
  };
}

export default function TracePage() {
  const { showToast } = useToast();
  const location = useLocation();
  const initialRunId = location.state?.runId || null;

  const [traces, setTraces] = useState([]);
  const [latestApproval, setLatestApproval] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  // Technical JSON blocks are CLOSED by default for readability
  const [openJsonIds, setOpenJsonIds] = useState({});

  const fetchTraces = useCallback(async () => {
    try {
      const [traceList, approvals] = await Promise.all([
        agentApi.getTraces(initialRunId),
        approvalsApi.list(),
      ]);
      setTraces(traceList || []);
      setLatestApproval(approvals?.[0] || null);
      setOpenJsonIds({});
    } catch (err) {
      showToast(err.message || 'Gagal memuat trace agen', 'error');
    } finally {
      setLoading(false);
    }
  }, [initialRunId, showToast]);

  useEffect(() => {
    fetchTraces();
  }, [fetchTraces]);

  const handleRunAgent = async () => {
    setRunning(true);
    try {
      await agentApi.run();
      showToast('babari Agent selesai — checkpoint baru dibuat', 'success');
      await fetchTraces();
    } catch (err) {
      showToast(err.message || 'Gagal menjalankan agen', 'error');
    } finally {
      setRunning(false);
    }
  };

  const toggleJson = (id) => {
    setOpenJsonIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const copyPayload = async (e, payload) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      showToast('Tersalin', 'success');
    } catch {
      showToast('Gagal menyalin JSON', 'error');
    }
  };

  const runId = traces[0]?.run_id || '-';
  const toolCallsCount = traces.filter((t) => t.step_type === 'TOOL_CALL').length;
  const firstPriceUpdate = latestApproval?.proposed_changes?.price_updates?.[0];
  const beforeMargin = firstPriceUpdate?.current_margin_pct ?? 7.5;
  const afterMargin = firstPriceUpdate?.projected_margin_pct ?? 17.1;

  return (
    <AppShell
      pendingCount={latestApproval?.status === 'PENDING_APPROVAL' ? 1 : 0}
      onDataUpdated={fetchTraces}
    >
      <div className="flex flex-col gap-5">
        {/* Sub-header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h1 className="text-2xl font-bold text-midnight-navy">Alasan Rekomendasi AI</h1>
              <p className="text-xs text-light-on-surface-variant mt-0.5">
                Ringkasan langkah penalaran AI dalam bahasa yang mudah dipahami
              </p>
            </div>
            {latestApproval && (
              <span
                className={`inline-flex items-center gap-2 px-3.5 py-1 rounded-full border text-xs font-semibold ${
                  latestApproval.status === 'PENDING_APPROVAL'
                    ? 'bg-amber-bg text-amber-text border-amber-warn/35'
                    : latestApproval.status === 'EXECUTED'
                      ? 'bg-emerald-bg text-emerald-text border-emerald-safe/35'
                      : 'bg-coral-bg text-coral-text border-coral-danger/35'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    latestApproval.status === 'PENDING_APPROVAL'
                      ? 'bg-amber-warn babari-live-dot'
                      : latestApproval.status === 'EXECUTED'
                        ? 'bg-emerald-safe'
                        : 'bg-coral-danger'
                  }`}
                  aria-hidden="true"
                />
                {latestApproval.status === 'PENDING_APPROVAL'
                  ? 'Menunggu Persetujuan Pemilik'
                  : `Status: ${latestApproval.status}`}
              </span>
            )}
          </div>

          <Link
            to="/approvals"
            className="babari-sheen inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-midnight-navy to-royal-blue text-white text-xs font-semibold shadow-md hover:opacity-95 transition-opacity"
          >
            <span>Tinjau Saran AI</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Empty State */}
        {!loading && traces.length === 0 && (
          <BentoCard interactive={false} className="p-10 text-center flex flex-col items-center gap-4">
            <Activity className="w-10 h-10 text-royal-blue" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-bold text-midnight-navy">
                Belum Ada Sesi Agent Trace
              </h2>
              <p className="text-sm text-light-on-surface-variant mt-1">
                Klik tombol di bawah untuk memicu analisis margin &amp; dead-stock toko Anda.
              </p>
            </div>
            <TactileButton onClick={handleRunAgent} disabled={running} className="px-6 py-3 text-sm">
              <Sparkles className="w-4 h-4 text-cyan-glow" aria-hidden="true" />
              <span>{running ? 'Menjalankan...' : 'Jalankan babari Agent'}</span>
            </TactileButton>
          </BentoCard>
        )}

        {/* 2-Column Bento Grid */}
        {traces.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Readable Timeline (8 cols) */}
            <BentoCard interactive={false} className="lg:col-span-8 p-6 flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-midnight-navy">
                  Ringkasan Alur Analisis Agen
                </h2>
                <span className="font-mono text-xs text-light-outline bg-light-surface-container-low px-2.5 py-1 rounded-full">
                  run_id: {runId}
                </span>
              </div>

              <div className="relative pl-9 flex flex-col gap-4">
                <div
                  className="absolute left-4 top-5 bottom-5 w-0.5 bg-light-outline-variant"
                  aria-hidden="true"
                />

                {traces.map((step) => {
                  const isCheckpoint = step.step_type === 'CHECKPOINT';
                  const isJsonOpen = Boolean(openJsonIds[step.id]);
                  const info = summarizeStep(step);
                  const StepIcon = info.icon;
                  const execSeconds = step.payload?.result?.execution_seconds;

                  return (
                    <article
                      key={step.id}
                      className={`relative rounded-[16px] p-4 sm:p-5 flex flex-col gap-3 transition-colors ${
                        isCheckpoint
                          ? 'bg-amber-bg/45 border-2 border-amber-warn shadow-sm'
                          : 'bg-white border border-light-outline-variant hover:border-royal-blue/30'
                      }`}
                    >
                      {/* Timeline Node */}
                      <div
                        className={`absolute -left-[31px] top-5 w-7 h-7 rounded-full border flex items-center justify-center shadow-xs ${
                          isCheckpoint
                            ? 'bg-amber-bg text-amber-text border-amber-warn'
                            : step.step_type === 'TOOL_CALL'
                              ? 'bg-sky-ambient text-royal-blue border-royal-blue/30'
                              : 'bg-emerald-bg text-emerald-text border-emerald-safe/40'
                        }`}
                      >
                        <StepIcon className="w-3.5 h-3.5" aria-hidden="true" />
                      </div>

                      {/* Card Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold ${
                              isCheckpoint
                                ? 'bg-amber-bg text-amber-text'
                                : step.step_type === 'TOOL_CALL'
                                  ? 'bg-sky-ambient/80 text-royal-blue'
                                  : 'bg-emerald-bg text-emerald-text'
                            }`}
                          >
                            {info.badge}
                          </span>
                          <h3 className="text-sm font-bold text-midnight-navy">
                            {step.title}
                          </h3>
                        </div>

                        {execSeconds !== undefined && (
                          <span className="text-[11px] font-mono text-light-outline tabular-nums">
                            {execSeconds}s
                          </span>
                        )}
                      </div>

                      {/* Human-Readable Summary */}
                      <p className="text-xs sm:text-[13px] text-light-on-surface-variant leading-relaxed">
                        {info.summary}
                      </p>

                      {/* Key SKU & Metric Chips */}
                      {info.chips.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {info.chips.map((chip, idx) => (
                            <span
                              key={`${step.id}-chip-${idx}`}
                              className="inline-flex items-center px-2.5 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant/80 text-[11px] font-semibold text-midnight-navy tabular-nums"
                            >
                              {chip}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Collapsed Technical JSON Toggle */}
                      {step.payload && (
                        <div className="pt-2 border-t border-light-outline-variant/60 flex flex-col gap-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <button
                              type="button"
                              aria-expanded={isJsonOpen}
                              onClick={() => toggleJson(step.id)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-light-on-surface-variant hover:text-royal-blue transition-colors cursor-pointer"
                            >
                              <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                {isJsonOpen
                                  ? 'Sembunyikan Detail Teknis (JSON)'
                                  : 'Lihat Detail Teknis (JSON)'}
                              </span>
                              {isJsonOpen ? (
                                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>

                            {isJsonOpen && (
                              <button
                                type="button"
                                onClick={(e) => copyPayload(e, step.payload)}
                                aria-label="Salin JSON payload"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-surface-container-low hover:bg-light-surface-container text-[11px] font-semibold text-midnight-navy cursor-pointer"
                              >
                                <Copy className="w-3 h-3" aria-hidden="true" />
                                <span>Copy JSON</span>
                              </button>
                            )}
                          </div>

                          {isJsonOpen && (
                            <pre className="babari-obsidian-code rounded-[12px] p-3.5 font-mono text-[11px] text-white/95 overflow-x-auto leading-relaxed max-h-72">
                              <code>{JSON.stringify(step.payload, null, 2)}</code>
                            </pre>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </BentoCard>

            {/* Right Column: Decision Summary & Impact Bars (4 cols) */}
            <div className="lg:col-span-4 flex flex-col gap-4">
              <BentoCard variant="hero" className="p-6 flex flex-col gap-4">
                <div className="relative z-10 flex items-center justify-between">
                  <h2 className="text-base font-bold text-white">
                    Ringkasan Keputusan Agent
                  </h2>
                  <Sparkles className="w-5 h-5 text-cyan-glow" aria-hidden="true" />
                </div>

                <div className="relative z-10 flex flex-col gap-2.5">
                  <div className="rounded-[12px] bg-white/12 border border-white/20 p-3 flex items-center justify-between text-xs">
                    <span className="text-white/85">Target Aman</span>
                    <span className="font-bold text-white tabular-nums">
                      Margin ≥ {latestApproval?.proposed_changes?.min_margin_pct ?? 15}%
                    </span>
                  </div>
                  <div className="rounded-[12px] bg-white/12 border border-white/20 p-3 flex items-center justify-between text-xs">
                    <span className="text-white/85">Analisis Dipanggil</span>
                    <span className="font-bold text-white tabular-nums">
                      {toolCallsCount} Read-Only Tools
                    </span>
                  </div>
                  <div className="rounded-[12px] bg-white/12 border border-white/20 p-3 flex items-center justify-between text-xs">
                    <span className="text-white/85">Akurasi Rumus</span>
                    <span className="font-bold text-white tabular-nums">
                      100% Deterministik
                    </span>
                  </div>
                </div>
              </BentoCard>

              <BentoCard className="p-6 flex flex-col gap-4">
                <h2 className="text-base font-bold text-midnight-navy">
                  Proyeksi Dampak Margin
                </h2>

                <div className="flex flex-col gap-3">
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-light-on-surface-variant">Margin Sebelum</span>
                      <span className="font-semibold text-coral-text tabular-nums">
                        {Number(beforeMargin).toFixed(1)}%
                      </span>
                    </div>
                    <div className="w-full h-3.5 rounded-full bg-light-surface-container-low overflow-hidden">
                      <div
                        className="h-full rounded-full bg-coral-danger/80 transition-all duration-500"
                        style={{ width: `${Math.min(100, Math.max(8, beforeMargin * 2.5))}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-light-on-surface-variant">Proyeksi Sesudah</span>
                      <span className="font-semibold text-emerald-text tabular-nums">
                        {Number(afterMargin).toFixed(1)}%
                      </span>
                    </div>
                    <div className="w-full h-3.5 rounded-full bg-light-surface-container-low overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-safe to-cyan-deep transition-all duration-500"
                        style={{ width: `${Math.min(100, Math.max(12, afterMargin * 3.5))}%` }}
                      />
                    </div>
                  </div>
                </div>

                {latestApproval?.proposed_changes?.agent_summary && (
                  <p className="text-xs text-light-on-surface-variant pt-3 border-t border-light-outline-variant leading-relaxed">
                    {latestApproval.proposed_changes.agent_summary}
                  </p>
                )}
              </BentoCard>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
