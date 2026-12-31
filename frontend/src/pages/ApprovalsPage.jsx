import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Gift,
  Loader2,
  MessageSquareText,
  Minus,
  Plus,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Tag,
  XCircle,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import { BentoCard, TactileButton, useToast } from '../components/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import { useAutoPolling } from '../hooks/useAutoPolling';
import { agentApi, approvalsApi, dashboardApi, formatIDR } from '../services/api';

function roundUp500(val) {
  return Math.max(500, Math.ceil(Number(val || 0) / 500) * 500);
}

function roundTo500(val) {
  return Math.max(500, Math.round(Number(val || 0) / 500) * 500);
}

function computeLiveMargin(sellingPrice, hpp, adminFeePct = 6) {
  const price = Number(sellingPrice);
  const cost = Number(hpp || 0);
  const feePct = Number(adminFeePct ?? 6);
  const breakEvenPrice = roundUp500(cost / Math.max(0.05, 1 - feePct / 100));

  if (!Number.isFinite(price) || price <= 0) {
    return {
      valid: false,
      marginBersih: -cost,
      marginPct: -100,
      breakEvenPrice,
      status: 'INVALID',
    };
  }
  const adminFee = price * (feePct / 100);
  const marginBersih = Math.round(price - cost - adminFee);
  const marginPct = Number(((marginBersih / price) * 100).toFixed(1));
  return {
    valid: true,
    marginBersih,
    marginPct,
    breakEvenPrice,
    status: marginBersih <= 0 ? 'LOSS' : 'PROFIT',
  };
}

function StrategySwitch({ checked, onChange, disabled = false, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
        checked ? 'bg-[#12151C]' : 'bg-[#CBD5E1]'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export default function ApprovalsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const syncedKeyRef = useRef('');
  const minMarginPct = Number(user?.min_margin_pct ?? 15);

  const [approvals, setApprovals] = useState([]);
  const [skuLookup, setSkuLookup] = useState({});
  const [loading, setLoading] = useState(true);

  const [editedPrices, setEditedPrices] = useState({});
  const [enabledPriceMap, setEnabledPriceMap] = useState({});
  const [editedBundlePrice, setEditedBundlePrice] = useState('');
  const [bundleEnabled, setBundleEnabled] = useState(true);
  const [editedRfq, setEditedRfq] = useState('');
  const [rfqEnabled, setRfqEnabled] = useState(true);
  const [confirmLossOverride, setConfirmLossOverride] = useState(false);

  const [stepIndex, setStepIndex] = useState(0);
  const [direction, setDirection] = useState(1);

  const [savingEdit, setSavingEdit] = useState(false);
  const [approving, setApproving] = useState(false);
  const [approveBurst, setApproveBurst] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [rejectShake, setRejectShake] = useState(false);
  const [runningAgent, setRunningAgent] = useState(false);

  const loadApprovals = useCallback(
    async ({ forceSyncForm = false, silent = false } = {}) => {
      try {
        const [list, skuRes] = await Promise.all([
          approvalsApi.list(),
          dashboardApi.getSkus().catch(() => null),
        ]);
        setApprovals(list || []);
        if (skuRes?.skus) {
          const map = {};
          skuRes.skus.forEach((s) => {
            map[String(s.sku_code || '').toUpperCase()] = s;
          });
          setSkuLookup(map);
        }
        const target =
          list.find((a) => a.status === 'PENDING_APPROVAL') || list[0] || null;
        if (target) {
          const nextKey = `${target.id}:${target.status}`;
          if (forceSyncForm || syncedKeyRef.current !== nextKey) {
            syncedKeyRef.current = nextKey;
            const priceMap = {};
            const enableMap = {};
            (target.proposed_changes?.price_updates || []).forEach((u) => {
              priceMap[u.sku_code] = String(u.proposed_price);
              enableMap[u.sku_code] = true;
            });
            setEditedPrices(priceMap);
            setEnabledPriceMap(enableMap);
            const firstBundle = target.proposed_changes?.bundle_promotions?.[0];
            setEditedBundlePrice(
              firstBundle ? String(firstBundle.bundle_price) : ''
            );
            setBundleEnabled(Boolean(firstBundle));
            setEditedRfq(target.rfq_message || '');
            setRfqEnabled(Boolean((target.rfq_message || '').trim()));
            setConfirmLossOverride(false);
            setStepIndex(0);
          }
        }
      } catch (err) {
        if (!silent) {
          showToast(err.message || 'Gagal memuat saran AI', 'error');
        }
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useAutoPolling(
    useCallback(() => loadApprovals({ silent: true }), [loadApprovals]),
    3000,
    true
  );

  const activeApproval =
    approvals.find((a) => a.status === 'PENDING_APPROVAL') || approvals[0] || null;
  const isPending = activeApproval?.status === 'PENDING_APPROVAL';
  const isExecuted = activeApproval?.status === 'EXECUTED';

  const priceUpdates = activeApproval?.proposed_changes?.price_updates || [];
  const bundle = activeApproval?.proposed_changes?.bundle_promotions?.[0] || null;
  const hasRfq = Boolean((activeApproval?.rfq_message || editedRfq).trim());

  // Real-time deterministic financial guardrail analysis for Playbook 1 (Price Updates)
  const priceEvaluations = useMemo(() => {
    return priceUpdates.map((u) => {
      const skuInfo = skuLookup[String(u.sku_code || '').toUpperCase()];
      const hpp = Number(
        u.current_hpp ??
          skuInfo?.hpp ??
          (u.current_price
            ? u.current_price *
              (1 - (Number(u.admin_fee_pct ?? 6) + Number(u.current_margin_pct ?? 0)) / 100)
            : 0)
      );
      const adminFeePct = Number(u.admin_fee_pct ?? skuInfo?.admin_fee_pct ?? 6);
      const currentPrice = Number(u.current_price || skuInfo?.selling_price || 0);
      const rawVal = editedPrices[u.sku_code] ?? String(u.proposed_price);
      const livePrice = Number(rawVal);
      const metrics = computeLiveMargin(livePrice, hpp, adminFeePct);
      const safeMinPrice = roundUp500(
        hpp / Math.max(0.05, 1 - (adminFeePct + minMarginPct) / 100)
      );
      const sliderMin = metrics.breakEvenPrice;
      const sliderMax = Math.max(
        roundUp500(Math.max(u.proposed_price, currentPrice) * 1.35),
        sliderMin + 5000
      );
      const curMarginBersih = Number(
        u.current_margin_bersih ??
          computeLiveMargin(currentPrice, hpp, adminFeePct).marginBersih
      );
      const stock = Math.max(1, Number(u.stock ?? skuInfo?.stock ?? 10));
      const liveMonthlyLift = metrics.valid
        ? Math.round(Math.max(0, metrics.marginBersih - curMarginBersih) * stock * 2)
        : 0;
      const deltaPct =
        currentPrice > 0 && metrics.valid
          ? Number((((livePrice - currentPrice) / currentPrice) * 100).toFixed(1))
          : 0;
      const enabled = enabledPriceMap[u.sku_code] !== false;
      const risk = !metrics.valid
        ? 'INVALID'
        : metrics.marginBersih <= 0
          ? 'LOSS'
          : metrics.marginPct < minMarginPct
            ? 'LOW'
            : 'SAFE';
      return {
        ...u,
        hpp,
        adminFeePct,
        currentPrice,
        stock,
        livePrice,
        safeMinPrice,
        sliderMin,
        sliderMax,
        liveMonthlyLift,
        deltaPct,
        enabled,
        ...metrics,
        risk,
      };
    });
  }, [priceUpdates, skuLookup, editedPrices, enabledPriceMap, minMarginPct]);

  // Real-time deterministic financial guardrail analysis for Playbook 2 (Bundle Anti-Rugi)
  const bundleEvaluation = useMemo(() => {
    if (!bundle) return null;
    const primarySku = skuLookup[String(bundle.primary_sku_code || '').toUpperCase()];
    const deadSku = skuLookup[String(bundle.deadstock_sku_code || '').toUpperCase()];
    const combinedHpp =
      primarySku || deadSku
        ? Number(primarySku?.hpp || 0) + Number(deadSku?.hpp || 0)
        : Math.max(
            0,
            Number(bundle.bundle_price || 0) - Number(bundle.bundle_margin_bersih || 0)
          );
    const avgAdmin =
      primarySku && deadSku
        ? Number(
            (
              (Number(primarySku.admin_fee_pct ?? 6) +
                Number(deadSku.admin_fee_pct ?? 6)) /
              2
            ).toFixed(1)
          )
        : 6;
    const normalTotal = Number(
      bundle.normal_total_price ||
        (primarySku && deadSku
          ? Number(primarySku.selling_price) + Number(deadSku.selling_price)
          : Math.round(
              Number(bundle.bundle_price) /
                Math.max(0.2, 1 - Number(bundle.discount_pct || 10) / 100)
            ))
    );
    const availPairs = Math.max(
      1,
      Math.min(
        Number(primarySku?.stock || bundle.deadstock_stock || 15),
        Number(deadSku?.stock || bundle.deadstock_stock || 15)
      )
    );
    const daysUnsold = Number(deadSku?.days_unsold ?? bundle.days_unsold ?? 20);
    const livePrice = Number(editedBundlePrice || bundle.bundle_price);
    const metrics = computeLiveMargin(livePrice, combinedHpp, avgAdmin);
    const sliderMin = metrics.breakEvenPrice;
    const sliderMax = Math.max(
      sliderMin + 2000,
      roundTo500(normalTotal * 0.95)
    );
    const discountPct =
      normalTotal > 0 && metrics.valid
        ? Number((((normalTotal - livePrice) / normalTotal) * 100).toFixed(1))
        : 0;
    const liveCashUnlock = metrics.valid
      ? Math.max(0, Math.round(livePrice * Math.min(availPairs, 25)))
      : 0;
    const risk = !metrics.valid
      ? 'INVALID'
      : metrics.marginBersih <= 0
        ? 'LOSS'
        : metrics.marginPct < minMarginPct
          ? 'LOW'
          : 'SAFE';
    return {
      combinedHpp,
      avgAdmin,
      normalTotal,
      availPairs,
      daysUnsold,
      livePrice,
      sliderMin,
      sliderMax,
      discountPct,
      liveCashUnlock,
      ...metrics,
      risk,
    };
  }, [bundle, skuLookup, editedBundlePrice, minMarginPct]);

  const activePriceEvals = priceEvaluations.filter((e) => e.enabled);
  const activeStrategyCount =
    (activePriceEvals.length > 0 ? 1 : 0) +
    (bundle && bundleEnabled ? 1 : 0) +
    (hasRfq && rfqEnabled ? 1 : 0);

  const liveNetCashImpact =
    activePriceEvals.reduce((sum, e) => sum + e.liveMonthlyLift, 0) +
    (bundle && bundleEnabled && bundleEvaluation ? bundleEvaluation.liveCashUnlock : 0);

  // Only check guardrail loss risks on strategies that are toggled ON
  const lossItems = useMemo(() => {
    const items = [];
    activePriceEvals.forEach((ev) => {
      if (ev.risk === 'LOSS' || ev.risk === 'INVALID') {
        items.push({
          key: ev.sku_code,
          name: `${ev.name} (${ev.sku_code})`,
          price: ev.livePrice,
          marginBersih: ev.marginBersih,
          marginPct: ev.marginPct,
          breakEvenPrice: ev.breakEvenPrice,
          recommendedPrice: ev.proposed_price,
          isInvalid: ev.risk === 'INVALID',
        });
      }
    });
    if (
      bundle &&
      bundleEnabled &&
      bundleEvaluation &&
      (bundleEvaluation.risk === 'LOSS' || bundleEvaluation.risk === 'INVALID')
    ) {
      items.push({
        key: 'BUNDLE',
        name: `Paket Promo: ${bundle.primary_name} + ${bundle.deadstock_name}`,
        price: bundleEvaluation.livePrice,
        marginBersih: bundleEvaluation.marginBersih,
        marginPct: bundleEvaluation.marginPct,
        breakEvenPrice: bundleEvaluation.breakEvenPrice,
        recommendedPrice: bundle.bundle_price,
        isInvalid: bundleEvaluation.risk === 'INVALID',
      });
    }
    return items;
  }, [activePriceEvals, bundle, bundleEnabled, bundleEvaluation]);

  const lowMarginItems = useMemo(() => {
    const items = [];
    activePriceEvals.forEach((ev) => {
      if (ev.risk === 'LOW') {
        items.push({
          key: ev.sku_code,
          name: `${ev.name} (${ev.sku_code})`,
          marginPct: ev.marginPct,
        });
      }
    });
    if (bundle && bundleEnabled && bundleEvaluation && bundleEvaluation.risk === 'LOW') {
      items.push({
        key: 'BUNDLE',
        name: `Paket Promo (${bundle.primary_name} + ${bundle.deadstock_name})`,
        marginPct: bundleEvaluation.marginPct,
      });
    }
    return items;
  }, [activePriceEvals, bundle, bundleEnabled, bundleEvaluation]);

  const hasInvalidPrice = lossItems.some((i) => i.isInvalid);
  const hasLossRisk = lossItems.length > 0;

  // Build ONLY non-empty, meaningful Playbook steps
  const steps = useMemo(() => {
    const list = [];
    if (priceUpdates.length > 0) {
      list.push({
        id: 'price',
        title: 'Ubah Harga',
        subtitle: `${activePriceEvals.length}/${priceUpdates.length} aktif`,
        icon: Tag,
      });
    }
    if (bundle) {
      list.push({
        id: 'bundle',
        title: 'Cairkan Stok Lama',
        subtitle: bundleEnabled ? '1 promo' : 'Nonaktif',
        icon: Gift,
      });
    }
    if (hasRfq) {
      list.push({
        id: 'rfq',
        title: 'Supplier & Restock',
        subtitle: rfqEnabled ? 'Draf Telegram' : 'Nonaktif',
        icon: MessageSquareText,
      });
    }
    list.push({
      id: 'review',
      title: 'Konfirmasi',
      subtitle: 'Tinjau & jalankan',
      icon: ShieldCheck,
    });
    return list;
  }, [priceUpdates.length, activePriceEvals.length, bundle, bundleEnabled, hasRfq, rfqEnabled]);

  useEffect(() => {
    if (stepIndex >= steps.length) {
      setStepIndex(Math.max(0, steps.length - 1));
    }
  }, [stepIndex, steps.length]);

  const currentStep = steps[stepIndex] || steps[0];
  const isFirstStep = stepIndex === 0;
  const isLastStep = stepIndex === steps.length - 1;

  const goToStep = (nextIdx) => {
    const bounded = Math.max(0, Math.min(steps.length - 1, nextIdx));
    setDirection(bounded >= stepIndex ? 1 : -1);
    setStepIndex(bounded);
  };

  const restoreAllRecommended = () => {
    const resetMap = {};
    priceUpdates.forEach((u) => {
      resetMap[u.sku_code] = String(u.proposed_price);
    });
    setEditedPrices(resetMap);
    if (bundle) setEditedBundlePrice(String(bundle.bundle_price));
    setConfirmLossOverride(false);
    showToast('Semua harga dikembalikan ke saran aman AI', 'success');
  };

  const buildEditPayload = () => {
    const updates = Object.entries(editedPrices)
      .filter(([, v]) => Number(v) > 0)
      .map(([sku_code, val]) => ({
        sku_code,
        proposed_price: Number(val),
      }));
    return {
      price_updates: updates.length ? updates : undefined,
      bundle_price: editedBundlePrice && Number(editedBundlePrice) > 0 ? Number(editedBundlePrice) : undefined,
      rfq_message: editedRfq.trim() || undefined,
    };
  };

  const buildApprovePayload = () => ({
    ...buildEditPayload(),
    enabled_price_skus: activePriceEvals.map((e) => e.sku_code),
    apply_bundle: Boolean(bundle && bundleEnabled),
    send_rfq: Boolean(hasRfq && rfqEnabled),
  });

  const handleSaveEdit = async () => {
    if (!activeApproval || !isPending) return;
    setSavingEdit(true);
    try {
      await approvalsApi.edit(activeApproval.id, buildEditPayload());
      showToast('Revisi berhasil disimpan sebagai draf', 'success');
      await loadApprovals({ forceSyncForm: true });
    } catch (err) {
      if (err.status === 409) {
        showToast('Saran sudah diproses — menyinkronkan status terbaru.', 'info');
        await loadApprovals({ forceSyncForm: true });
      } else {
        showToast(err.message || 'Gagal menyimpan revisi', 'error');
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const handleApprove = async () => {
    if (!activeApproval || !isPending || approving) return;
    if (activeStrategyCount === 0) {
      showToast('Aktifkan minimal satu strategi sebelum menyetujui.', 'info');
      return;
    }
    setApproving(true);
    try {
      const res = await approvalsApi.approve(activeApproval.id, buildApprovePayload());
      setApproveBurst(true);
      setTimeout(() => setApproveBurst(false), 1200);
      const tgOk = res.telegram_result?.ok;
      showToast(
        tgOk
          ? 'Disetujui! Kasir & Menu diperbarui dan pesan nego terkirim ke Telegram'
          : 'Disetujui! Strategi aktif sudah diterapkan ke Kasir & Riwayat',
        'success'
      );
      await loadApprovals({ forceSyncForm: true });
    } catch (err) {
      if (err.status === 409) {
        showToast('Aksi ini sudah diproses sebelumnya — status disinkronkan.', 'info');
        await loadApprovals({ forceSyncForm: true });
      } else {
        showToast(err.message || 'Gagal menyetujui saran', 'error');
      }
    } finally {
      setApproving(false);
    }
  };

  const handleReject = async () => {
    if (!activeApproval || !isPending || rejecting) return;
    setRejecting(true);
    setRejectShake(true);
    setTimeout(() => setRejectShake(false), 550);
    try {
      await approvalsApi.reject(activeApproval.id, {
        reason: 'Ditolak pemilik dari halaman Saran AI Anti-Rugi',
      });
      showToast('Saran ditolak & dicatat di Riwayat', 'info');
      await loadApprovals({ forceSyncForm: true });
    } catch (err) {
      if (err.status === 409) {
        showToast('Saran sudah diproses sebelumnya — status disinkronkan.', 'info');
        await loadApprovals({ forceSyncForm: true });
      } else {
        showToast(err.message || 'Gagal menolak saran', 'error');
      }
    } finally {
      setRejecting(false);
    }
  };

  const handleRunAgent = async () => {
    setRunningAgent(true);
    try {
      await agentApi.run();
      showToast('Saran Anti-Rugi baru siap ditinjau', 'success');
      await loadApprovals({ forceSyncForm: true });
    } catch (err) {
      showToast(err.message || 'Gagal menjalankan analisis AI', 'error');
    } finally {
      setRunningAgent(false);
    }
  };

  const progressPct =
    steps.length > 1 ? Math.round((stepIndex / (steps.length - 1)) * 100) : 100;

  return (
    <AppShell
      pendingCount={isPending ? 1 : 0}
      onDataUpdated={() => loadApprovals({ forceSyncForm: true })}
    >
      {!loading && !activeApproval ? (
        <BentoCard
          interactive={false}
          className="max-w-2xl mx-auto p-10 text-center flex flex-col items-center gap-4 my-6"
        >
          <span className="w-14 h-14 rounded-2xl bg-[#ECEFF3] text-[#12151C] flex items-center justify-center">
            <Sparkles className="w-7 h-7" aria-hidden="true" />
          </span>
          <h1 className="text-xl font-bold text-[#12151C]">
            Belum Ada Saran AI Terbaru
          </h1>
          <p className="text-sm text-light-on-surface-variant max-w-md leading-relaxed">
            Jalankan pengecekan AI agar babari menghitung batas anti-rugi, paket bundling stok lama, dan draf negosiasi supplier untuk toko Anda.
          </p>
          <TactileButton
            onClick={handleRunAgent}
            disabled={runningAgent}
            className="px-6 py-3 text-sm mt-1"
          >
            {runningAgent ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{runningAgent ? 'Menganalisis...' : 'Cek & Beri Saran AI'}</span>
          </TactileButton>
        </BentoCard>
      ) : (
        <motion.section
          animate={rejectShake ? { x: [0, -8, 8, -5, 5, 0] } : { x: 0 }}
          transition={{ duration: 0.4 }}
          className="w-full flex flex-col gap-5"
        >
          {/* Obsidian Hero Overview Card — Saran AI Anti-Rugi */}
          <div className="babari-hero-card rounded-[24px] p-6 sm:p-7 text-white relative overflow-hidden">
            <svg
              viewBox="0 0 420 180"
              preserveAspectRatio="xMaxYMid slice"
              aria-hidden="true"
              className="pointer-events-none absolute right-0 top-0 h-full w-1/2 opacity-40"
              fill="none"
            >
              <path
                d="M120 180 C 180 70, 290 120, 420 10 L 420 180 Z"
                fill="url(#approvalHeroWave)"
              />
              <defs>
                <linearGradient id="approvalHeroWave" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#E5E7EB" stopOpacity="0.38" />
                  <stop offset="100%" stopColor="#6B7280" stopOpacity="0.06" />
                </linearGradient>
              </defs>
            </svg>

            <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold border ${
                      isPending
                        ? 'bg-white/12 border-white/22 text-white'
                        : isExecuted
                          ? 'bg-emerald-safe/20 border-emerald-safe/40 text-emerald-bg'
                          : 'bg-coral-danger/20 border-coral-danger/40 text-coral-bg'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isPending
                          ? 'bg-amber-warn babari-live-dot'
                          : isExecuted
                            ? 'bg-emerald-safe'
                            : 'bg-coral-danger'
                      }`}
                    />
                    {isPending
                      ? 'Menunggu Persetujuan Anda'
                      : isExecuted
                        ? 'Selesai Dijalankan'
                        : 'Saran Ditolak'}
                  </span>
                  <Link
                    to="/trace"
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/8 hover:bg-white/16 border border-white/15 text-[11px] font-semibold text-white/85 transition-colors"
                  >
                    <Activity className="w-3 h-3" aria-hidden="true" />
                    <span>Lihat Alasan AI</span>
                  </Link>
                </div>

                <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight mt-1">
                  Saran AI Anti-Rugi
                </h1>
                <p className="text-xs sm:text-sm text-white/75 max-w-xl">
                  {isPending
                    ? 'Harga dikunci di atas titik impas (modal + biaya admin). Geser slider, pilih strategi yang diinginkan, lalu setujui.'
                    : isExecuted
                      ? 'Seluruh strategi yang Anda pilih sudah aktif di Kasir & Menu serta tercatat di Riwayat.'
                      : 'Saran ini telah ditolak dan tidak mengubah harga maupun mengirim pesan.'}
                </p>
              </div>

              {activeApproval && (
                <div className="rounded-[18px] bg-white/10 backdrop-blur-md border border-white/18 px-4 py-3 text-right shrink-0">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-white/65">
                    Dampak Kas Bersih (Live)
                  </span>
                  <span className="text-xl sm:text-2xl font-bold tabular-nums text-white block mt-0.5">
                    +{formatIDR(isPending ? liveNetCashImpact : activeApproval.projected_savings_idr)}
                  </span>
                  <span className="block text-[11px] text-white/65 mt-0.5 tabular-nums">
                    {activeStrategyCount} strategi aktif dipilih
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Interactive Stepper Bar */}
          <div className="babari-bento rounded-[20px] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#12151C]">
                Langkah {stepIndex + 1} dari {steps.length} — {currentStep?.title}
              </span>
              <span className="text-light-outline tabular-nums">{progressPct}%</span>
            </div>

            <div className="w-full h-1.5 rounded-full bg-[#ECEFF3] overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-[#12151C]"
                animate={{ width: `${Math.max(10, progressPct)}%` }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>

            <div
              className="grid gap-2 pt-1"
              style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
            >
              {steps.map((s, idx) => {
                const Icon = s.icon;
                const isActive = idx === stepIndex;
                const isDone = idx < stepIndex;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => goToStep(idx)}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-[14px] border text-left transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#141820] text-white border-[#141820] shadow-sm'
                        : isDone
                          ? 'bg-[#F3F4F6] text-[#12151C] border-[#D8DCE2] hover:bg-[#ECEFF3]'
                          : 'bg-white text-light-on-surface-variant border-[#E6E8EC] hover:border-[#B8C0CC]'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                        isActive
                          ? 'bg-white text-[#141820]'
                          : isDone
                            ? 'bg-emerald-safe text-white'
                            : 'bg-[#ECEFF3] text-[#525866]'
                      }`}
                    >
                      {isDone ? (
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{s.title}</div>
                      <div
                        className={`text-[10.5px] truncate ${
                          isActive ? 'text-white/65' : 'text-light-outline'
                        }`}
                      >
                        {s.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Focused Single-Step Playbook Stage Card */}
          <div className="babari-bento rounded-[24px] p-6 sm:p-8 min-h-[360px] flex flex-col justify-between overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              {/* PLAYBOOK 1: PRICE UPDATES ANTI-RUGI */}
              {currentStep?.id === 'price' && (
                <motion.div
                  key="step-price"
                  initial={{ opacity: 0, x: direction * 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: direction * -20 }}
                  transition={{ duration: 0.2 }}
                  className="flex flex-col gap-5"
                >
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-light-outline">
                      PLAYBOOK 1 — PENYESUAIAN HARGA ANTI-RUGI
                    </span>
                    <h2 className="text-xl font-bold text-[#12151C] mt-0.5">
                      Jaga Margin Produk yang Menipis ({priceUpdates.length} Produk)
                    </h2>
                    <p className="text-xs text-light-on-surface-variant mt-1">
                      Slider harga dikunci di atas <strong>Titik Impas</strong>. Anda bisa mematikan produk tertentu, geser slider, atau klik preset cepat.
                    </p>
                  </div>

                  <div className="flex flex-col gap-4">
                    {priceEvaluations.map((u) => {
                      const isLoss = u.risk === 'LOSS' || u.risk === 'INVALID';
                      const isLow = u.risk === 'LOW';
                      const clampedSlider = Math.min(
                        u.sliderMax,
                        Math.max(u.sliderMin, u.valid ? u.livePrice : u.sliderMin)
                      );
                      const presets = [
                        { label: `Titik Impas (${formatIDR(u.breakEvenPrice)})`, val: u.breakEvenPrice },
                        { label: `Aman ${minMarginPct}% (${formatIDR(u.safeMinPrice)})`, val: u.safeMinPrice },
                        { label: `+10% (${formatIDR(roundTo500(u.currentPrice * 1.1))})`, val: roundTo500(u.currentPrice * 1.1) },
                        { label: `Saran AI (${formatIDR(u.proposed_price)})`, val: u.proposed_price, highlight: true },
                      ];

                      const setPriceVal = (nextVal) => {
                        setConfirmLossOverride(false);
                        setEditedPrices((prev) => ({ ...prev, [u.sku_code]: String(nextVal) }));
                      };

                      return (
                        <div
                          key={u.sku_code}
                          className={`rounded-[20px] border p-5 flex flex-col gap-4 transition-all ${
                            !u.enabled
                              ? 'bg-[#F3F4F6]/70 border-[#E2E6EC] opacity-60'
                              : isLoss
                                ? 'bg-coral-bg/40 border-coral-danger/55'
                                : 'bg-white/90 border-[#E2E6EC]'
                          }`}
                        >
                          {/* Top Row: Toggle + Title + Cash Pill */}
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="flex items-start gap-3">
                              <div className="pt-0.5">
                                <StrategySwitch
                                  checked={u.enabled}
                                  disabled={!isPending}
                                  label={`Aktifkan penyesuaian harga ${u.name}`}
                                  onChange={(val) =>
                                    setEnabledPriceMap((prev) => ({ ...prev, [u.sku_code]: val }))
                                  }
                                />
                              </div>
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-[10.5px] font-semibold px-2 py-0.5 rounded-md bg-[#F3F4F6] border border-[#E2E6EC] text-[#525866]">
                                    {u.sku_code}
                                  </span>
                                  <span className="text-[10.5px] font-semibold text-light-outline">
                                    STOK {u.stock} PCS
                                  </span>
                                </div>
                                <h3 className="text-base font-bold text-[#12151C] mt-0.5">
                                  {u.name}
                                </h3>
                                <p className="text-xs text-light-on-surface-variant tabular-nums mt-0.5">
                                  Harga lama {formatIDR(u.currentPrice)} • Margin awal{' '}
                                  <strong className="text-coral-text">{u.current_margin_pct}%</strong>
                                </p>
                              </div>
                            </div>

                            <span
                              className={`px-3 py-1 rounded-full text-xs font-bold tabular-nums border ${
                                isLoss && u.enabled
                                  ? 'bg-coral-bg text-coral-text border-coral-danger/40'
                                  : 'bg-emerald-bg text-emerald-text border-emerald-safe/30'
                              }`}
                            >
                              {isLoss && u.enabled
                                ? 'RUGI'
                                : `+${formatIDR(u.liveMonthlyLift)} Kas/bln`}
                            </span>
                          </div>

                          {/* Live Margin Zone Strip */}
                          <div
                            role={isLoss ? 'alert' : undefined}
                            className={`rounded-[12px] px-3.5 py-2.5 border flex flex-wrap items-center justify-between gap-2 text-xs ${
                              isLoss
                                ? 'bg-coral-bg border-coral-danger/45 text-coral-text'
                                : isLow
                                  ? 'bg-amber-bg border-amber-warn/45 text-amber-text'
                                  : 'bg-emerald-bg/75 border-emerald-safe/30 text-emerald-text'
                            }`}
                          >
                            <span className="inline-flex items-center gap-2 font-semibold tabular-nums">
                              {isLoss ? (
                                <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                              ) : isLow ? (
                                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                              ) : (
                                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                              )}
                              {u.risk === 'INVALID'
                                ? 'Harga tidak valid (wajib lebih dari Rp 0)'
                                : isLoss
                                  ? `Zona Rugi -${formatIDR(Math.abs(u.marginBersih))}/unit (${u.marginPct}%) — minimal impas ${formatIDR(u.breakEvenPrice)}`
                                  : isLow
                                    ? `Margin Tipis +${formatIDR(u.marginBersih)} (${u.marginPct}%) — batas aman ${minMarginPct}%`
                                    : `Zona Untung Aman +${formatIDR(u.marginBersih)} (${u.marginPct}%)`}
                            </span>

                            <span className="px-2.5 py-0.5 rounded-full bg-white/85 border border-black/8 text-[11px] font-bold tabular-nums">
                              {u.deltaPct >= 0 ? `Naik ${u.deltaPct}%` : `Turun ${Math.abs(u.deltaPct)}%`}
                            </span>
                          </div>

                          {/* Stepper + Input + Anti-Rugi Slider + Presets */}
                          <div className="flex flex-col gap-3">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="text-xs">
                                <label
                                  htmlFor={`price-${u.sku_code}`}
                                  className="font-bold text-[#12151C]"
                                >
                                  Harga Jual Baru (Rp)
                                </label>
                                <span className="text-light-outline ml-2 tabular-nums">
                                  Modal {formatIDR(u.hpp)} • Admin {u.adminFeePct}%
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={!isPending || !u.enabled}
                                  aria-label="Kurangi Rp 500"
                                  onClick={() =>
                                    setPriceVal(Math.max(u.sliderMin, (u.valid ? u.livePrice : u.sliderMin) - 500))
                                  }
                                  className="w-9 h-9 rounded-[10px] border border-[#D4D9E1] bg-white hover:bg-[#F3F4F6] text-[#12151C] flex items-center justify-center cursor-pointer disabled:opacity-45"
                                >
                                  <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <input
                                  id={`price-${u.sku_code}`}
                                  type="number"
                                  min="500"
                                  step="500"
                                  disabled={!isPending || !u.enabled}
                                  value={editedPrices[u.sku_code] ?? u.proposed_price}
                                  onChange={(e) => setPriceVal(e.target.value)}
                                  className={`w-32 h-9 rounded-[10px] border bg-white px-3 text-sm font-bold text-center tabular-nums disabled:opacity-55 ${
                                    isLoss
                                      ? 'border-coral-danger text-coral-text'
                                      : 'border-[#CBD5E1] text-[#12151C]'
                                  }`}
                                />
                                <button
                                  type="button"
                                  disabled={!isPending || !u.enabled}
                                  aria-label="Tambah Rp 500"
                                  onClick={() =>
                                    setPriceVal((u.valid ? u.livePrice : u.sliderMin) + 500)
                                  }
                                  className="w-9 h-9 rounded-[10px] border border-[#D4D9E1] bg-white hover:bg-[#F3F4F6] text-[#12151C] flex items-center justify-center cursor-pointer disabled:opacity-45"
                                >
                                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </div>

                            <div className="flex items-center gap-3">
                              <span className="text-[11px] font-medium text-light-outline whitespace-nowrap tabular-nums">
                                Min {formatIDR(u.sliderMin)}
                              </span>
                              <input
                                type="range"
                                min={u.sliderMin}
                                max={u.sliderMax}
                                step={500}
                                disabled={!isPending || !u.enabled}
                                value={clampedSlider}
                                onChange={(e) => setPriceVal(Number(e.target.value))}
                                aria-label={`Slider harga ${u.name}`}
                                className="w-full accent-[#12151C] cursor-pointer disabled:opacity-45"
                              />
                              <span className="text-[11px] font-medium text-light-outline whitespace-nowrap tabular-nums">
                                Maks {formatIDR(u.sliderMax)}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {presets.map((p) => {
                                const selected = Math.round(u.livePrice) === Math.round(p.val);
                                return (
                                  <button
                                    key={p.label}
                                    type="button"
                                    disabled={!isPending || !u.enabled}
                                    onClick={() => setPriceVal(p.val)}
                                    className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer disabled:opacity-45 tabular-nums ${
                                      p.highlight
                                        ? selected
                                          ? 'bg-emerald-safe text-white border-emerald-safe'
                                          : 'bg-emerald-bg/70 text-emerald-text border-emerald-safe/40 hover:bg-emerald-bg'
                                        : selected
                                          ? 'bg-[#12151C] text-white border-[#12151C]'
                                          : 'bg-white text-[#374151] border-[#DCE1E8] hover:bg-[#F3F4F6]'
                                    }`}
                                  >
                                    {p.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {/* PLAYBOOK 2: BUNDLING ANTI-RUGI (Matches Patir Screenshot 3) */}
              {currentStep?.id === 'bundle' && bundle && bundleEvaluation && (
                <motion.div
                  key="step-bundle"
                  initial={{ opacity: 0, x: direction * 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: direction * -20 }}
                  transition={{ duration: 0.2 }}
                  className="flex flex-col gap-5"
                >
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-light-outline">
                      PLAYBOOK 2 — PENCAIR MODAL MACET
                    </span>
                    <h2 className="text-xl font-bold text-[#12151C] mt-0.5">
                      Paket Bundling &amp; Tebus Murah Anti-Rugi
                    </h2>
                    <p className="text-xs text-light-on-surface-variant mt-1">
                      Produk yang sudah di-bundle otomatis masuk ke <strong>Kasir &amp; Pembayaran</strong>. Harga promo dikunci antara <strong>Titik Impas</strong> dan <strong>Harga Normal -5%</strong>.
                    </p>
                  </div>

                  {(() => {
                    const be = bundleEvaluation;
                    const isLoss = be.risk === 'LOSS' || be.risk === 'INVALID';
                    const isLow = be.risk === 'LOW';
                    const clampedSlider = Math.min(
                      be.sliderMax,
                      Math.max(be.sliderMin, be.valid ? be.livePrice : be.sliderMin)
                    );
                    const setBundleVal = (nextVal) => {
                      setConfirmLossOverride(false);
                      setEditedBundlePrice(String(nextVal));
                    };
                    const p10 = Math.max(be.sliderMin, roundTo500(be.normalTotal * 0.9));
                    const p15 = Math.max(be.sliderMin, roundTo500(be.normalTotal * 0.85));
                    const p20 = Math.max(be.sliderMin, roundTo500(be.normalTotal * 0.8));
                    const presets = [
                      { label: `-10% (${formatIDR(p10)})`, val: p10 },
                      { label: `-15% (${formatIDR(p15)})`, val: p15 },
                      { label: `-20% (${formatIDR(p20)})`, val: p20 },
                      { label: `Titik Impas (${formatIDR(be.breakEvenPrice)})`, val: be.breakEvenPrice },
                      { label: `Saran AI (${formatIDR(bundle.bundle_price)})`, val: bundle.bundle_price, highlight: true },
                    ];

                    return (
                      <div
                        className={`rounded-[20px] border p-5 flex flex-col gap-4 transition-all ${
                          !bundleEnabled
                            ? 'bg-[#F3F4F6]/70 border-[#E2E6EC] opacity-60'
                            : isLoss
                              ? 'bg-coral-bg/40 border-coral-danger/55'
                              : 'bg-white/90 border-[#E2E6EC]'
                        }`}
                      >
                        {/* Top Row: Switch + Title + Live Cash Unlock */}
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <div className="pt-1">
                              <StrategySwitch
                                checked={bundleEnabled}
                                disabled={!isPending}
                                label="Aktifkan paket bundling anti-rugi"
                                onChange={(val) => {
                                  setConfirmLossOverride(false);
                                  setBundleEnabled(val);
                                }}
                              />
                            </div>
                            <div>
                              <span className="text-[10.5px] font-bold uppercase tracking-wider text-light-outline block">
                                PAKET BUNDLING • {be.availPairs} PAKET TERSEDIA
                              </span>
                              <h3 className="text-base sm:text-lg font-bold text-[#12151C] mt-0.5">
                                {bundle.primary_name} + {bundle.deadstock_name}
                              </h3>
                              <p className="text-xs text-light-on-surface-variant tabular-nums mt-0.5">
                                Harga normal gabungan {formatIDR(be.normalTotal)} • Macet {be.daysUnsold} hari
                              </p>
                            </div>
                          </div>

                          <span
                            className={`px-3 py-1 rounded-full text-xs font-bold tabular-nums border ${
                              isLoss && bundleEnabled
                                ? 'bg-coral-bg text-coral-text border-coral-danger/40'
                                : 'bg-emerald-bg text-emerald-text border-emerald-safe/30'
                            }`}
                          >
                            {isLoss && bundleEnabled
                              ? 'RUGI'
                              : `+${formatIDR(be.liveCashUnlock)} Kas Cair`}
                          </span>
                        </div>

                        {/* Zona Untung Aman Strip */}
                        <div
                          role={isLoss ? 'alert' : undefined}
                          className={`rounded-[12px] px-3.5 py-2.5 border flex flex-wrap items-center justify-between gap-2 text-xs ${
                            isLoss
                              ? 'bg-coral-bg border-coral-danger/45 text-coral-text'
                              : isLow
                                ? 'bg-amber-bg border-amber-warn/45 text-amber-text'
                                : 'bg-emerald-bg/75 border-emerald-safe/30 text-emerald-text'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2 font-semibold tabular-nums">
                            {isLoss ? (
                              <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                            ) : isLow ? (
                              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                            ) : (
                              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                            )}
                            {be.risk === 'INVALID'
                              ? 'Harga paket harus lebih besar dari Rp 0'
                              : isLoss
                                ? `Zona Rugi -${formatIDR(Math.abs(be.marginBersih))}/paket (${be.marginPct}%) — minimal impas ${formatIDR(be.breakEvenPrice)}`
                                : isLow
                                  ? `Margin Paket Tipis +${formatIDR(be.marginBersih)} (${be.marginPct}%)`
                                  : `Zona Untung Aman +${formatIDR(be.marginBersih)} (${be.marginPct}%)`}
                          </span>

                          <span className="px-2.5 py-0.5 rounded-full bg-white/85 border border-black/8 text-[11px] font-bold tabular-nums">
                            {be.discountPct >= 0
                              ? `Hemat ${be.discountPct.toFixed(1)}%`
                              : `+${Math.abs(be.discountPct).toFixed(1)}%`}
                          </span>
                        </div>

                        {/* Stepper + Numeric Input */}
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="text-xs">
                            <label
                              htmlFor="bundle-price-input"
                              className="font-bold text-[#12151C]"
                            >
                              Harga Paket Promo (Rp)
                            </label>
                            <span className="text-light-outline ml-2 tabular-nums">
                              Modal {formatIDR(be.combinedHpp)} • Admin {be.avgAdmin}%
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={!isPending || !bundleEnabled}
                              aria-label="Kurangi Rp 500"
                              onClick={() =>
                                setBundleVal(Math.max(be.sliderMin, (be.valid ? be.livePrice : be.sliderMin) - 500))
                              }
                              className="w-9 h-9 rounded-[10px] border border-[#D4D9E1] bg-white hover:bg-[#F3F4F6] text-[#12151C] flex items-center justify-center cursor-pointer disabled:opacity-45"
                            >
                              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <input
                              id="bundle-price-input"
                              type="number"
                              min="500"
                              step="500"
                              disabled={!isPending || !bundleEnabled}
                              value={editedBundlePrice}
                              onChange={(e) => setBundleVal(e.target.value)}
                              className={`w-32 h-9 rounded-[10px] border bg-white px-3 text-sm font-bold text-center tabular-nums disabled:opacity-55 ${
                                isLoss
                                  ? 'border-coral-danger text-coral-text'
                                  : 'border-[#CBD5E1] text-[#12151C]'
                              }`}
                            />
                            <button
                              type="button"
                              disabled={!isPending || !bundleEnabled}
                              aria-label="Tambah Rp 500"
                              onClick={() =>
                                setBundleVal(Math.min(be.sliderMax, (be.valid ? be.livePrice : be.sliderMin) + 500))
                              }
                              className="w-9 h-9 rounded-[10px] border border-[#D4D9E1] bg-white hover:bg-[#F3F4F6] text-[#12151C] flex items-center justify-center cursor-pointer disabled:opacity-45"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {/* Range Slider Locked Between Break-Even and Normal -5% */}
                        <div className="flex items-center gap-3">
                          <span className="text-[11px] font-medium text-light-outline whitespace-nowrap tabular-nums">
                            Min {formatIDR(be.sliderMin)}
                          </span>
                          <input
                            type="range"
                            min={be.sliderMin}
                            max={be.sliderMax}
                            step={500}
                            disabled={!isPending || !bundleEnabled}
                            value={clampedSlider}
                            onChange={(e) => setBundleVal(Number(e.target.value))}
                            aria-label="Slider harga paket bundling"
                            className="w-full accent-[#12151C] cursor-pointer disabled:opacity-45"
                          />
                          <span className="text-[11px] font-medium text-light-outline whitespace-nowrap tabular-nums">
                            Maks {formatIDR(be.sliderMax)}
                          </span>
                        </div>

                        {/* 5 Quick Preset Pills */}
                        <div className="flex flex-wrap items-center gap-2">
                          {presets.map((p) => {
                            const selected = Math.round(be.livePrice) === Math.round(p.val);
                            return (
                              <button
                                key={p.label}
                                type="button"
                                disabled={!isPending || !bundleEnabled}
                                onClick={() => setBundleVal(p.val)}
                                className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer disabled:opacity-45 tabular-nums ${
                                  p.highlight
                                    ? selected
                                      ? 'bg-emerald-safe text-white border-emerald-safe'
                                      : 'bg-emerald-bg/70 text-emerald-text border-emerald-safe/40 hover:bg-emerald-bg'
                                    : selected
                                      ? 'bg-[#12151C] text-white border-[#12151C]'
                                      : 'bg-white text-[#374151] border-[#DCE1E8] hover:bg-[#F3F4F6]'
                                }`}
                              >
                                {p.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}
                </motion.div>
              )}

              {/* PLAYBOOK 3: SUPPLIER & RESTOCK TELEGRAM (Matches Patir Screenshot 2) */}
              {currentStep?.id === 'rfq' && (
                <motion.div
                  key="step-rfq"
                  initial={{ opacity: 0, x: direction * 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: direction * -20 }}
                  transition={{ duration: 0.2 }}
                  className="flex flex-col gap-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="pt-1.5">
                        <StrategySwitch
                          checked={rfqEnabled}
                          disabled={!isPending}
                          label="Aktifkan pengiriman draf Telegram ke supplier"
                          onChange={setRfqEnabled}
                        />
                      </div>
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-light-outline">
                          PLAYBOOK 3 — AKSI SUPPLIER &amp; STOK
                        </span>
                        <h2 className="text-xl font-bold text-[#12151C] mt-0.5">
                          Restock Prioritas &amp; Draf Telegram
                        </h2>
                      </div>
                    </div>

                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#141820] text-white font-mono text-[11px]">
                      <Send className="w-3 h-3" aria-hidden="true" />
                      @babari_agent_bot
                    </span>
                  </div>

                  {/* Telegram Preview Bubble Frame */}
                  <div
                    className={`rounded-[20px] border border-[#DDE1E7] overflow-hidden bg-[#F7F8FA] transition-opacity ${
                      rfqEnabled ? 'opacity-100' : 'opacity-55'
                    }`}
                  >
                    <div className="bg-[#141820] text-white px-4 py-2.5 flex items-center justify-between text-xs">
                      <span className="font-semibold">
                        Pratinjau Pesan Telegram ({rfqEnabled ? 'Akan Dikirim' : 'Dinonaktifkan'})
                      </span>
                      <span className="text-white/60 tabular-nums">
                        {editedRfq.length} karakter
                      </span>
                    </div>
                    <div className="p-4">
                      <textarea
                        rows={7}
                        disabled={!isPending || !rfqEnabled}
                        aria-label="Draf pesan negosiasi supplier"
                        value={editedRfq}
                        onChange={(e) => setEditedRfq(e.target.value)}
                        className="w-full rounded-[14px] bg-white border border-[#DDE1E7] p-4 text-sm text-[#12151C] leading-relaxed disabled:opacity-65 resize-y"
                      />
                    </div>
                  </div>
                </motion.div>
              )}

              {/* FINAL STEP: KONFIRMASI JUJUR & REAL-TIME (Matches Patir Screenshot 1 + Anti-Loss Lock) */}
              {currentStep?.id === 'review' && (
                <motion.div
                  key="step-review"
                  initial={{ opacity: 0, x: direction * 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: direction * -20 }}
                  transition={{ duration: 0.2 }}
                  className="flex flex-col gap-5"
                >
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-light-outline">
                      KONFIRMASI JUJUR &amp; REAL-TIME
                    </span>
                    <h2 className="text-xl font-bold text-[#12151C] mt-0.5">
                      Ringkasan Tepat Sebelum Dijalankan
                    </h2>
                    <p className="text-xs text-light-on-surface-variant mt-1">
                      Seluruh angka di bawah adalah perhitungan live sebenarnya (bukan estimasi statis).
                    </p>
                  </div>

                  {/* Critical Guardrail Warning if user manually typed a loss-making price */}
                  {isPending && hasLossRisk && (
                    <div
                      role="alert"
                      className="rounded-[18px] bg-coral-bg border-2 border-coral-danger/60 p-4 sm:p-5 flex flex-col gap-3 text-coral-text"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-coral-danger" aria-hidden="true" />
                          <div>
                            <h3 className="text-sm font-bold text-coral-text">
                              Peringatan Guardrail: Ada Harga di Bawah Titik Impas (RUGI)!
                            </h3>
                            <p className="text-xs text-coral-text/90 mt-0.5">
                              Harga yang diketik manual berada di bawah modal + admin sehingga toko tidak mendapat untung:
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={restoreAllRecommended}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#12151C] hover:bg-[#1F2937] text-white text-xs font-semibold shrink-0 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Perbaiki ke Saran Aman AI</span>
                        </button>
                      </div>

                      <ul className="flex flex-col gap-1.5 pl-7 text-xs list-disc tabular-nums">
                        {lossItems.map((item) => (
                          <li key={item.key}>
                            <strong>{item.name}</strong>:{' '}
                            {item.isInvalid ? (
                              <>harga tidak valid (wajib &gt; Rp 0)</>
                            ) : (
                              <>
                                dipasang <strong>{formatIDR(item.price)}</strong> →{' '}
                                <strong>rugi {formatIDR(Math.abs(item.marginBersih))}/unit ({item.marginPct}%)</strong>{' '}
                                (impas minimal {formatIDR(item.breakEvenPrice)})
                              </>
                            )}
                          </li>
                        ))}
                      </ul>

                      {!hasInvalidPrice && (
                        <label className="mt-1 flex items-start gap-2.5 rounded-[12px] bg-white/85 border border-coral-danger/35 p-3 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={confirmLossOverride}
                            onChange={(e) => setConfirmLossOverride(e.target.checked)}
                            className="mt-0.5 w-4 h-4 accent-[#DC2626] cursor-pointer shrink-0"
                          />
                          <span className="text-xs font-semibold text-[#12151C]">
                            Saya sadar harga ini membuat toko rugi / tanpa untung, dan tetap ingin menjalankannya.
                          </span>
                        </label>
                      )}
                    </div>
                  )}

                  {isPending && !hasLossRisk && lowMarginItems.length > 0 && (
                    <div
                      role="alert"
                      className="rounded-[16px] bg-amber-bg border border-amber-warn/50 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-text"
                    >
                      <span className="inline-flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>
                          <strong>Catatan:</strong> {lowMarginItems.length} item di bawah target margin {minMarginPct}% (
                          {lowMarginItems.map((i) => `${i.name} ${i.marginPct}%`).join(', ')}).
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={restoreAllRecommended}
                        className="px-3 py-1 rounded-full bg-white border border-amber-warn/50 font-semibold text-[11px] cursor-pointer"
                      >
                        Pakai Saran AI
                      </button>
                    </div>
                  )}

                  {activeStrategyCount === 0 ? (
                    <div className="rounded-[16px] bg-[#F7F8FA] border border-[#E6E8EC] p-6 text-center text-xs text-light-on-surface-variant">
                      Semua strategi sedang dimatikan. Aktifkan minimal satu strategi di langkah sebelumnya untuk menjalankan aksi.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {/* Active Price Updates Summary */}
                      {activePriceEvals.map((ev) => (
                        <div
                          key={ev.sku_code}
                          className={`rounded-[16px] border p-4 flex items-center justify-between gap-3 ${
                            ev.risk === 'LOSS' || ev.risk === 'INVALID'
                              ? 'bg-coral-bg/35 border-coral-danger/45'
                              : 'bg-[#F7F8FA] border-[#E6E8EC]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Tag className="w-4 h-4 text-[#12151C] shrink-0" aria-hidden="true" />
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-[#12151C] truncate">
                                Penyesuaian Harga: {ev.name} ({ev.sku_code})
                              </div>
                              <div className="text-xs text-light-on-surface-variant tabular-nums">
                                Harga {formatIDR(ev.livePrice)} (dari {formatIDR(ev.currentPrice)}) •{' '}
                                <strong
                                  className={
                                    ev.risk === 'LOSS' || ev.risk === 'INVALID'
                                      ? 'text-coral-text'
                                      : 'text-emerald-text'
                                  }
                                >
                                  {ev.risk === 'LOSS' || ev.risk === 'INVALID'
                                    ? `rugi -${formatIDR(Math.abs(ev.marginBersih))} (${ev.marginPct}%)`
                                    : `untung +${formatIDR(ev.marginBersih)} (${ev.marginPct}%)`}
                                </strong>{' '}
                                • kas +{formatIDR(ev.liveMonthlyLift)}/bln
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => goToStep(0)}
                            className="text-xs font-semibold text-[#374151] hover:underline cursor-pointer shrink-0"
                          >
                            Ubah
                          </button>
                        </div>
                      ))}

                      {/* Active Bundle Promo Summary */}
                      {bundle && bundleEnabled && bundleEvaluation && (
                        <div
                          className={`rounded-[16px] border p-4 flex items-center justify-between gap-3 ${
                            bundleEvaluation.risk === 'LOSS' || bundleEvaluation.risk === 'INVALID'
                              ? 'bg-coral-bg/35 border-coral-danger/45'
                              : 'bg-[#F7F8FA] border-[#E6E8EC]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Gift className="w-4 h-4 text-[#12151C] shrink-0" aria-hidden="true" />
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-[#12151C] truncate">
                                Paket Promo: {bundle.primary_name} + {bundle.deadstock_name}
                              </div>
                              <div className="text-xs text-light-on-surface-variant tabular-nums">
                                Harga {formatIDR(bundleEvaluation.livePrice)} (hemat{' '}
                                {bundleEvaluation.discountPct.toFixed(1)}%) •{' '}
                                <strong
                                  className={
                                    bundleEvaluation.risk === 'LOSS' || bundleEvaluation.risk === 'INVALID'
                                      ? 'text-coral-text'
                                      : 'text-emerald-text'
                                  }
                                >
                                  {bundleEvaluation.risk === 'LOSS' || bundleEvaluation.risk === 'INVALID'
                                    ? `rugi -${formatIDR(Math.abs(bundleEvaluation.marginBersih))}`
                                    : `untung +${formatIDR(bundleEvaluation.marginBersih)} (${bundleEvaluation.marginPct}%)`}
                                </strong>{' '}
                                • kas +{formatIDR(bundleEvaluation.liveCashUnlock)} • masuk ke Kasir POS
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              goToStep(steps.findIndex((s) => s.id === 'bundle'))
                            }
                            className="text-xs font-semibold text-[#374151] hover:underline cursor-pointer shrink-0"
                          >
                            Ubah
                          </button>
                        </div>
                      )}

                      {/* Active Telegram RFQ Summary */}
                      {hasRfq && rfqEnabled && (
                        <div className="rounded-[16px] bg-[#F7F8FA] border border-[#E6E8EC] p-4 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <Send className="w-4 h-4 text-[#12151C] shrink-0" aria-hidden="true" />
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-[#12151C]">
                                Pesan Supplier via Telegram
                              </div>
                              <div className="text-xs text-light-on-surface-variant line-clamp-1">
                                {editedRfq.split('\n').find((l) => l.trim()) ||
                                  'Draf pesan siap dikirim lewat @babari_agent_bot'}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              goToStep(steps.findIndex((s) => s.id === 'rfq'))
                            }
                            className="text-xs font-semibold text-[#374151] hover:underline cursor-pointer shrink-0"
                          >
                            Ubah
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Step Navigation & Decision Footer */}
            <footer className="mt-8 pt-5 border-t border-[#ECEFF3] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {!isFirstStep && (
                  <button
                    type="button"
                    onClick={() => goToStep(stepIndex - 1)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#F3F4F6] hover:bg-[#E5E8EC] border border-[#DDE1E7] text-xs font-semibold text-[#12151C] cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Sebelumnya</span>
                  </button>
                )}

                {isLastStep && isPending && (
                  <TactileButton
                    variant="danger"
                    onClick={handleReject}
                    disabled={rejecting || approving}
                    className="px-5 py-2.5 text-xs"
                  >
                    <XCircle className="w-4 h-4" aria-hidden="true" />
                    <span>{rejecting ? 'Menolak...' : 'Tolak Saran'}</span>
                  </TactileButton>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isPending && (
                  <TactileButton
                    variant="secondary"
                    onClick={handleSaveEdit}
                    disabled={savingEdit || approving}
                    className="px-4 py-2.5 text-xs border-[#D4D9E1]"
                  >
                    <span>{savingEdit ? 'Menyimpan...' : 'Simpan Draf'}</span>
                  </TactileButton>
                )}

                {!isLastStep ? (
                  <TactileButton
                    variant="primary"
                    onClick={() => goToStep(stepIndex + 1)}
                    className="px-6 py-2.5 text-xs"
                  >
                    <span>Lanjut: {steps[stepIndex + 1]?.title}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </TactileButton>
                ) : (
                  <TactileButton
                    variant="approve"
                    onClick={handleApprove}
                    disabled={
                      !isPending ||
                      approving ||
                      rejecting ||
                      activeStrategyCount === 0 ||
                      hasInvalidPrice ||
                      (hasLossRisk && !confirmLossOverride)
                    }
                    confirmFlash={approveBurst}
                    className="px-7 py-2.5 text-xs"
                  >
                    {approving ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : approveBurst || isExecuted ? (
                      <motion.span
                        initial={{ scale: 0.4, rotate: -20 }}
                        animate={{ scale: 1.15, rotate: 0 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 18 }}
                        className="inline-flex"
                      >
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      </motion.span>
                    ) : (
                      <Check className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>
                      {approving
                        ? 'Menjalankan...'
                        : isExecuted
                          ? 'Sudah Disetujui ✓'
                          : 'Setujui & Jalankan'}
                    </span>
                  </TactileButton>
                )}
              </div>
            </footer>
          </div>
        </motion.section>
      )}
    </AppShell>
  );
}
