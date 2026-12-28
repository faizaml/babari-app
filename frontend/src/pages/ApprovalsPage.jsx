import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Gift,
  Loader2,
  MessageSquareText,
  Send,
  ShieldCheck,
  Sparkles,
  Tag,
  XCircle,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import { BentoCard, TactileButton, useToast } from '../components/MotionPrimitives';
import { useAutoPolling } from '../hooks/useAutoPolling';
import { agentApi, approvalsApi, formatIDR } from '../services/api';

export default function ApprovalsPage() {
  const { showToast } = useToast();
  const syncedKeyRef = useRef('');

  const [approvals, setApprovals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editedPrices, setEditedPrices] = useState({});
  const [editedBundlePrice, setEditedBundlePrice] = useState('');
  const [editedRfq, setEditedRfq] = useState('');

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
        const list = await approvalsApi.list();
        setApprovals(list || []);
        const target =
          list.find((a) => a.status === 'PENDING_APPROVAL') || list[0] || null;
        if (target) {
          const nextKey = `${target.id}:${target.status}`;
          if (forceSyncForm || syncedKeyRef.current !== nextKey) {
            syncedKeyRef.current = nextKey;
            const priceMap = {};
            (target.proposed_changes?.price_updates || []).forEach((u) => {
              priceMap[u.sku_code] = String(u.proposed_price);
            });
            setEditedPrices(priceMap);
            const firstBundle = target.proposed_changes?.bundle_promotions?.[0];
            setEditedBundlePrice(
              firstBundle ? String(firstBundle.bundle_price) : ''
            );
            setEditedRfq(target.rfq_message || '');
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

  // Build ONLY non-empty, meaningful steps (never render an empty "0 SKU" card!)
  const steps = useMemo(() => {
    const list = [];
    if (priceUpdates.length > 0) {
      list.push({
        id: 'price',
        title: 'Ubah Harga',
        subtitle: `${priceUpdates.length} produk`,
        icon: Tag,
      });
    }
    if (bundle) {
      list.push({
        id: 'bundle',
        title: 'Paket Promo',
        subtitle: 'Urai stok lama',
        icon: Gift,
      });
    }
    if (hasRfq) {
      list.push({
        id: 'rfq',
        title: 'Pesan Supplier',
        subtitle: 'Draf Telegram',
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
  }, [priceUpdates.length, bundle, hasRfq]);

  // Clamp step index safely if steps shrink/grow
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

  const buildEditPayload = () => {
    const updates = Object.entries(editedPrices)
      .filter(([, v]) => Number(v) > 0)
      .map(([sku_code, val]) => ({
        sku_code,
        proposed_price: Number(val),
      }));
    return {
      price_updates: updates.length ? updates : undefined,
      bundle_price: editedBundlePrice ? Number(editedBundlePrice) : undefined,
      rfq_message: editedRfq.trim() || undefined,
    };
  };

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
    setApproving(true);
    try {
      const res = await approvalsApi.approve(activeApproval.id, buildEditPayload());
      setApproveBurst(true);
      setTimeout(() => setApproveBurst(false), 1200);
      const tgOk = res.telegram_result?.ok;
      showToast(
        tgOk
          ? 'Disetujui! Menu diperbarui & pesan nego terkirim ke Telegram'
          : 'Disetujui! Perubahan menu & Riwayat diperbarui',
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
        reason: 'Ditolak pemilik dari halaman Saran AI',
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
      showToast('Saran baru siap ditinjau langkah demi langkah', 'success');
      await loadApprovals({ forceSyncForm: true });
    } catch (err) {
      showToast(err.message || 'Gagal menjalankan analisis AI', 'error');
    } finally {
      setRunningAgent(false);
    }
  };

  const progressPct =
    steps.length > 1 ? Math.round((stepIndex / (steps.length - 1)) * 100) : 100;

  // Estimate original combined price for bundle quick-discount buttons
  const bundleBasePrice = bundle
    ? Math.round(
        Number(bundle.bundle_price) / Math.max(0.2, 1 - Number(bundle.discount_pct || 0) / 100)
      )
    : 0;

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
            Jalankan pengecekan AI agar babari menganalisis keuntungan produk, stok jarang laku, dan menyusun draf negosiasi supplier untuk Anda.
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
          {/* Obsidian Hero Overview Card — gives depth & clear hierarchy */}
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
                  Tinjau Saran AI Langkah demi Langkah
                </h1>
                <p className="text-xs sm:text-sm text-white/70 max-w-xl">
                  {isPending
                    ? 'Tidak ada perubahan yang langsung berjalan. Anda bisa cek & ubah tiap bagian sebelum menyetujui di langkah terakhir.'
                    : isExecuted
                      ? 'Seluruh saran yang Anda setujui sudah diterapkan ke menu dan tercatat di Riwayat.'
                      : 'Saran ini telah ditolak dan tidak mengubah harga maupun mengirim pesan.'}
                </p>
              </div>

              {activeApproval && (
                <div className="rounded-[18px] bg-white/10 backdrop-blur-md border border-white/18 px-4 py-3 text-right shrink-0">
                  <span className="block text-[10.5px] uppercase tracking-wider text-white/65">
                    Potensi Tambahan Kas
                  </span>
                  <span className="text-xl sm:text-2xl font-bold tabular-nums text-white">
                    +{formatIDR(activeApproval.projected_savings_idr)}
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
                animate={{ width: `${Math.max(12, progressPct)}%` }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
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

          {/* Focused Single-Step Stage Card */}
          <div className="babari-bento rounded-[24px] p-6 sm:p-8 min-h-[340px] flex flex-col justify-between overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              {/* STEP: PRICE UPDATES */}
              {currentStep?.id === 'price' && (
                <motion.div
                  key="step-price"
                  initial={{ opacity: 0, x: direction * 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: direction * -24 }}
                  transition={{ duration: 0.22 }}
                  className="flex flex-col gap-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-light-outline">
                        Penyesuaian Harga Jual
                      </span>
                      <h2 className="text-xl font-bold text-[#12151C] mt-0.5">
                        Produk yang Untungnya Menipis ({priceUpdates.length} Produk)
                      </h2>
                      <p className="text-xs text-light-on-surface-variant mt-1">
                        Anda bisa langsung mengubah angka harga jual di kanan sesuai keinginan sebelum lanjut.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-3">
                    {priceUpdates.map((u) => (
                      <div
                        key={u.sku_code}
                        className="rounded-[18px] bg-[#F7F8FA] border border-[#E6E8EC] p-4 flex flex-wrap items-center justify-between gap-4"
                      >
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-white border border-[#E2E6EC] text-[#525866]">
                              {u.sku_code}
                            </span>
                            <span className="text-sm font-bold text-[#12151C]">
                              {u.name}
                            </span>
                          </div>
                          <span className="text-xs text-light-on-surface-variant tabular-nums">
                            Untung bersih:{' '}
                            <strong className="text-coral-text">{u.current_margin_pct}%</strong>{' '}
                            → proyeksi{' '}
                            <strong className="text-emerald-text">{u.projected_margin_pct}%</strong>
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <span className="block text-[10px] text-light-outline">Harga Lama</span>
                            <span className="text-xs text-light-on-surface-variant line-through tabular-nums">
                              {formatIDR(u.current_price)}
                            </span>
                          </div>
                          <ArrowRight className="w-4 h-4 text-light-outline" aria-hidden="true" />
                          <div>
                            <label
                              htmlFor={`price-${u.sku_code}`}
                              className="block text-[10px] font-semibold text-[#374151] mb-0.5"
                            >
                              Harga Baru (Rp)
                            </label>
                            <input
                              id={`price-${u.sku_code}`}
                              type="number"
                              min="1000"
                              step="500"
                              disabled={!isPending}
                              value={editedPrices[u.sku_code] ?? u.proposed_price}
                              onChange={(e) =>
                                setEditedPrices((prev) => ({
                                  ...prev,
                                  [u.sku_code]: e.target.value,
                                }))
                              }
                              className="w-36 h-[40px] rounded-[11px] border border-[#CBD5E1] bg-white px-3 text-sm font-bold text-[#12151C] tabular-nums disabled:opacity-65"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* STEP: BUNDLE PROMO */}
              {currentStep?.id === 'bundle' && bundle && (
                <motion.div
                  key="step-bundle"
                  initial={{ opacity: 0, x: direction * 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: direction * -24 }}
                  transition={{ duration: 0.22 }}
                  className="flex flex-col gap-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-light-outline">
                        Strategi Urai Stok Jarang Laku
                      </span>
                      <h2 className="text-xl font-bold text-[#12151C] mt-0.5">
                        Buat Paket Promo Bundling
                      </h2>
                      <p className="text-xs text-light-on-surface-variant mt-1">
                        Pasangkan produk paling laris dengan stok yang jarang laku ({bundle.deadstock_stock} pcs) agar cepat jadi uang tunai.
                      </p>
                    </div>
                    <span className="px-3.5 py-1.5 rounded-full bg-emerald-bg text-emerald-text border border-emerald-safe/30 text-xs font-bold tabular-nums">
                      +{formatIDR(bundle.cashflow_unlock_idr)} Potensi Kas Cair
                    </span>
                  </div>

                  {/* Visual Pairing Equation Card */}
                  <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-center">
                    <div className="md:col-span-5 rounded-[18px] bg-[#F7F8FA] border border-[#E6E8EC] p-4 flex flex-col gap-1">
                      <span className="text-[10.5px] font-semibold uppercase tracking-wider text-emerald-text">
                        Produk Laris
                      </span>
                      <span className="text-base font-bold text-[#12151C]">
                        {bundle.primary_name}
                      </span>
                      <span className="text-xs text-light-outline">Penarik minat pembeli</span>
                    </div>

                    <div className="md:col-span-1 flex items-center justify-center">
                      <span className="w-9 h-9 rounded-full bg-[#141820] text-white font-bold text-lg flex items-center justify-center shadow-sm">
                        +
                      </span>
                    </div>

                    <div className="md:col-span-5 rounded-[18px] bg-amber-bg/60 border border-amber-warn/35 p-4 flex flex-col gap-1">
                      <span className="text-[10.5px] font-semibold uppercase tracking-wider text-amber-text">
                        Stok Jarang Laku ({bundle.deadstock_stock} pcs)
                      </span>
                      <span className="text-base font-bold text-[#12151C]">
                        {bundle.deadstock_name}
                      </span>
                      <span className="text-xs text-amber-text/80">
                        Diskon paket ~{bundle.discount_pct}%
                      </span>
                    </div>
                  </div>

                  {/* Interactive Bundle Price Editor */}
                  <div className="rounded-[18px] bg-[#F3F4F6] border border-[#E2E6EC] p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <label
                        htmlFor="bundle-price-input"
                        className="block text-sm font-bold text-[#12151C]"
                      >
                        Harga Jual Paket Promo (Rp)
                      </label>
                      <span className="text-xs text-light-on-surface-variant">
                        Ubah harga paket atau pilih preset diskon cepat di samping.
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {isPending && bundleBasePrice > 0 && (
                        <div className="flex items-center gap-1.5">
                          {[10, 15, 20].map((disc) => {
                            const presetVal =
                              Math.round((bundleBasePrice * (1 - disc / 100)) / 1000) * 1000;
                            return (
                              <button
                                key={disc}
                                type="button"
                                onClick={() => setEditedBundlePrice(String(presetVal))}
                                className="px-2.5 py-1.5 rounded-full bg-white hover:bg-[#ECEFF3] border border-[#D4D9E1] text-[11px] font-semibold text-[#374151] cursor-pointer"
                              >
                                -{disc}%
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <input
                        id="bundle-price-input"
                        type="number"
                        min="1000"
                        step="1000"
                        disabled={!isPending}
                        value={editedBundlePrice}
                        onChange={(e) => setEditedBundlePrice(e.target.value)}
                        className="w-40 h-[44px] rounded-[12px] border border-[#CBD5E1] bg-white px-3.5 text-base font-bold text-[#12151C] tabular-nums disabled:opacity-65"
                      />
                    </div>
                  </div>
                </motion.div>
              )}

              {/* STEP: TELEGRAM SUPPLIER MESSAGE */}
              {currentStep?.id === 'rfq' && (
                <motion.div
                  key="step-rfq"
                  initial={{ opacity: 0, x: direction * 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: direction * -24 }}
                  transition={{ duration: 0.22 }}
                  className="flex flex-col gap-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-light-outline">
                        Negosiasi Harga Bahan
                      </span>
                      <h2 className="text-xl font-bold text-[#12151C] mt-0.5">
                        Draf Pesan ke Supplier (Telegram)
                      </h2>
                      <p className="text-xs text-light-on-surface-variant mt-1">
                        Anda bebas mengedit isi pesan ini. Pesan baru akan dikirim lewat bot setelah Anda klik <strong>Setujui &amp; Jalankan</strong>.
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#141820] text-white font-mono text-[11px]">
                      <Send className="w-3 h-3" aria-hidden="true" />
                      @babari_agent_bot
                    </span>
                  </div>

                  {/* Telegram Preview Bubble Frame */}
                  <div className="rounded-[20px] border border-[#DDE1E7] overflow-hidden bg-[#F7F8FA]">
                    <div className="bg-[#141820] text-white px-4 py-2.5 flex items-center justify-between text-xs">
                      <span className="font-semibold">Pratinjau Pesan Telegram</span>
                      <span className="text-white/60 tabular-nums">
                        {editedRfq.length} karakter
                      </span>
                    </div>
                    <div className="p-4">
                      <textarea
                        rows={8}
                        disabled={!isPending}
                        aria-label="Draf pesan negosiasi supplier"
                        value={editedRfq}
                        onChange={(e) => setEditedRfq(e.target.value)}
                        className="w-full rounded-[14px] bg-white border border-[#DDE1E7] p-4 text-sm text-[#12151C] leading-relaxed disabled:opacity-75 resize-y"
                      />
                    </div>
                  </div>
                </motion.div>
              )}

              {/* STEP: FINAL REVIEW & CONFIRM */}
              {currentStep?.id === 'review' && (
                <motion.div
                  key="step-review"
                  initial={{ opacity: 0, x: direction * 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: direction * -24 }}
                  transition={{ duration: 0.22 }}
                  className="flex flex-col gap-5"
                >
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-light-outline">
                      Langkah Terakhir
                    </span>
                    <h2 className="text-xl font-bold text-[#12151C] mt-0.5">
                      Ringkasan Aksi yang Akan Dijalankan
                    </h2>
                    <p className="text-xs text-light-on-surface-variant mt-1">
                      Pastikan semuanya sudah sesuai sebelum Anda menekan tombol persetujuan.
                    </p>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    <div className="rounded-[16px] bg-[#F7F8FA] border border-[#E6E8EC] p-4 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <CheckCircle2 className="w-5 h-5 text-emerald-safe shrink-0" aria-hidden="true" />
                        <div>
                          <div className="text-sm font-bold text-[#12151C]">
                            Harga Jual Produk
                          </div>
                          <div className="text-xs text-light-on-surface-variant">
                            {priceUpdates.length > 0
                              ? `${priceUpdates.length} produk akan diperbarui harganya di Kasir & Menu.`
                              : 'Semua harga jual saat ini sudah aman — tidak ada harga yang diubah.'}
                          </div>
                        </div>
                      </div>
                      {priceUpdates.length > 0 && (
                        <button
                          type="button"
                          onClick={() => goToStep(0)}
                          className="text-xs font-semibold text-[#374151] hover:underline cursor-pointer shrink-0"
                        >
                          Ubah
                        </button>
                      )}
                    </div>

                    {bundle && (
                      <div className="rounded-[16px] bg-[#F7F8FA] border border-[#E6E8EC] p-4 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <Gift className="w-5 h-5 text-[#12151C] shrink-0" aria-hidden="true" />
                          <div>
                            <div className="text-sm font-bold text-[#12151C]">
                              Aktifkan Paket Promo: {bundle.primary_name} + {bundle.deadstock_name}
                            </div>
                            <div className="text-xs text-light-on-surface-variant tabular-nums">
                              Harga paket:{' '}
                              <strong className="text-[#12151C]">
                                {formatIDR(Number(editedBundlePrice || bundle.bundle_price))}
                              </strong>{' '}
                              (potensi kas +{formatIDR(bundle.cashflow_unlock_idr)})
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

                    {hasRfq && (
                      <div className="rounded-[16px] bg-[#F7F8FA] border border-[#E6E8EC] p-4 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <Send className="w-5 h-5 text-[#12151C] shrink-0" aria-hidden="true" />
                          <div>
                            <div className="text-sm font-bold text-[#12151C]">
                              Kirim Pesan Nego Supplier via Telegram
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
                    disabled={!isPending || approving || rejecting}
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
