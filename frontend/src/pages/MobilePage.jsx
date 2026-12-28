import React, { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Loader2,
  Sparkles,
  XCircle,
} from 'lucide-react';
import AmbientMotionBg from '../components/AmbientMotionBg';
import BabariLogo from '../components/BabariLogo';
import { TactileButton, useToast } from '../components/MotionPrimitives';
import { useAutoPolling } from '../hooks/useAutoPolling';
import { agentApi, approvalsApi, formatIDR } from '../services/api';

export default function MobilePage() {
  const { showToast } = useToast();

  const [approval, setApproval] = useState(null);
  const [loading, setLoading] = useState(true);
  const [approving, setApproving] = useState(false);
  const [approveBurst, setApproveBurst] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [rejectShake, setRejectShake] = useState(false);
  const [runningAgent, setRunningAgent] = useState(false);

  const loadLatest = useCallback(async ({ silent = false } = {}) => {
    try {
      const list = await approvalsApi.list();
      const target =
        list.find((a) => a.status === 'PENDING_APPROVAL') || list[0] || null;
      setApproval(target);
    } catch (err) {
      if (!silent) {
        showToast(err.message || 'Gagal memuat status mobile', 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useAutoPolling(
    useCallback(() => loadLatest({ silent: true }), [loadLatest]),
    3000,
    true
  );

  const isPending = approval?.status === 'PENDING_APPROVAL';
  const priceUpdates = approval?.proposed_changes?.price_updates || [];
  const bundle = approval?.proposed_changes?.bundle_promotions?.[0] || null;
  const firstUpdate = priceUpdates[0];

  const handleApprove = async () => {
    if (!approval || !isPending || approving) return;
    setApproving(true);
    try {
      await approvalsApi.approve(approval.id, {
        approver_name: 'Owner • Mobile PWA',
      });
      setApproveBurst(true);
      setTimeout(() => setApproveBurst(false), 1200);
      showToast('1-Tap Approve sukses! Telegram RFQ terkirim', 'success');
      await loadLatest();
    } catch (err) {
      if (err.status === 409) {
        showToast('Aksi sudah diproses — status disinkronkan.', 'info');
        await loadLatest();
      } else {
        showToast(err.message || 'Gagal mengeksekusi approval', 'error');
      }
    } finally {
      setApproving(false);
    }
  };

  const handleReject = async () => {
    if (!approval || !isPending || rejecting) return;
    setRejecting(true);
    setRejectShake(true);
    setTimeout(() => setRejectShake(false), 550);
    try {
      await approvalsApi.reject(approval.id, {
        approver_name: 'Owner • Mobile PWA',
        reason: 'Ditolak via Mobile Companion PWA',
      });
      showToast('Usulan ditolak dari Mobile PWA', 'info');
      await loadLatest();
    } catch (err) {
      if (err.status === 409) {
        showToast('Aksi sudah diproses — status disinkronkan.', 'info');
        await loadLatest();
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
      showToast('Usulan baru siap diapprove', 'success');
      await loadLatest();
    } catch (err) {
      showToast(err.message || 'Gagal memicu agen', 'error');
    } finally {
      setRunningAgent(false);
    }
  };

  return (
    <div className="relative min-h-screen babari-ambient-bg flex flex-col items-center justify-center p-4 gap-4">
      <AmbientMotionBg />
      <div className="relative z-10 w-full max-w-[390px] flex items-center justify-between">
        <Link
          to="/approvals"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-midnight-navy hover:text-royal-blue"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali ke Desktop Gate</span>
        </Link>
        <span className="text-[11px] font-mono text-light-outline">PWA • 390px</span>
      </div>

      {/* 390px Mobile Companion Shell */}
      <motion.main
        animate={rejectShake ? { x: [0, -8, 8, -5, 5, 0] } : { x: 0 }}
        transition={{ duration: 0.4 }}
        className="relative z-10 w-full max-w-[390px] rounded-[36px] bg-midnight-navy p-3 shadow-2xl border-4 border-slate-ink"
      >
        <div className="rounded-[26px] bg-crisp-white p-5 flex flex-col gap-4 min-h-[680px] justify-between">
          <div className="flex flex-col gap-4">
            {/* Dynamic Island */}
            <div className="w-24 h-4 rounded-full bg-midnight-navy mx-auto" />

            <header className="flex items-center justify-between">
              <BabariLogo showTagline={false} />
              <span
                className={`px-3 py-1 rounded-full text-xs font-semibold ${
                  isPending
                    ? 'bg-amber-bg text-amber-text'
                    : approval?.status === 'EXECUTED'
                      ? 'bg-emerald-bg text-emerald-text'
                      : 'bg-light-surface-container-low text-light-outline'
                }`}
              >
                {isPending ? '1 Pending' : approval?.status || 'Siap'}
              </span>
            </header>

            <h1 className="visually-hidden">babari Mobile Companion PWA</h1>

            {/* Hero Card */}
            <div className="babari-hero-card rounded-[20px] p-5 text-white flex flex-col gap-1.5">
              <span className="text-xs text-white/75">Profit Bisa Diselamatkan</span>
              <span className="text-2xl font-bold tabular-nums">
                +{formatIDR(approval?.projected_savings_idr ?? 0)}
              </span>
              <span className="text-xs text-cyan-glow mt-1 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                {isPending
                  ? 'Menunggu 1-Tap Otorisasi Anda'
                  : approval?.status === 'EXECUTED'
                    ? 'Sudah Dieksekusi ke Etalase & Telegram'
                    : 'Tidak ada aksi pending'}
              </span>
            </div>

            {!loading && approval && (
              <>
                <div className="rounded-[18px] bg-white border border-light-outline-variant p-4 flex flex-col gap-2">
                  <div className="text-xs font-semibold text-midnight-navy">
                    Ringkasan Intervensi
                  </div>
                  {firstUpdate && (
                    <div className="flex items-center justify-between text-xs tabular-nums bg-light-surface-container-low rounded-[10px] px-3 py-2">
                      <span className="font-mono text-light-on-surface-variant">
                        {firstUpdate.sku_code}
                      </span>
                      <span className="text-coral-text font-semibold">
                        {firstUpdate.current_margin_pct}% →
                      </span>
                      <span className="text-emerald-text font-bold">
                        {firstUpdate.projected_margin_pct}% ({formatIDR(firstUpdate.proposed_price)})
                      </span>
                    </div>
                  )}
                  {bundle && (
                    <div className="text-xs text-light-on-surface-variant bg-light-surface-container-low rounded-[10px] px-3 py-2">
                      Bundle: <strong>{bundle.bundle_title}</strong> ({formatIDR(bundle.bundle_price)})
                    </div>
                  )}
                </div>

                <div className="rounded-[18px] bg-sky-ambient/45 border border-royal-blue/20 p-4 flex flex-col gap-1.5">
                  <span className="text-[11px] font-semibold text-royal-blue">
                    Draf RFQ Telegram (@babari_agent_bot)
                  </span>
                  <p className="text-xs text-midnight-navy leading-relaxed line-clamp-4">
                    {approval.rfq_message}
                  </p>
                </div>
              </>
            )}

            {!loading && !approval && (
              <div className="rounded-[18px] bg-white border border-light-outline-variant p-5 text-center flex flex-col gap-3">
                <p className="text-xs text-light-on-surface-variant">
                  Belum ada usulan pending. Picu babari Agent langsung dari HP Anda.
                </p>
                <TactileButton onClick={handleRunAgent} disabled={runningAgent} className="py-2.5 text-xs">
                  <span>{runningAgent ? 'Memproses...' : 'Jalankan babari Agent'}</span>
                </TactileButton>
              </div>
            )}
          </div>

          {/* 1-Tap Bottom Controls */}
          <footer className="flex flex-col gap-2 pt-2">
            {isPending ? (
              <div className="grid grid-cols-3 gap-2">
                <TactileButton
                  variant="danger"
                  onClick={handleReject}
                  disabled={rejecting || approving}
                  className="col-span-1 py-3.5 text-xs"
                >
                  <XCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Reject</span>
                </TactileButton>

                <TactileButton
                  variant="approve"
                  onClick={handleApprove}
                  disabled={approving || rejecting}
                  confirmFlash={approveBurst}
                  className="col-span-2 py-3.5 text-xs"
                >
                  {approving ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : approveBurst ? (
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Check className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{approving ? 'Mengeksekusi...' : '1-Tap Approve'}</span>
                </TactileButton>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <TactileButton
                  variant="secondary"
                  onClick={handleRunAgent}
                  disabled={runningAgent}
                  className="py-3 text-xs"
                >
                  <span>{runningAgent ? 'Proses...' : 'Audit Ulang'}</span>
                </TactileButton>
                <Link
                  to="/storefront"
                  className="inline-flex items-center justify-center py-3 rounded-full bg-midnight-navy text-white text-xs font-semibold"
                >
                  Lihat Storefront
                </Link>
              </div>
            )}
          </footer>
        </div>
      </motion.main>
    </div>
  );
}
