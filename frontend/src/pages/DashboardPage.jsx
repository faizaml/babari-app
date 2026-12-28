import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Flame,
  Loader2,
  PackageX,
  RotateCcw,
  Search,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import AppShell from '../components/AppShell';
import BabariLogo from '../components/BabariLogo';
import HealthPulse3D from '../components/HealthPulse3D';
import ModalDialog from '../components/ModalDialog';
import {
  AnimatedNumber,
  BentoCard,
  TactileButton,
  useToast,
} from '../components/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import {
  agentApi,
  dashboardApi,
  formatIDR,
  simulateApi,
} from '../services/api';

function StatusBadge({ status, label }) {
  const style =
    status === 'BAHAYA'
      ? 'bg-coral-bg text-coral-text border-coral-danger/30'
      : status === 'DEAD_STOCK'
        ? 'bg-amber-bg text-amber-text border-amber-warn/30'
        : 'bg-emerald-bg text-emerald-text border-emerald-safe/30';

  return (
    <span
      role="status"
      className={`inline-flex items-center px-3 py-1 rounded-full border text-xs font-semibold whitespace-nowrap ${style}`}
    >
      {label}
    </span>
  );
}

function MarginTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const val = payload[0]?.value ?? 0;
  return (
    <div className="rounded-[10px] bg-[#141820] text-white px-3.5 py-2 shadow-xl border border-white/10 text-xs">
      <div className="font-bold tabular-nums">{Number(val).toFixed(1)}%</div>
      <div className="text-white/65">Hari {label}</div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const searchInputRef = useRef(null);
  const breakdownTitleId = useId();
  const tableHeadingId = useId();

  const [summary, setSummary] = useState(null);
  const [market, setMarket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [simHpp15, setSimHpp15] = useState(false);
  const [simAdmin8, setSimAdmin8] = useState(false);
  const [simulatingCrisis, setSimulatingCrisis] = useState(false);
  const [resettingDemo, setResettingDemo] = useState(false);
  const [runningAgent, setRunningAgent] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedSku, setSelectedSku] = useState(null);

  const fetchData = useCallback(async () => {
    try {
      const [sumRes, mktRes] = await Promise.all([
        dashboardApi.getSummary({
          hppBoostPct: simHpp15 ? 15 : 0,
          adminFeePct: simAdmin8 ? 8 : null,
        }),
        simulateApi.getMarketIndex(),
      ]);
      setSummary(sumRes);
      setMarket(mktRes);
    } catch (err) {
      showToast(err.message || 'Gagal memuat ringkasan dashboard', 'error');
    } finally {
      setLoading(false);
    }
  }, [simHpp15, simAdmin8, showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (searchParams.get('focusSearch') === '1') {
      searchInputRef.current?.focus();
    }
  }, [searchParams]);

  const handleTriggerCrisisHpp = async () => {
    setSimulatingCrisis(true);
    try {
      await simulateApi.hppSpike({ spike_pct: 15, sku_codes: ['BJK-03'] });
      showToast('Simulasi krisis HPP +15% diterapkan pada BJK-03', 'info');
      await fetchData();
    } catch (err) {
      showToast(err.message || 'Gagal simulasi krisis', 'error');
    } finally {
      setSimulatingCrisis(false);
    }
  };

  const handleResetDemo = async () => {
    setResettingDemo(true);
    try {
      await simulateApi.resetDemo();
      setSimHpp15(false);
      setSimAdmin8(false);
      showToast('15 SKU demo berhasil dikembalikan ke nilai awal', 'success');
      await fetchData();
    } catch (err) {
      showToast(err.message || 'Gagal mereset data demo', 'error');
    } finally {
      setResettingDemo(false);
    }
  };

  const handleRunAgent = async () => {
    if (runningAgent) return;
    setRunningAgent(true);
    try {
      const res = await agentApi.run();
      setSelectedSku(null);
      showToast('babari Agent selesai menganalisis — buka trace', 'success');
      navigate('/trace', { state: { runId: res.run_id } });
    } catch (err) {
      showToast(err.message || 'Gagal menjalankan agen', 'error');
    } finally {
      setRunningAgent(false);
    }
  };

  const skus = summary?.priority_skus || [];
  const filteredSkus = skus.filter((item) => {
    const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
    const needle = search.trim().toLowerCase();
    const matchesSearch =
      !needle ||
      item.sku_code.toLowerCase().includes(needle) ||
      item.name.toLowerCase().includes(needle) ||
      (item.supplier_name || '').toLowerCase().includes(needle);
    return matchesStatus && matchesSearch;
  });

  const liquidationPct = summary?.total_deadstock_retail_value_idr
    ? Math.min(
        100,
        Math.round(
          (summary.potential_liquidation_idr /
            summary.total_deadstock_retail_value_idr) *
            100
        )
      )
    : 75;

  const avgMargin = summary?.avg_margin_pct ?? 0;
  const minMargin = summary?.min_margin_pct ?? 15;
  const computedMarginStatus =
    summary?.margin_status ||
    (avgMargin < minMargin
      ? 'BAHAYA'
      : (summary?.low_margin_count ?? 0) > 0
        ? 'WASPADA'
        : 'SEHAT');

  const marketCommodities =
    market?.commodities || market?.indices || market?.items || [];

  return (
    <AppShell
      pendingCount={summary?.pending_approvals_count ?? 0}
      onDataUpdated={fetchData}
      onSearchClick={() => searchInputRef.current?.focus()}
    >
      <div className="flex flex-col gap-5">
        {/* Greeting Header matching monochrome reference image */}
        <header className="flex flex-wrap items-end justify-between gap-4 pt-1">
          <div className="flex flex-col gap-1">
            <span className="text-xl sm:text-2xl font-normal text-[#374151] leading-tight">
              Selamat datang,
            </span>
            <h1 className="text-3xl sm:text-[40px] font-bold tracking-tight text-[#12151C] leading-none">
              {summary?.store_name || user?.store_name || 'Kopi Senja'}!
            </h1>
            <div className="flex flex-wrap items-center gap-2 pt-1.5">
              <p className="text-sm text-light-on-surface-variant">
                Ringkasan kesehatan margin, stok, dan agen toko Anda hari ini.
              </p>
              <span className="px-2.5 py-0.5 rounded-full bg-[#ECEFF3] border border-[#DDE1E7] text-[11px] font-semibold text-[#374151]">
                {user?.business_type || 'UMKM F&B'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={resettingDemo}
              onClick={handleResetDemo}
              title="Kembalikan 15 SKU demo ke harga & HPP awal"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-[#F3F4F6] border border-[#E2E6EC] text-xs font-semibold text-[#374151] shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {resettingDemo ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>Reset Demo</span>
            </button>
          </div>
        </header>

        {/* Row 1: 4 Monochrome KPI Cards including compact HealthPulse3D */}
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* Card 1: Profit Diselamatkan */}
          <BentoCard className="p-5 flex flex-col justify-between gap-3 min-h-[168px]">
            <div className="flex items-center justify-between gap-2">
              <span className="w-9 h-9 rounded-[11px] bg-[#ECEFF3] text-[#1F242E] flex items-center justify-center shrink-0">
                <TrendingUp className="w-[18px] h-[18px]" aria-hidden="true" />
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#F3F4F6] border border-[#E5E7EB] text-[10.5px] font-semibold text-[#525866]">
                /bulan
              </span>
            </div>

            <div>
              <h2 className="text-xs font-medium text-light-on-surface-variant">
                Profit Diselamatkan
              </h2>
              <p className="text-2xl font-bold text-[#12151C] tabular-nums mt-0.5 tracking-tight">
                +
                <AnimatedNumber
                  value={summary?.recoverable_profit_idr ?? 0}
                  formatter={(v) => formatIDR(v)}
                />
              </p>
            </div>

            <div className="flex items-end justify-between gap-2">
              <span className="text-[11px] font-semibold text-emerald-text whitespace-nowrap">
                ↑ AI Autopilot
              </span>
              <svg
                viewBox="0 0 96 32"
                className="w-20 h-7 overflow-visible shrink-0"
                fill="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="kpiSparkFill1" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6B7280" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#E5E7EB" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M2 27 C 18 25, 28 16, 44 18 C 60 20, 72 9, 94 4 L 94 31 L 2 31 Z"
                  fill="url(#kpiSparkFill1)"
                />
                <path
                  d="M2 27 C 18 25, 28 16, 44 18 C 60 20, 72 9, 94 4"
                  stroke="#1F242E"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </BentoCard>

          {/* Card 2: Nilai Dead-Stock */}
          <BentoCard className="p-5 flex flex-col justify-between gap-3 min-h-[168px]">
            <div className="flex items-center justify-between gap-2">
              <span className="w-9 h-9 rounded-[11px] bg-[#ECEFF3] text-[#1F242E] flex items-center justify-center shrink-0">
                <PackageX className="w-[18px] h-[18px]" aria-hidden="true" />
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-bg text-amber-text border border-amber-warn/30 text-[10.5px] font-semibold whitespace-nowrap">
                {summary?.deadstock_count ?? 0} SKU Macet
              </span>
            </div>

            <div>
              <h2 className="text-xs font-medium text-light-on-surface-variant">
                Nilai Dead-Stock (&gt;{summary?.deadstock_days ?? 20} hr)
              </h2>
              <p className="text-2xl font-bold text-[#12151C] tabular-nums mt-0.5 tracking-tight">
                <AnimatedNumber
                  value={summary?.total_deadstock_value_idr ?? 0}
                  formatter={(v) => formatIDR(v)}
                />
              </p>
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px] text-light-outline">
                <span>Potensi Likuidasi</span>
                <span className="font-semibold text-[#1F242E] tabular-nums">
                  {liquidationPct}%
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#ECEFF3] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#1F242E] to-[#6B7280] transition-all duration-300"
                  style={{ width: `${liquidationPct}%` }}
                />
              </div>
            </div>
          </BentoCard>

          {/* Card 3: Rata-rata Margin + Quick Sim Toggles */}
          <BentoCard className="p-5 flex flex-col justify-between gap-3 min-h-[168px]">
            <div className="flex items-center justify-between gap-2">
              <span className="w-9 h-9 rounded-[11px] bg-[#ECEFF3] text-[#1F242E] flex items-center justify-center shrink-0">
                <Wallet className="w-[18px] h-[18px]" aria-hidden="true" />
              </span>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10.5px] font-semibold tabular-nums whitespace-nowrap ${
                  avgMargin < minMargin
                    ? 'bg-coral-bg text-coral-text border-coral-danger/30'
                    : (summary?.low_margin_count ?? 0) > 0
                      ? 'bg-amber-bg text-amber-text border-amber-warn/30'
                      : 'bg-emerald-bg text-emerald-text border-emerald-safe/30'
                }`}
              >
                {summary?.low_margin_count
                  ? `${summary.low_margin_count} Bahaya`
                  : 'Aman'}
              </span>
            </div>

            <div>
              <h2 className="text-xs font-medium text-light-on-surface-variant">
                Rata-rata Margin (Min {minMargin}%)
              </h2>
              <p className="text-2xl font-bold text-[#12151C] tabular-nums mt-0.5 tracking-tight">
                <AnimatedNumber
                  value={avgMargin}
                  formatter={(v) => `${v.toFixed(1)}%`}
                />
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                aria-pressed={simHpp15}
                onClick={() => setSimHpp15((v) => !v)}
                className={`px-2 py-1 rounded-full border text-[10.5px] font-semibold transition-all cursor-pointer tabular-nums active:scale-95 whitespace-nowrap ${
                  simHpp15
                    ? 'bg-[#181C24] text-white border-[#181C24] shadow-xs'
                    : 'bg-[#F3F4F6] border-[#E2E6EC] text-[#374151] hover:border-[#9CA3AF]'
                }`}
              >
                HPP +15%
              </button>
              <button
                type="button"
                aria-pressed={simAdmin8}
                onClick={() => setSimAdmin8((v) => !v)}
                className={`px-2 py-1 rounded-full border text-[10.5px] font-semibold transition-all cursor-pointer tabular-nums active:scale-95 whitespace-nowrap ${
                  simAdmin8
                    ? 'bg-[#181C24] text-white border-[#181C24] shadow-xs'
                    : 'bg-[#F3F4F6] border-[#E2E6EC] text-[#374151] hover:border-[#9CA3AF]'
                }`}
              >
                Admin 8%
              </button>
            </div>
          </BentoCard>

          {/* Card 4: Compact HealthPulse3D with On/Off toggle */}
          <HealthPulse3D
            marginStatus={computedMarginStatus}
            avgMarginPct={avgMargin}
            isSimulating={simHpp15 || simAdmin8}
          />
        </section>

        {/* Row 2: Monochrome Recharts Margin Overview + Dual-Layer Market Index */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Margin Overview Area Chart (8 cols) */}
          <BentoCard className="lg:col-span-8 p-6 flex flex-col justify-between gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-bold text-[#12151C]">
                  Pergerakan Rata-rata Margin Bersih
                </h2>
                <div className="flex items-baseline gap-2.5 mt-1">
                  <span className="text-2xl sm:text-3xl font-bold text-[#12151C] tabular-nums">
                    {avgMargin.toFixed(1)}%
                  </span>
                  <span className="text-xs font-medium text-light-on-surface-variant tabular-nums">
                    Guardrail aman ≥ {minMargin}%
                  </span>
                </div>
              </div>

              {(simHpp15 || simAdmin8) ? (
                <span className="px-3 py-1 rounded-full bg-[#181C24] text-white text-[11px] font-semibold">
                  Simulasi Aktif{simHpp15 ? ' • HPP +15%' : ''}{simAdmin8 ? ' • Admin 8%' : ''}
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full bg-[#F3F4F6] border border-[#E6E8EC] text-[11px] font-semibold text-[#525866]">
                  Tren Harian
                </span>
              )}
            </div>

            <div className="w-full h-52">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={summary?.margin_trend || []}
                  margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="babariGrayArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6B7280" stopOpacity={0.28} />
                      <stop offset="65%" stopColor="#D1D5DB" stopOpacity={0.12} />
                      <stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ECEFF3" vertical={false} />
                  <XAxis
                    dataKey="day"
                    tick={{ fill: '#717784', fontSize: 11 }}
                    axisLine={{ stroke: '#E6E8EC' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: '#717784', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<MarginTooltip />} />
                  <ReferenceLine
                    y={minMargin}
                    stroke="#9CA3AF"
                    strokeDasharray="5 5"
                  />
                  <Area
                    type="monotone"
                    dataKey="margin_pct"
                    stroke="#1F242E"
                    strokeWidth={2.5}
                    fill="url(#babariGrayArea)"
                    activeDot={{ r: 5, fill: '#141820', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </BentoCard>

          {/* Indeks Harga Bahan Pokok F&B (4 cols, ranked style matching Top Products) */}
          <BentoCard className="lg:col-span-4 p-6 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-bold text-[#12151C]">
                Indeks Bahan Pokok F&amp;B
              </h2>
              <span className="text-xs font-bold text-emerald-text tabular-nums">
                +{market?.overall_coffee_index_change_pct ?? 3.2}%
              </span>
            </div>

            <div className="flex flex-col gap-2.5 flex-1">
              {marketCommodities.slice(0, 3).map((item, idx) => {
                const changePct =
                  item.weekly_change_pct ?? item.monthly_change_pct ?? 0;
                const unitPrice = item.benchmark_price_idr ?? item.unit_price_idr;
                return (
                  <div
                    key={item.commodity_code || item.name || idx}
                    className="flex items-center justify-between gap-3 py-2 border-b border-[#ECEFF3] last:border-b-0"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-xs font-bold text-light-outline w-4 tabular-nums">
                        {idx + 1}
                      </span>
                      <div className="w-8 h-8 rounded-[10px] bg-[#F3F4F6] border border-[#E6E8EC] flex items-center justify-center text-[#374151] shrink-0">
                        <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#12151C] truncate">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-light-outline tabular-nums truncate">
                          {unitPrice
                            ? `${formatIDR(unitPrice)}${item.unit ? `/${item.unit}` : ''}`
                            : item.category || 'Referensi pasar'}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold tabular-nums whitespace-nowrap ${
                        changePct > 3.5 ? 'text-coral-text' : 'text-emerald-text'
                      }`}
                    >
                      {changePct >= 0 ? '+' : ''}
                      {changePct}%
                    </span>
                  </div>
                );
              })}

              {market?.internal_vs_market_alerts?.[0] && (
                <div className="rounded-[12px] bg-[#F3F4F6] border border-[#E2E6EC] p-3 text-[11px] text-light-on-surface-variant leading-relaxed">
                  <strong className="text-[#12151C]">
                    {market.internal_vs_market_alerts[0].sku_code}
                  </strong>{' '}
                  naik{' '}
                  <span className="text-coral-text font-semibold">
                    +{market.internal_vs_market_alerts[0].internal_hike_pct}%
                  </span>{' '}
                  vs pasar +{market.internal_vs_market_alerts[0].market_benchmark_pct}% (selisih +
                  {market.internal_vs_market_alerts[0].spread_pct}%).
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-[#ECEFF3]">
              <span className="text-[11px] text-light-outline">Uji krisis HPP DB:</span>
              <button
                type="button"
                disabled={simulatingCrisis}
                onClick={handleTriggerCrisisHpp}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1F242E] hover:underline cursor-pointer disabled:opacity-50"
              >
                <Flame className="w-3 h-3" aria-hidden="true" />
                <span>{simulatingCrisis ? 'Memicu...' : 'Picu Spike BJK-03'}</span>
              </button>
            </div>
          </BentoCard>
        </section>

        {/* Row 3: Obsidian Feature Banner + Recent Activity Summary (matching bottom row of reference image) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 babari-hero-card rounded-[22px] p-6 sm:p-7 text-white flex flex-col justify-between gap-5 min-h-[196px]">
            {/* Sculptural silver curve */}
            <svg
              viewBox="0 0 360 220"
              preserveAspectRatio="xMaxYMid slice"
              aria-hidden="true"
              className="pointer-events-none absolute right-0 bottom-0 h-full w-3/5 opacity-45"
              fill="none"
            >
              <path
                d="M120 220 C 165 110, 240 130, 360 20 L 360 220 Z"
                fill="url(#obsidianWave)"
              />
              <defs>
                <linearGradient id="obsidianWave" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#E5E7EB" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#6B7280" stopOpacity="0.08" />
                </linearGradient>
              </defs>
            </svg>

            <div className="relative z-10 flex flex-col gap-2.5">
              <BabariLogo darkHero size="sm" showTagline={false} />
              <h2 className="text-xl sm:text-2xl font-bold leading-snug tracking-tight max-w-xs">
                Lindungi Profit dengan babari Agent
              </h2>
              <p className="text-xs text-white/70 max-w-xs">
                Audit margin otomatis, usulan bundling dead-stock, dan draf RFQ supplier dalam satu klik.
              </p>
            </div>

            <div className="relative z-10">
              <TactileButton
                variant="secondary"
                onClick={handleRunAgent}
                disabled={runningAgent}
                className="bg-white text-[#12151C] border-white hover:bg-[#ECEFF3] px-5 py-2.5 text-xs font-semibold shadow-sm"
              >
                {runningAgent ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{runningAgent ? 'Agen Menganalisis...' : 'Jalankan Agent'}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </TactileButton>
            </div>
          </div>

          <BentoCard className="lg:col-span-7 p-6 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-bold text-[#12151C]">
                Status Eksekusi &amp; Antrean
              </h2>
              <Link
                to="/audit"
                className="text-xs font-semibold text-[#374151] hover:text-[#12151C] inline-flex items-center gap-1"
              >
                Lihat Log
                <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-[14px] bg-[#F3F4F6] border border-[#E6E8EC] p-4 flex flex-col gap-1">
                <div className="flex items-center justify-between text-xs text-light-on-surface-variant">
                  <span>Intervensi Sukses</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-safe" aria-hidden="true" />
                </div>
                <div className="text-2xl font-bold text-[#12151C] tabular-nums">
                  {summary?.executed_actions_count ?? 0}
                </div>
                <span className="text-[11px] text-light-outline">Tercatat di Audit Log</span>
              </div>

              <Link
                to="/approvals"
                className="rounded-[14px] bg-[#F3F4F6] hover:bg-[#ECEFF3] border border-[#E6E8EC] p-4 flex flex-col gap-1 transition-colors"
              >
                <div className="flex items-center justify-between text-xs text-light-on-surface-variant">
                  <span>Menunggu Approval</span>
                  <Activity className="w-4 h-4 text-[#1F242E]" aria-hidden="true" />
                </div>
                <div className="text-2xl font-bold text-[#12151C] tabular-nums">
                  {summary?.pending_approvals_count ?? 0}
                </div>
                <span className="text-[11px] text-[#374151] font-medium">Buka Approval Gate →</span>
              </Link>

              <Link
                to="/storefront"
                className="rounded-[14px] bg-[#F3F4F6] hover:bg-[#ECEFF3] border border-[#E6E8EC] p-4 flex flex-col gap-1 transition-colors"
              >
                <div className="flex items-center justify-between text-xs text-light-on-surface-variant">
                  <span>Total SKU Aktif</span>
                  <Sparkles className="w-4 h-4 text-[#374151]" aria-hidden="true" />
                </div>
                <div className="text-2xl font-bold text-[#12151C] tabular-nums">
                  {summary?.total_skus ?? skus.length}
                </div>
                <span className="text-[11px] text-[#374151] font-medium">Kelola Menu &amp; POS →</span>
              </Link>
            </div>
          </BentoCard>
        </section>

        {/* Row 4: Priority SKU Table */}
        <BentoCard interactive={false} className="p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id={tableHeadingId} className="text-[16px] font-bold text-[#12151C]">
                Kesehatan Margin SKU Prioritas ({filteredSkus.length})
              </h2>
              <p className="text-xs text-light-on-surface-variant">
                Klik baris SKU untuk melihat breakdown deterministik rumus margin bersih.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-light-outline absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="search"
                  aria-label="Cari kode atau nama SKU"
                  placeholder="Cari SKU / produk..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-full border border-[#E2E6EC] bg-white text-xs text-[#12151C] placeholder:text-light-outline w-44 sm:w-52"
                />
              </div>

              <div className="flex items-center gap-1 p-1 rounded-full bg-[#F3F4F6] border border-[#E6E8EC]">
                {[
                  { key: 'ALL', label: 'Semua' },
                  { key: 'BAHAYA', label: 'Bahaya' },
                  { key: 'DEAD_STOCK', label: 'Dead-Stock' },
                  { key: 'AMAN', label: 'Aman' },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setStatusFilter(f.key)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                      statusFilter === f.key
                        ? 'bg-[#181C24] text-white'
                        : 'text-light-on-surface-variant hover:text-[#12151C]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby={tableHeadingId}
            className="w-full overflow-x-auto rounded-[14px] border border-[#E6E8EC] bg-white"
          >
            <table className="w-full text-left border-collapse">
              <caption className="visually-hidden">
                Daftar kesehatan margin dan status stok seluruh SKU toko
              </caption>
              <thead className="bg-[#F3F4F6] border-b border-[#E6E8EC] text-xs font-semibold text-light-on-surface-variant">
                <tr>
                  <th scope="col" className="px-4 py-3">SKU</th>
                  <th scope="col" className="px-4 py-3">Nama Produk</th>
                  <th scope="col" className="px-4 py-3">HPP Modal</th>
                  <th scope="col" className="px-4 py-3">Harga Jual</th>
                  <th scope="col" className="px-4 py-3">Admin %</th>
                  <th scope="col" className="px-4 py-3">Margin Bersih %</th>
                  <th scope="col" className="px-4 py-3">Stok</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEFF3] text-sm">
                {loading && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-light-outline text-xs">
                      Memuat data SKU deterministik...
                    </td>
                  </tr>
                )}
                {!loading && filteredSkus.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-light-outline text-xs">
                      Tidak ada SKU yang cocok dengan filter pencarian.
                    </td>
                  </tr>
                )}
                {filteredSkus.map((sku) => (
                  <tr
                    key={sku.id}
                    onClick={() => setSelectedSku(sku)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedSku(sku);
                      }
                    }}
                    tabIndex={0}
                    className="hover:bg-[#F3F4F6] focus-visible:bg-[#ECEFF3] transition-colors duration-150 cursor-pointer"
                  >
                    <td className="px-4 py-3 font-mono text-xs text-light-on-surface-variant">
                      {sku.sku_code}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#12151C]">
                      <div>{sku.name}</div>
                      {sku.is_bundled && (
                        <span className="text-[11px] font-semibold text-[#374151]">
                          ✦ Auto-Bundle Aktif
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[#12151C]">
                      {formatIDR(sku.effective_hpp)}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[#12151C]">
                      {formatIDR(sku.selling_price)}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[#12151C]">
                      {sku.effective_admin_fee_pct}%
                    </td>
                    <td
                      className={`px-4 py-3 tabular-nums font-semibold ${
                        sku.is_low_margin ? 'text-coral-text' : 'text-[#12151C]'
                      }`}
                    >
                      {sku.margin_pct.toFixed(1)}%
                    </td>
                    <td className="px-4 py-3 tabular-nums text-light-on-surface-variant">
                      {sku.stock} pcs
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={sku.status} label={sku.status_label} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </BentoCard>
      </div>

      {/* Margin Breakdown Modal */}
      <ModalDialog
        open={Boolean(selectedSku)}
        onClose={() => setSelectedSku(null)}
        titleId={breakdownTitleId}
        title={
          selectedSku
            ? `Breakdown Margin — ${selectedSku.sku_code} (${selectedSku.name})`
            : 'Breakdown Margin SKU'
        }
        subtitle="Audit deterministik Python (0% halusinasi LLM)"
      >
        {selectedSku && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-[12px] bg-[#F3F4F6] p-3">
                <div className="text-[11px] text-light-outline">Harga Jual</div>
                <div className="text-sm font-bold tabular-nums text-[#12151C]">
                  {formatIDR(selectedSku.selling_price)}
                </div>
              </div>
              <div className="rounded-[12px] bg-[#F3F4F6] p-3">
                <div className="text-[11px] text-light-outline">HPP Modal</div>
                <div className="text-sm font-bold tabular-nums text-[#12151C]">
                  {formatIDR(selectedSku.effective_hpp)}
                </div>
              </div>
              <div className="rounded-[12px] bg-[#F3F4F6] p-3">
                <div className="text-[11px] text-light-outline">
                  Biaya Admin ({selectedSku.effective_admin_fee_pct}%)
                </div>
                <div className="text-sm font-bold tabular-nums text-[#12151C]">
                  {formatIDR(selectedSku.admin_fee_idr)}
                </div>
              </div>
              <div
                className={`rounded-[12px] p-3 ${
                  selectedSku.is_low_margin ? 'bg-coral-bg' : 'bg-emerald-bg'
                }`}
              >
                <div className="text-[11px] text-light-on-surface-variant">
                  Margin Bersih
                </div>
                <div
                  className={`text-sm font-bold tabular-nums ${
                    selectedSku.is_low_margin ? 'text-coral-text' : 'text-emerald-text'
                  }`}
                >
                  {formatIDR(selectedSku.margin_bersih)} ({selectedSku.margin_pct.toFixed(2)}%)
                </div>
              </div>
            </div>

            <div className="babari-obsidian-code rounded-[14px] p-4 font-mono text-xs text-white/95 leading-relaxed overflow-x-auto">
              <div className="text-[#9CA3AF] mb-1">// Formula Deterministik babari</div>
              <div>
                margin_bersih = {selectedSku.selling_price} - {selectedSku.effective_hpp} - (
                {selectedSku.selling_price} * {selectedSku.effective_admin_fee_pct} / 100) ={' '}
                <span className="text-white font-semibold">
                  {formatIDR(selectedSku.margin_bersih)}
                </span>
              </div>
              <div>
                margin_pct = ({selectedSku.margin_bersih} / {selectedSku.selling_price}) * 100 ={' '}
                <span className="text-white font-semibold">
                  {selectedSku.margin_pct.toFixed(2)}%
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-light-on-surface-variant bg-[#F3F4F6] rounded-[12px] px-4 py-3">
              <span>
                Supplier: <strong className="text-[#12151C]">{selectedSku.supplier_name || '-'}</strong>
              </span>
              <span>
                Umur Stok Macet: <strong className="text-[#12151C]">{selectedSku.days_unsold} hari</strong>
              </span>
              {selectedSku.hpp_change_pct !== null && (
                <span>
                  Perubahan HPP:{' '}
                  <strong
                    className={
                      selectedSku.hpp_change_pct > 0 ? 'text-coral-text' : 'text-emerald-text'
                    }
                  >
                    {selectedSku.hpp_change_pct > 0 ? '+' : ''}
                    {selectedSku.hpp_change_pct}%
                  </strong>
                </span>
              )}
            </div>

            {(selectedSku.is_low_margin || selectedSku.is_deadstock) && (
              <div className="flex items-center justify-between gap-3 rounded-[12px] bg-amber-bg/70 border border-amber-warn/35 px-4 py-3 text-xs text-amber-text">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    SKU ini melanggar guardrail toko. Jalankan babari Agent untuk menyusun solusi aman.
                  </span>
                </div>
                <TactileButton
                  variant="primary"
                  onClick={handleRunAgent}
                  disabled={runningAgent}
                  className="px-4 py-2 text-xs shrink-0"
                >
                  <Activity className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                  <span>{runningAgent ? 'Memproses...' : 'Jalankan Agent'}</span>
                </TactileButton>
              </div>
            )}
          </div>
        )}
      </ModalDialog>
    </AppShell>
  );
}
