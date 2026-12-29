import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Download,
  Gift,
  History,
  Send,
  Tag,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import AppShell from '../components/AppShell';
import {
  AnimatedNumber,
  BentoCard,
  TactileButton,
  useToast,
} from '../components/MotionPrimitives';
import { auditApi, formatDateTimeID, formatIDR } from '../services/api';

function describeAction(row) {
  const isRejected = row.status === 'REJECTED';
  if (isRejected) {
    return {
      title: 'Saran AI Ditolak',
      category: 'Ditolak Pemilik',
      icon: XCircle,
      iconBg: 'bg-coral-bg text-coral-text',
      impactText: 'Tidak dijalankan',
    };
  }

  switch (row.tool_name) {
    case 'update_storefront_pricing':
      return {
        title: 'Perubahan Harga Jual Produk',
        category: 'Harga Menu',
        icon: Tag,
        iconBg: 'bg-[#ECEFF3] text-[#12151C]',
        impactText:
          row.financial_impact_idr > 0
            ? `+${formatIDR(row.financial_impact_idr)}`
            : 'Harga diperbarui',
      };
    case 'create_deadstock_bundle':
      return {
        title: 'Aktivasi Paket Promo Stok Lama',
        category: 'Paket Promo',
        icon: Gift,
        iconBg: 'bg-amber-bg text-amber-text',
        impactText:
          row.financial_impact_idr > 0
            ? `+${formatIDR(row.financial_impact_idr)}`
            : 'Promo aktif',
      };
    case 'send_supplier_webhook':
      return {
        title: 'Pesan Nego ke Supplier (Telegram)',
        category: 'Pesan Supplier',
        icon: Send,
        iconBg: 'bg-[#141820] text-white',
        impactText: 'Terkirim via Telegram',
      };
    default:
      return {
        title: 'Aksi Otomatis babari',
        category: 'Sistem',
        icon: CheckCircle2,
        iconBg: 'bg-[#ECEFF3] text-[#12151C]',
        impactText:
          row.financial_impact_idr > 0
            ? `+${formatIDR(row.financial_impact_idr)}`
            : 'Selesai',
      };
  }
}

function ImpactSparkTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;
  return (
    <div className="rounded-[10px] bg-[#0D1017]/95 text-white border border-white/15 px-3 py-1.5 shadow-xl text-[11px]">
      <div className="font-bold tabular-nums">{formatIDR(point?.cumulative ?? 0)}</div>
      <div className="text-white/65">
        {point?.label || 'Aksi'} {point?.delta > 0 ? `(+${formatIDR(point.delta)})` : ''}
      </div>
    </div>
  );
}

export default function AuditPage() {
  const { showToast } = useToast();

  const [data, setData] = useState({
    logs: [],
    total: 0,
    executed_count: 0,
    rejected_count: 0,
    total_financial_impact_idr: 0,
  });
  const [filter, setFilter] = useState('ALL');
  const [expandedId, setExpandedId] = useState(null);
  const [showFullMsg, setShowFullMsg] = useState(false);
  const [exporting, setExporting] = useState(false);

  const loadLogs = useCallback(async () => {
    try {
      const statusParam = filter === 'ALL' ? '' : filter;
      const res = await auditApi.list(statusParam);
      setData(res);
    } catch (err) {
      showToast(err.message || 'Gagal memuat riwayat aksi', 'error');
    }
  }, [filter, showToast]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      await auditApi.exportCsv();
      showToast('Laporan riwayat (CSV) berhasil diunduh', 'success');
    } catch (err) {
      showToast(err.message || 'Gagal mengunduh CSV', 'error');
    } finally {
      setExporting(false);
    }
  };

  const copyText = async (e, text, successMsg = 'Tersalin') => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMsg, 'success');
    } catch {
      showToast('Gagal menyalin teks', 'error');
    }
  };

  const copyWebhookJson = async (e, raw) => {
    let text = raw || '{}';
    try {
      text = JSON.stringify(JSON.parse(raw), null, 2);
    } catch {
      // keep raw
    }
    await copyText(e, text, 'Detail JSON tersalin');
  };

  const latestWebhook = data.logs.find(
    (l) => l.tool_name === 'send_supplier_webhook'
  );
  let parsedWebhook = null;
  if (latestWebhook?.webhook_response) {
    try {
      parsedWebhook = JSON.parse(latestWebhook.webhook_response);
    } catch {
      parsedWebhook = null;
    }
  }
  const sentTelegramText =
    parsedWebhook?.response?.result?.text ||
    'Belum ada pesan nego supplier yang dikirim. Setujui saran AI di halaman Saran AI untuk mengirim pesan pertama.';

  const approvedRate =
    data.total > 0
      ? Math.round((data.executed_count / data.total) * 100)
      : 100;

  const priceCount = data.logs.filter(
    (l) => l.tool_name === 'update_storefront_pricing' && l.status === 'EXECUTED'
  ).length;
  const bundleCount = data.logs.filter(
    (l) => l.tool_name === 'create_deadstock_bundle' && l.status === 'EXECUTED'
  ).length;
  const msgCount = data.logs.filter(
    (l) => l.tool_name === 'send_supplier_webhook' && l.status === 'EXECUTED'
  ).length;

  const maxCategoryCount = Math.max(1, priceCount, bundleCount, msgCount);

  // Build chronological cumulative savings series for the mini AreaChart inside the obsidian card
  const impactTrend = useMemo(() => {
    const chrono = [...data.logs].reverse();
    let running = 0;
    const pts = chrono.map((row, idx) => {
      const delta = row.status === 'EXECUTED' ? Number(row.financial_impact_idr || 0) : 0;
      running += delta;
      return {
        idx: idx + 1,
        label: `#${idx + 1}`,
        delta,
        cumulative: Math.round(running),
      };
    });
    if (pts.length === 0) {
      return [
        { idx: 1, label: 'Awal', delta: 0, cumulative: 0 },
        { idx: 2, label: 'Sekarang', delta: 0, cumulative: 0 },
      ];
    }
    if (pts.length === 1) {
      return [{ idx: 0, label: 'Awal', delta: 0, cumulative: 0 }, ...pts];
    }
    return pts;
  }, [data.logs]);

  const categoryBars = [
    { label: 'Perubahan Harga Menu', count: priceCount, icon: Tag },
    { label: 'Paket Promo Stok Lama', count: bundleCount, icon: Gift },
    { label: 'Pesan Supplier Terkirim', count: msgCount, icon: Send },
  ];

  return (
    <AppShell onDataUpdated={loadLogs}>
      <div className="flex flex-col gap-5">
        {/* Header & Filter Bar */}
        <header className="flex flex-wrap items-end justify-between gap-3 pt-1">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-light-outline">
              Catatan Aktivitas Toko
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#12151C] mt-0.5">
              Riwayat Aksi &amp; Pesan
            </h1>
            <p className="text-sm text-light-on-surface-variant mt-0.5">
              Semua perubahan harga, paket promo, dan pesan supplier yang sudah Anda setujui atau tolak tercatat di sini.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-full bg-white border border-[#E2E6EC]">
              {[
                { key: 'ALL', label: 'Semua' },
                { key: 'EXECUTED', label: 'Selesai' },
                { key: 'REJECTED', label: 'Ditolak' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    filter === tab.key
                      ? 'bg-[#141820] text-white'
                      : 'text-light-on-surface-variant hover:text-[#12151C]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <TactileButton
              variant="secondary"
              onClick={handleExportCsv}
              disabled={exporting}
              className="px-4 py-2 text-xs"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{exporting ? 'Mengunduh...' : 'Unduh Laporan (CSV)'}</span>
            </TactileButton>
          </div>
        </header>

        {/* Top 2-Col Balanced Summary Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Left: Last Sent Supplier Message with subtle moving silver-white gradient sheen */}
          <BentoCard
            interactive={false}
            className="lg:col-span-7 p-6 flex flex-col justify-between gap-4 relative overflow-hidden"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 -right-20 w-64 h-64 rounded-full blur-3xl opacity-55 babari-mesh-blob-b"
              style={{
                background:
                  'radial-gradient(circle, rgba(148,163,184,0.34) 0%, rgba(229,231,235,0.18) 55%, transparent 75%)',
              }}
            />

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-[11px] bg-[#141820] text-white flex items-center justify-center shrink-0">
                  <Send className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-[15px] font-bold text-[#12151C]">
                    Pesan Terakhir ke Supplier
                  </h2>
                  <span className="text-[11px] text-light-outline">
                    Via Telegram @{parsedWebhook?.bot_username || 'babari_agent_bot'}
                  </span>
                </div>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                  parsedWebhook?.ok
                    ? 'bg-emerald-bg text-emerald-text border-emerald-safe/30'
                    : 'bg-[#F3F4F6] text-[#525866] border-[#E2E6EC]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    parsedWebhook?.ok ? 'bg-emerald-safe babari-live-dot' : 'bg-[#9CA3AF]'
                  }`}
                  aria-hidden="true"
                />
                {parsedWebhook?.ok ? 'Terkirim ✓' : 'Belum Ada Pesan'}
              </span>
            </div>

            <div className="relative z-10 rounded-[16px] bg-[#F7F8FA]/95 border border-[#E6E8EC] p-4 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2 text-[11px] text-light-outline">
                <span>
                  {latestWebhook
                    ? `Dikirim ${formatDateTimeID(latestWebhook.created_at)}`
                    : 'Menunggu pengiriman pertama'}
                </span>
                {latestWebhook && (
                  <button
                    type="button"
                    onClick={(e) => copyText(e, sentTelegramText, 'Isi pesan disalin')}
                    className="inline-flex items-center gap-1 font-semibold text-[#374151] hover:text-[#12151C] cursor-pointer"
                  >
                    <Copy className="w-3 h-3" aria-hidden="true" />
                    Salin Pesan
                  </button>
                )}
              </div>

              <p
                className={`text-sm text-[#1F242E] whitespace-pre-line leading-relaxed ${
                  showFullMsg ? '' : 'line-clamp-6'
                }`}
              >
                {sentTelegramText}
              </p>

              {sentTelegramText.length > 260 && (
                <button
                  type="button"
                  onClick={() => setShowFullMsg((v) => !v)}
                  className="self-start text-xs font-semibold text-[#374151] hover:text-[#12151C] hover:underline cursor-pointer"
                >
                  {showFullMsg ? 'Tampilkan lebih ringkas' : 'Baca pesan selengkapnya'}
                </button>
              )}
            </div>
          </BentoCard>

          {/* Right: Animated Obsidian Impact Card with Moving Gradient + Live Cumulative Chart + Motion Bars */}
          <BentoCard
            variant="hero"
            className="lg:col-span-5 p-6 flex flex-col justify-between gap-4 text-white relative overflow-hidden"
          >
            {/* Moving silver-gray volumetric gradient orbs inside the dark card */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-16 -right-14 w-56 h-56 rounded-full blur-3xl opacity-55 babari-mesh-blob-a"
              style={{
                background:
                  'radial-gradient(circle, rgba(226,232,240,0.42) 0%, rgba(148,163,184,0.16) 50%, transparent 74%)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-20 -left-16 w-60 h-60 rounded-full blur-3xl opacity-45 babari-mesh-blob-b"
              style={{
                background:
                  'radial-gradient(circle, rgba(148,163,184,0.34) 0%, rgba(71,85,105,0.14) 52%, transparent 75%)',
              }}
            />

            {/* Top Headline + Animated Counter */}
            <div className="relative z-10 flex items-start justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <span className="text-[10.5px] uppercase tracking-wider text-white/60 font-semibold">
                  Total Potensi Terselamatkan
                </span>
                <span className="text-3xl sm:text-[32px] font-bold tabular-nums tracking-tight text-white">
                  <AnimatedNumber
                    value={data.total_financial_impact_idr}
                    formatter={(v) => formatIDR(v)}
                  />
                </span>
                <span className="text-[11px] text-white/60">
                  Akumulasi dari seluruh saran AI yang Anda setujui
                </span>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 border border-white/18 text-[10.5px] font-semibold text-white/90 shrink-0">
                <TrendingUp className="w-3 h-3" aria-hidden="true" />
                Live
              </span>
            </div>

            {/* Live Cumulative Impact Mini Area Chart */}
            <div className="relative z-10 rounded-[16px] bg-white/[0.06] border border-white/12 px-2 pt-3 pb-1">
              <div className="flex items-center justify-between px-2 mb-1 text-[10.5px] text-white/60">
                <span>Grafik Pertumbuhan Penghematan</span>
                <span className="tabular-nums text-white/80">
                  {impactTrend.length} titik
                </span>
              </div>
              <div className="w-full h-24">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={impactTrend}
                    margin={{ top: 6, right: 6, left: 6, bottom: 2 }}
                  >
                    <defs>
                      <linearGradient id="auditSparkWhite" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.38} />
                        <stop offset="65%" stopColor="#CBD5E1" stopOpacity={0.12} />
                        <stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <Tooltip content={<ImpactSparkTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="cumulative"
                      stroke="#F8FAFC"
                      strokeWidth={2.2}
                      fill="url(#auditSparkWhite)"
                      activeDot={{ r: 4, fill: '#FFFFFF', stroke: '#141820', strokeWidth: 1.5 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 2 Compact Animated Stat Tiles */}
            <div className="relative z-10 grid grid-cols-2 gap-2.5">
              <div className="rounded-[14px] bg-white/10 border border-white/16 px-3.5 py-3 backdrop-blur-xs">
                <span className="text-[11px] text-white/68 block">Total Aksi</span>
                <span className="text-2xl font-bold tabular-nums">
                  <AnimatedNumber value={data.total} formatter={(v) => Math.round(v)} />
                </span>
              </div>
              <div className="rounded-[14px] bg-white/10 border border-white/16 px-3.5 py-3 backdrop-blur-xs">
                <span className="text-[11px] text-white/68 block">Disetujui</span>
                <span className="text-2xl font-bold tabular-nums">
                  <AnimatedNumber
                    value={approvedRate}
                    formatter={(v) => `${Math.round(v)}%`}
                  />
                </span>
              </div>
            </div>

            {/* Animated Category Proportion Mini-Bars */}
            <div className="relative z-10 pt-2 border-t border-white/12 flex flex-col gap-2.5 text-xs">
              {categoryBars.map((cat) => {
                const Icon = cat.icon;
                const pct = Math.round((cat.count / maxCategoryCount) * 100);
                return (
                  <div key={cat.label} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-white/85">
                      <span className="inline-flex items-center gap-2">
                        <Icon className="w-3.5 h-3.5 text-white/65" aria-hidden="true" />
                        {cat.label}
                      </span>
                      <strong className="tabular-nums text-white">{cat.count}×</strong>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.max(cat.count > 0 ? 12 : 0, pct)}%` }}
                        transition={{ type: 'spring', stiffness: 220, damping: 26 }}
                        className="h-full rounded-full bg-gradient-to-r from-[#CBD5E1] to-white"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </BentoCard>
        </div>

        {/* Clean Human-Readable Activity History Feed with Staggered Motion */}
        <BentoCard interactive={false} className="p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#12151C]">
                Daftar Riwayat Aktivitas ({data.logs.length})
              </h2>
              <p className="text-xs text-light-on-surface-variant">
                Urutan dari yang paling baru. Klik &ldquo;Detail Teknis&rdquo; bila ingin melihat data mentah sistem.
              </p>
            </div>
          </div>

          {data.logs.length === 0 ? (
            <div className="rounded-[16px] bg-[#F7F8FA] border border-[#E6E8EC] p-10 text-center flex flex-col items-center gap-2">
              <History className="w-8 h-8 text-light-outline" aria-hidden="true" />
              <p className="text-sm font-semibold text-[#12151C]">
                Belum ada riwayat aksi
              </p>
              <p className="text-xs text-light-outline max-w-sm">
                Setiap perubahan harga, paket promo, atau pesan supplier yang Anda setujui akan muncul di sini.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {data.logs.map((row, index) => {
                const info = describeAction(row);
                const Icon = info.icon;
                const isOpen = expandedId === row.id;
                const isExecuted = row.status === 'EXECUTED';

                return (
                  <motion.article
                    key={row.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.25,
                      delay: Math.min(index * 0.035, 0.28),
                    }}
                    className="rounded-[18px] border border-white/72 bg-white/48 backdrop-blur-lg shadow-[0_6px_20px_-10px_rgba(15,20,28,0.10),inset_0_1px_0_rgba(255,255,255,0.92)] hover:bg-white/62 hover:border-white/95 transition-all overflow-hidden"
                  >
                    <div className="p-4 flex flex-wrap items-center justify-between gap-4">
                      {/* Left: Icon + Readable Title & Context */}
                      <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        <span
                          className={`w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 ${info.iconBg}`}
                        >
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-bold text-[#12151C]">
                              {info.title}
                            </h3>
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold border ${
                                isExecuted
                                  ? 'bg-emerald-bg text-emerald-text border-emerald-safe/30'
                                  : 'bg-coral-bg text-coral-text border-coral-danger/30'
                              }`}
                            >
                              {isExecuted ? 'Selesai' : 'Ditolak'}
                            </span>
                          </div>

                          <p className="text-xs text-light-on-surface-variant mt-0.5">
                            {row.trigger_source} • Oleh{' '}
                            <strong className="text-[#374151]">{row.approver_name}</strong>
                          </p>

                          <span className="block text-[11px] text-light-outline mt-1 tabular-nums">
                            {formatDateTimeID(row.created_at)}
                          </span>
                        </div>
                      </div>

                      {/* Right: Impact + Collapsible Technical Detail Button */}
                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={`text-xs font-bold tabular-nums px-3 py-1 rounded-full border ${
                            row.financial_impact_idr > 0
                              ? 'bg-emerald-bg/70 text-emerald-text border-emerald-safe/25'
                              : 'bg-[#F3F4F6] text-[#374151] border-[#E2E6EC]'
                          }`}
                        >
                          {info.impactText}
                        </span>

                        <button
                          type="button"
                          onClick={() => setExpandedId(isOpen ? null : row.id)}
                          aria-expanded={isOpen}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F7F8FA] hover:bg-[#ECEFF3] border border-[#E2E6EC] text-[11px] font-semibold text-[#525866] hover:text-[#12151C] cursor-pointer transition-colors"
                        >
                          <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Detail Teknis</span>
                          {isOpen ? (
                            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Smoothly animated Technical JSON Drawer */}
                    <AnimatePresence>
                      {isOpen && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.2 }}
                          className="overflow-hidden border-t border-[#ECEFF3] bg-[#FAFBFD]"
                        >
                          <div className="px-4 pb-4 pt-3">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-[11px] font-mono text-light-outline">
                                Fungsi: {row.tool_name}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => copyWebhookJson(e, row.webhook_response)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#DDE1E7] text-[11px] font-semibold text-[#12151C] hover:bg-[#F3F4F6] cursor-pointer"
                              >
                                <Copy className="w-3 h-3" aria-hidden="true" />
                                <span>Salin JSON</span>
                              </button>
                            </div>
                            <pre className="babari-obsidian-code rounded-[12px] p-3.5 font-mono text-[11px] text-white/95 overflow-x-auto">
                              <code>
                                {(() => {
                                  try {
                                    return JSON.stringify(
                                      JSON.parse(row.webhook_response || '{}'),
                                      null,
                                      2
                                    );
                                  } catch {
                                    return row.webhook_response || '{}';
                                  }
                                })()}
                              </code>
                            </pre>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.article>
                );
              })}
            </div>
          )}
        </BentoCard>
      </div>
    </AppShell>
  );
}
