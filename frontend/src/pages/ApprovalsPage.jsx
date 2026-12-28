import React, { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  Check,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Sparkles,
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

  const [savingEdit, setSavingEdit] = useState(false);
  const [approving, setApproving] = useState(false);
  const [approveBurst, setApproveBurst] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [rejectShake, setRejectShake] = useState(false);
  const [runningAgent, setRunningAgent] = useState(false);

  const loadApprovals = useCallback(async ({ forceSyncForm = false, silent = false } = {}) => {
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
          setEditedBundlePrice(firstBundle ? String(firstBundle.bundle_price) : '');
          setEditedRfq(target.rfq_message || '');
        }
      }
    } catch (err) {
      if (!silent) {
        showToast(err.message || 'Gagal memuat Approval Gate', 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useAutoPolling(
    useCallback(() => loadApprovals({ silent: true }), [loadApprovals]),
    3000,
    true
  );

  const activeApproval =
    approvals.find((a) => a.status === 'PENDING_APPROVAL') || approvals[0] || null;
  const isPending = activeApproval?.status === 'PENDING_APPROVAL';

  const buildEditPayload = () => {
    const priceUpdates = Object.entries(editedPrices)
      .filter(([, v]) => Number(v) > 0)
      .map(([sku_code, val]) => ({
        sku_code,
        proposed_price: Number(val),
      }));
    return {
      price_updates: priceUpdates.length ? priceUpdates : undefined,
      bundle_price: editedBundlePrice ? Number(editedBundlePrice) : undefined,
      rfq_message: editedRfq.trim() || undefined,
    };
  };

  const handleSaveEdit = async () => {
    if (!activeApproval || !isPending) return;
    setSavingEdit(true);
    try {
      await approvalsApi.edit(activeApproval.id, buildEditPayload());
      showToast('Revisi harga & draf RFQ disimpan', 'success');
      await loadApprovals({ forceSyncForm: true });
    } catch (err) {
      if (err.status === 409) {
        showToast('Usulan sudah diproses — menyinkronkan status terbaru.', 'info');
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
          ? 'Approved! Etalase terupdate & RFQ terkirim ke Telegram'
          : 'Disetujui! Harga menu & Riwayat diperbarui',
        'success'
      );
      await loadApprovals({ forceSyncForm: true });
    } catch (err) {
      if (err.status === 409) {
        showToast('Aksi ini sudah diproses sebelumnya — status disinkronkan.', 'info');
        await loadApprovals({ forceSyncForm: true });
      } else {
        showToast(err.message || 'Gagal mengeksekusi approval', 'error');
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
        showToast('Usulan sudah diproses sebelumnya — status disinkronkan.', 'info');
        await loadApprovals({ forceSyncForm: true });
      } else {
        showToast(err.message || 'Gagal menolak usulan', 'error');
      }
    } finally {
      setRejecting(false);
    }
  };

  const handleRunAgent = async () => {
    setRunningAgent(true);
    try {
      await agentApi.run();
      showToast('Usulan baru siap ditinjau', 'success');
      await loadApprovals({ forceSyncForm: true });
    } catch (err) {
      showToast(err.message || 'Gagal menjalankan agen', 'error');
    } finally {
      setRunningAgent(false);
    }
  };

  const priceUpdates = activeApproval?.proposed_changes?.price_updates || [];
  const bundle = activeApproval?.proposed_changes?.bundle_promotions?.[0] || null;
  const firstUpdate = priceUpdates[0];

  return (
    <AppShell
      pendingCount={isPending ? 1 : 0}
      onDataUpdated={() => loadApprovals({ forceSyncForm: true })}
    >
      {!loading && !activeApproval ? (
        <BentoCard interactive={false} className="p-10 text-center flex flex-col items-center gap-4">
          <Sparkles className="w-10 h-10 text-royal-blue" aria-hidden="true" />
          <h1 className="text-xl font-bold text-midnight-navy">
            Belum Ada Saran AI Terbaru
          </h1>
          <p className="text-sm text-light-on-surface-variant max-w-md">
            Jalankan babari Agent untuk menganalisis margin &amp; dead-stock sebelum mengeksekusi perubahan ke etalase dan Telegram.
          </p>
          <TactileButton onClick={handleRunAgent} disabled={runningAgent} className="px-6 py-3 text-sm">
            <span>{runningAgent ? 'Memproses...' : 'Jalankan babari Agent'}</span>
          </TactileButton>
        </BentoCard>
      ) : (
        <motion.section
          animate={rejectShake ? { x: [0, -8, 8, -5, 5, 0] } : { x: 0 }}
          transition={{ duration: 0.4 }}
          className="w-full max-w-4xl mx-auto flex flex-col gap-5"
        >
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-midnight-navy">
                Saran AI Menunggu Persetujuan
              </h1>
              <p className="text-xs text-light-on-surface-variant mt-0.5">
                Tinjau, ubah angka bila perlu, lalu klik Setujui sebelum harga &amp; pesan supplier dikirim.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/trace"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-[#F3F4F6] border border-[#DDE1E7] text-xs font-semibold text-[#12151C] transition-colors"
              >
                <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Lihat Alasan AI</span>
              </Link>
              {activeApproval && (
                <>
                  <span className="px-3.5 py-1.5 rounded-full bg-sky-ambient/70 text-royal-blue border border-royal-blue/25 text-xs font-bold tabular-nums">
                    Potensi +{formatIDR(activeApproval.projected_savings_idr)}
                  </span>
                  <span
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border ${
                      isPending
                        ? 'bg-amber-bg text-amber-text border-amber-warn/35'
                        : activeApproval.status === 'EXECUTED'
                          ? 'bg-emerald-bg text-emerald-text border-emerald-safe/35'
                          : 'bg-coral-bg text-coral-text border-coral-danger/35'
                    }`}
                  >
                    {isPending
                      ? 'Menunggu Anda'
                      : activeApproval.status === 'EXECUTED'
                        ? 'Selesai'
                        : 'Ditolak'}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Checkpoint Banner */}
          <div
            className={`rounded-[14px] border px-4 py-3.5 flex items-center gap-3 text-xs font-medium transition-colors ${
              rejectShake
                ? 'bg-coral-bg border-coral-danger/50 text-coral-text'
                : isPending
                  ? 'bg-amber-bg/70 border-amber-warn/35 text-amber-text'
                  : 'bg-emerald-bg/70 border-emerald-safe/35 text-emerald-text'
            }`}
          >
            <ShieldAlert className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>
              {isPending
                ? 'Human-in-the-Loop Checkpoint — Tidak ada aksi permanen tanpa persetujuan Anda.'
                : activeApproval?.status === 'EXECUTED'
                  ? 'Aksi telah disetujui, etalase diperbarui, dan RFQ terkirim ke Telegram.'
                  : 'Saran ini telah ditolak dan tercatat dalam Riwayat.'}
            </span>
          </div>

          {/* Card 1: Editable Price Adjustments */}
          <BentoCard interactive={false} className="p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-midnight-navy">
                1. Penyesuaian Harga Etalase ({priceUpdates.length} SKU)
              </h2>
              {firstUpdate && (
                <span className="px-3 py-1 rounded-full bg-emerald-bg text-emerald-text border border-emerald-safe/30 text-xs font-semibold tabular-nums">
                  Margin: {firstUpdate.current_margin_pct}% → {firstUpdate.projected_margin_pct}%
                </span>
              )}
            </div>

            <div className="flex flex-col gap-2.5">
              {priceUpdates.map((u) => (
                <div
                  key={u.sku_code}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-light-surface-container-low p-3.5 border border-light-outline-variant"
                >
                  <div>
                    <span className="font-mono text-xs text-light-on-surface-variant block">
                      {u.sku_code}
                    </span>
                    <span className="text-sm font-semibold text-midnight-navy">
                      {u.name}
                    </span>
                    <span className="block text-[11px] text-light-outline tabular-nums">
                      Margin saat ini: {u.current_margin_pct}% → proyeksi {u.projected_margin_pct}%
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="text-xs text-light-on-surface-variant line-through tabular-nums">
                      {formatIDR(u.current_price)}
                    </span>
                    <span aria-hidden="true" className="text-light-outline">
                      →
                    </span>
                    <input
                      type="number"
                      min="1000"
                      step="500"
                      disabled={!isPending}
                      aria-label={`Harga baru ${u.name}`}
                      value={editedPrices[u.sku_code] ?? u.proposed_price}
                      onChange={(e) =>
                        setEditedPrices((prev) => ({
                          ...prev,
                          [u.sku_code]: e.target.value,
                        }))
                      }
                      className="w-36 rounded-[10px] border border-royal-blue/40 bg-white px-3.5 py-2 text-sm font-semibold text-midnight-navy tabular-nums disabled:opacity-65"
                    />
                  </div>
                </div>
              ))}
            </div>
          </BentoCard>

          {/* Card 2: Dead-stock Bundle */}
          {bundle && (
            <BentoCard interactive={false} className="p-6 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-midnight-navy">
                  2. Paket Bundling Dead-Stock
                </h2>
                <span className="px-3 py-1 rounded-full bg-emerald-bg text-emerald-text border border-emerald-safe/30 text-xs font-semibold tabular-nums">
                  +{formatIDR(bundle.cashflow_unlock_idr)} Cashflow
                </span>
              </div>
              <p className="text-sm text-light-on-surface-variant">
                Pairing{' '}
                <strong className="text-midnight-navy">
                  {bundle.primary_name} + {bundle.deadstock_name}
                </strong>{' '}
                (Diskon {bundle.discount_pct}%) untuk mengurai stok macet {bundle.deadstock_stock} pcs.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <label
                  htmlFor="bundle-price-input"
                  className="text-xs font-semibold text-midnight-navy"
                >
                  Harga Paket Bundle (Rp):
                </label>
                <input
                  id="bundle-price-input"
                  type="number"
                  min="1000"
                  step="1000"
                  disabled={!isPending}
                  value={editedBundlePrice}
                  onChange={(e) => setEditedBundlePrice(e.target.value)}
                  className="w-40 rounded-[10px] border border-royal-blue/40 bg-white px-3.5 py-2 text-sm font-semibold tabular-nums disabled:opacity-65"
                />
              </div>
            </BentoCard>
          )}

          {/* Card 3: Editable Telegram RFQ Draft */}
          <BentoCard interactive={false} className="p-6 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-midnight-navy">
                3. Draf Pesan Nego Supplier (Telegram)
              </h2>
              <span className="font-mono text-xs text-royal-blue">
                @babari_agent_bot
              </span>
            </div>
            <textarea
              rows={4}
              disabled={!isPending}
              aria-label="Draf pesan RFQ Telegram"
              value={editedRfq}
              onChange={(e) => setEditedRfq(e.target.value)}
              className="w-full rounded-[12px] bg-sky-ambient/40 border border-royal-blue/25 p-3.5 text-sm text-midnight-navy leading-relaxed disabled:opacity-75"
            />
          </BentoCard>

          {/* Action Footer Bar */}
          <footer className="babari-bento rounded-full p-2.5 flex flex-wrap items-center justify-between gap-2 sticky bottom-4 shadow-lg">
            <TactileButton
              variant="danger"
              onClick={handleReject}
              disabled={!isPending || rejecting || approving}
              className="px-6 py-2.5 text-xs"
            >
              <XCircle className="w-4 h-4" aria-hidden="true" />
              <span>{rejecting ? 'Menolak...' : 'Reject'}</span>
            </TactileButton>

            <div className="flex flex-wrap items-center gap-2">
              <TactileButton
                variant="secondary"
                onClick={handleSaveEdit}
                disabled={!isPending || savingEdit || approving}
                className="px-5 py-2.5 text-xs border-slate-ink"
              >
                <span>{savingEdit ? 'Menyimpan...' : 'Simpan Revisi'}</span>
              </TactileButton>

              <TactileButton
                variant="approve"
                onClick={handleApprove}
                disabled={!isPending || approving || rejecting}
                confirmFlash={approveBurst}
                className="px-7 py-2.5 text-xs"
              >
                {approving ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : approveBurst || activeApproval?.status === 'EXECUTED' ? (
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
                    ? 'Mengeksekusi...'
                    : activeApproval?.status === 'EXECUTED'
                      ? 'Approved ✓'
                      : 'Approve & Eksekusi'}
                </span>
              </TactileButton>
            </div>
          </footer>
        </motion.section>
      )}
    </AppShell>
  );
}
