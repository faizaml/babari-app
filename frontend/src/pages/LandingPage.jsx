import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  ArrowRight,
  Calculator,
  ChevronRight,
  ChevronsRight,
  Menu,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import BabariLogo from '../components/BabariLogo';
import BabariLogo3D from '../components/BabariLogo3D';
import {
  FooterParticleCanvas,
  HeroDotMatrixCanvas,
  WelcomeBootPreloader,
} from '../components/WelcomeDotMatrixCanvas';
import {
  DialSimulatorSection,
  HeroToPortalTheater,
  NodeGraphAndPedestalsSection,
} from '../components/WelcomeInteractiveSections';
import {
  RollingNumber,
  Section3DTransition,
  SpotlightTiltCard,
  StaggerContainer,
  StaggerItem,
} from '../components/WelcomeMotionPrimitives';
import { useAuth } from '../context/AuthContext';

const NAV_LINKS = [
  { id: 'integrasi', label: 'Produk' },
  { id: 'simulasi', label: 'Simulasi' },
  { id: 'bandingkan', label: 'Bandingkan' },
  { id: 'kontrol', label: 'Kontrol AI' },
  { id: 'memori', label: 'Memori' },
];

const SCENARIOS = [
  {
    id: 'hpp',
    label: 'HPP Bahan +15%',
    prompt: 'Bagaimana jika harga bahan baku kopi / tepung / minyak naik +15%?',
    scanBadge: 'Dampak Kas +Rp 1,49 Jt',
    summaryText: 'margin bersih terjaga ≥ 15% • RFQ terkirim ke Telegram • tercatat di Audit Log',
    metrics: [
      {
        title: 'Margin Terdampak',
        num: -6.4,
        suffix: 'pp',
        decimals: 1,
        basePath: 'M2 12 C16 8, 28 16, 44 12 C58 8, 72 15, 86 11',
        activePath: 'M2 8 C16 14, 24 6, 38 15 C52 24, 62 16, 72 23 C78 27, 82 22, 86 25',
        offset: 'lg:-translate-y-2',
        stemH: 'h-12',
      },
      {
        title: 'Harga Usulan',
        num: 8.2,
        signed: true,
        suffix: '%',
        decimals: 1,
        basePath: 'M2 22 C18 18, 30 24, 46 18 C60 14, 72 20, 86 15',
        activePath: 'M2 24 C16 19, 26 26, 40 15 C54 6, 64 16, 76 7 C80 4, 83 6, 86 4',
        offset: 'lg:-translate-y-8',
        stemH: 'h-16',
      },
      {
        title: 'Menu Terpantau',
        num: 15,
        suffix: ' SKU',
        decimals: 0,
        basePath: 'M2 18 C18 14, 30 21, 46 16 C60 12, 72 19, 86 15',
        activePath: 'M2 20 C14 14, 24 23, 38 15 C52 8, 62 18, 74 9 C80 5, 83 9, 86 6',
        offset: 'lg:-translate-y-5',
        stemH: 'h-14',
      },
      {
        title: 'Potensi Untung',
        num: 1.49,
        signed: true,
        prefix: 'Rp ',
        suffix: ' Jt',
        decimals: 2,
        basePath: 'M2 24 C18 20, 32 26, 48 19 C62 14, 74 20, 86 15',
        activePath: 'M2 26 C16 20, 26 25, 42 14 C56 6, 66 15, 78 6 C82 3, 84 5, 86 3',
        offset: 'lg:translate-y-1',
        stemH: 'h-10',
      },
    ],
    ripple: [
      {
        step: 'PEMICU',
        stage: 'Sinyal HPP/Stok',
        metric: '+15,1%',
        title: 'Anomali nota supplier',
        meta: 'Indeks pasar hanya +3,2%',
        code: '<signal>\nsource: supplier_nota\ndelta: +15.1%\nmarket: +3.2%\n</signal>',
        spark: 'M2 24 C16 20, 24 26, 38 16 C52 8, 62 16, 74 7 C80 3, 83 6, 86 4',
      },
      {
        step: 'TAHAP 1',
        stage: 'Audit Margin Python',
        metric: '7,5% – 13,2%',
        title: '3 menu di bawah batas',
        meta: 'Biji Kopi, Oat Milk, Robusta',
        code: '<margin_engine>\nfloor: 15.0%\nflagged: 3 skus\nprecision: exact\n</margin_engine>',
        spark: 'M2 7 C16 12, 24 6, 40 16 C54 24, 64 16, 76 23 C80 26, 83 22, 86 24',
      },
      {
        step: 'TAHAP 2',
        stage: 'Approval Gate Web',
        metric: 'PENDING',
        title: 'Tunggu setujui pemilik',
        meta: 'Harga & draf RFQ dapat diedit',
        code: '<approval_gate>\nstate: PENDING_APPROVAL\nlock: owner_required\neditable: true\n</approval_gate>',
        spark: 'M2 18 C16 11, 28 23, 44 14 C58 7, 68 18, 86 10',
      },
      {
        step: 'TAHAP 3',
        stage: 'Storefront + RFQ + Log',
        metric: '+Rp 1,49 Jt',
        title: 'Eksekusi & audit penuh',
        meta: 'Harga live, Telegram & CSV',
        code: '<executed>\npos_sync: ok\ntelegram_rfq: sent\naudit_log: recorded\n</executed>',
        spark: 'M2 25 C16 19, 28 25, 42 13 C56 5, 66 15, 78 6 C82 3, 84 5, 86 3',
      },
    ],
  },
  {
    id: 'deadstock',
    label: 'Stok Macet 20 Hari',
    prompt: 'Apa dampaknya jika sirup, selai bakery, atau buah segar macet > 20 hari?',
    scanBadge: 'Kas Cair +Rp 575 Rb',
    summaryText: 'kas macet mencair Rp 575.000 • bebas risiko basi • performa stok tercatat otomatis',
    metrics: [
      {
        title: 'Modal Tertahan',
        num: 1.27,
        prefix: 'Rp ',
        suffix: ' Jt',
        decimals: 2,
        basePath: 'M2 14 C18 10, 32 18, 48 13 C62 9, 72 16, 86 12',
        activePath: 'M2 10 C16 16, 26 8, 42 18 C56 26, 66 18, 86 25',
        offset: 'lg:-translate-y-2',
        stemH: 'h-12',
      },
      {
        title: 'Diskon Promo',
        num: -13.3,
        suffix: '%',
        decimals: 1,
        basePath: 'M2 18 C18 14, 30 22, 46 16 C60 12, 72 18, 86 14',
        activePath: 'M2 24 C16 18, 28 23, 44 13 C58 7, 68 15, 86 9',
        offset: 'lg:-translate-y-8',
        stemH: 'h-16',
      },
      {
        title: 'Putaran Stok',
        num: 2.8,
        suffix: '×',
        decimals: 1,
        basePath: 'M2 22 C18 18, 30 24, 46 18 C60 14, 72 20, 86 16',
        activePath: 'M2 24 C14 19, 26 24, 40 13 C54 6, 66 16, 78 7 C82 4, 84 6, 86 4',
        offset: 'lg:-translate-y-5',
        stemH: 'h-14',
      },
      {
        title: 'Kas Kembali Cair',
        num: 575,
        signed: true,
        prefix: 'Rp ',
        suffix: ' Rb',
        decimals: 0,
        basePath: 'M2 24 C18 19, 32 25, 48 18 C62 13, 72 19, 86 15',
        activePath: 'M2 26 C16 20, 26 24, 42 13 C56 6, 66 14, 78 6 C82 3, 84 5, 86 3',
        offset: 'lg:translate-y-1',
        stemH: 'h-10',
      },
    ],
    ripple: [
      {
        step: 'PEMICU',
        stage: 'Sinyal HPP/Stok',
        metric: '25 Hari',
        title: 'Stok tak terjual > 20 hari',
        meta: 'Sirup Karamel & Bubuk Matcha',
        code: '<signal>\nsku: SRP-02, TCH-11\ndays_unsold: 25\nthreshold: 20d\n</signal>',
        spark: 'M2 22 C16 16, 28 24, 42 14 C56 6, 66 15, 86 6',
      },
      {
        step: 'TAHAP 1',
        stage: 'Audit Margin Python',
        metric: 'Rp 130 Rb',
        title: 'Cek titik impas bundling',
        meta: 'Tetap untung setelah diskon',
        code: '<margin_engine>\nbundle_price: 130000\ndiscount: -13.3%\nnet_profit: positive\n</margin_engine>',
        spark: 'M2 21 C16 14, 28 22, 44 13 C58 7, 70 16, 86 9',
      },
      {
        step: 'TAHAP 2',
        stage: 'Approval Gate Web',
        metric: 'Editable',
        title: 'Preset -10% / -15% / -20%',
        meta: 'Pemilik bebas sesuaikan harga',
        code: '<approval_gate>\npresets: [-10,-15,-20]\nmode: owner_review\nauto_run: false\n</approval_gate>',
        spark: 'M2 17 C16 12, 28 21, 44 14 C58 8, 70 16, 86 8',
      },
      {
        step: 'TAHAP 3',
        stage: 'Storefront + RFQ + Log',
        metric: '+Rp 575 Rb',
        title: 'Auto-Bundle live di kasir',
        meta: 'Stok berkurang otomatis',
        code: '<executed>\nbundle_banner: live\ncash_unlocked: 575000\naudit_log: recorded\n</executed>',
        spark: 'M2 25 C16 20, 26 24, 42 13 C56 5, 68 14, 78 6 C82 3, 84 5, 86 3',
      },
    ],
  },
  {
    id: 'bundle',
    label: 'Paket Bundling',
    prompt: 'Pasangkan menu terlaris dengan stok lambat untuk naikkan nilai belanja?',
    scanBadge: 'Tambahan Laba +Rp 2,14 Jt',
    summaryText: 'auto-bundle tayang di katalog • nilai struk naik +24% • audit tercatat lengkap',
    metrics: [
      {
        title: 'Nilai per Struk',
        num: 24,
        signed: true,
        suffix: '%',
        decimals: 0,
        basePath: 'M2 22 C18 18, 30 24, 46 17 C60 12, 72 19, 86 15',
        activePath: 'M2 25 C16 19, 26 24, 40 13 C54 5, 66 15, 78 6 C82 3, 84 5, 86 3',
        offset: 'lg:-translate-y-2',
        stemH: 'h-12',
      },
      {
        title: 'Untung Paket',
        num: 21.6,
        suffix: '%',
        decimals: 1,
        basePath: 'M2 19 C18 14, 30 22, 46 16 C60 11, 72 18, 86 14',
        activePath: 'M2 22 C14 16, 26 23, 42 13 C56 6, 68 15, 86 6',
        offset: 'lg:-translate-y-8',
        stemH: 'h-16',
      },
      {
        title: 'Stok Terurai',
        num: 10,
        suffix: ' pcs',
        decimals: 0,
        basePath: 'M2 23 C18 18, 32 24, 48 18 C62 13, 72 19, 86 16',
        activePath: 'M2 24 C16 18, 28 23, 44 12 C58 5, 68 14, 78 6 C82 3, 84 5, 86 3',
        offset: 'lg:-translate-y-5',
        stemH: 'h-14',
      },
      {
        title: 'Tambahan Laba',
        num: 2.14,
        signed: true,
        prefix: 'Rp ',
        suffix: ' Jt',
        decimals: 2,
        basePath: 'M2 24 C18 19, 32 25, 48 18 C62 13, 72 19, 86 15',
        activePath: 'M2 26 C16 20, 26 25, 42 13 C56 5, 66 13, 78 5 C82 2, 84 4, 86 2',
        offset: 'lg:translate-y-1',
        stemH: 'h-10',
      },
    ],
    ripple: [
      {
        step: 'PEMICU',
        stage: 'Sinyal HPP/Stok',
        metric: '2× Pairing',
        title: 'Pola menu pelengkap',
        meta: 'Kopi Susu + Matcha / Risoles',
        code: '<signal>\npair: best_seller + slow\ncategory: fnb_combo\nconfidence: high\n</signal>',
        spark: 'M2 23 C16 17, 28 23, 42 14 C56 7, 68 16, 86 7',
      },
      {
        step: 'TAHAP 1',
        stage: 'Audit Margin Python',
        metric: '21,6%',
        title: 'Simulasi untung paket',
        meta: 'Aman di atas batas minimal 15%',
        code: '<margin_engine>\nbundle_margin: 21.6%\nmin_guardrail: 15.0%\nstatus: SAFE\n</margin_engine>',
        spark: 'M2 22 C16 16, 28 22, 44 13 C58 6, 70 15, 86 6',
      },
      {
        step: 'TAHAP 2',
        stage: 'Approval Gate Web',
        metric: '1-Klik',
        title: 'Konfirmasi pemilik toko',
        meta: 'Tidak tayang tanpa persetujuan',
        code: '<approval_gate>\naction: publish_bundle\nrequire_click: true\nrollback: ready\n</approval_gate>',
        spark: 'M2 18 C16 12, 28 21, 44 13 C58 7, 70 15, 86 8',
      },
      {
        step: 'TAHAP 3',
        stage: 'Storefront + RFQ + Log',
        metric: '+Rp 2,14 Jt',
        title: 'Katalog & kasir aktif',
        meta: 'Potong stok otomatis saat bayar',
        code: '<executed>\nstorefront: live\nstock_sync: realtime\naudit_log: recorded\n</executed>',
        spark: 'M2 25 C16 19, 26 24, 42 12 C56 5, 68 13, 78 5 C82 2, 84 4, 86 2',
      },
    ],
  },
];

const COMPARE_CARDS = [
  {
    id: 'a',
    tag: 'SKENARIO A',
    title: 'Naik Harga Penuh +15%',
    value: '+Rp 1,24 Jt',
    sub: 'dampak kas • 30 hari',
    rows: [
      ['Omzet', '+6,2%'],
      ['Volume Pesanan', '-8,1%'],
      ['Risiko Pelanggan', 'Tinggi'],
    ],
  },
  {
    id: 'b',
    tag: 'SKENARIO B',
    recommended: true,
    title: 'Naik +8% + Bundling & Nego Supplier',
    value: '+Rp 2,14 Jt',
    sub: 'dampak kas • keseimbangan terbaik',
    rows: [
      ['Omzet', '+12,4%'],
      ['Volume Pesanan', '+2,1%'],
      ['Risiko Pelanggan', 'Sedang'],
    ],
  },
  {
    id: 'c',
    tag: 'SKENARIO C',
    title: 'Tahan Harga, Pangkas Promo',
    value: '+Rp 680 Rb',
    sub: 'dampak kas • margin tipis',
    rows: [
      ['Omzet', '+1,8%'],
      ['Margin Bersih', '+3,0%'],
      ['Risiko Pelanggan', 'Rendah'],
    ],
  },
];

const MEMORY_NODES = [
  { id: 'd0', x: 180, y: 252, label: 'Keputusan: Harga +8%' },
  { id: 'd7', x: 375, y: 198, label: 'Hari 7 • +2,1%' },
  { id: 'd14', x: 565, y: 148, label: 'Hari 14 • +4,0%' },
  { id: 'd30', x: 755, y: 96, label: 'Hari 30 • +5,9%' },
];

function HeroMetricScrubItem({ idx, progress, disableFX, className = '', children }) {
  const fallback = useMotionValue(0);
  const src = progress || fallback;
  const y = useTransform(src, [0, 0.15], [0, -10 - idx * 5]);

  return (
    <motion.div
      style={disableFX || !progress ? undefined : { y, willChange: 'transform' }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function RippleScrubCard({ idx, progress, disableFX, className = '', children }) {
  const start = 0.08 + idx * 0.15;
  const end = Math.min(1, start + 0.34);
  const y = useTransform(progress, [start, end], [30, 0]);
  const scale = useTransform(progress, [start, end], [0.95, 1]);

  return (
    <motion.div
      style={disableFX ? undefined : { y, scale, willChange: 'transform' }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function CompareScrubCard({ idx, progress, disableFX, className = '', children }) {
  const start = idx === 1 ? 0.08 : 0.14 + (idx === 2 ? 0.06 : 0);
  const end = Math.min(1, start + 0.56);
  const fromX = idx === 0 ? -32 : idx === 2 ? 32 : 0;
  const fromY = idx === 1 ? 44 : 32;
  const fromScale = idx === 1 ? 0.93 : 0.96;

  const x = useTransform(progress, [start, end], [fromX, 0]);
  const y = useTransform(progress, [start, end], [fromY, 0]);
  const scale = useTransform(progress, [start, end], [fromScale, 1]);
  const opacity = useTransform(progress, [start, Math.min(1, start + 0.42)], [0.16, 1]);

  return (
    <motion.div
      style={disableFX ? undefined : { x, y, scale, opacity, willChange: 'transform, opacity' }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function MemoryMilestoneNode({ node, idx, active, progress, disableFX, onSelect }) {
  const start = 0.14 + idx * 0.16;
  const end = start + 0.14;
  const opacity = useTransform(progress, [start, end], [0, 1]);
  const scale = useTransform(progress, [start, end], [0.72, 1]);

  return (
    <motion.g
      onMouseEnter={onSelect}
      onClick={onSelect}
      style={
        disableFX
          ? { transformOrigin: `${node.x}px ${node.y}px` }
          : {
              opacity,
              scale,
              transformOrigin: `${node.x}px ${node.y}px`,
            }
      }
      className="cursor-pointer"
    >
      {active && (
        <circle
          cx={node.x}
          cy={node.y}
          r="14"
          fill="rgba(255,255,255,0.14)"
          stroke="rgba(255,255,255,0.4)"
        />
      )}
      <circle cx={node.x} cy={node.y} r="5.5" fill="#FFFFFF" />
      <rect
        x={node.x - 66}
        y={node.y - 36}
        width="132"
        height="22"
        rx="11"
        fill={active ? '#FFFFFF' : '#161B26'}
        stroke="rgba(255,255,255,0.22)"
      />
      <text
        x={node.x}
        y={node.y - 21}
        textAnchor="middle"
        fill={active ? '#0A0C10' : '#E2E8F0'}
        fontSize="10.5"
        fontWeight="600"
      >
        {node.label}
      </text>
    </motion.g>
  );
}

export default function LandingPage() {
  const { isAuthenticated } = useAuth();

  const [preloaderDone, setPreloaderDone] = useState(false);
  const [scenarioId, setScenarioId] = useState('hpp');
  const [heroPulse, setHeroPulse] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [paused, setPaused] = useState(() => {
    if (typeof navigator === 'undefined') return false;
    const cores = navigator.hardwareConcurrency;
    const mem = navigator.deviceMemory;
    return (typeof cores === 'number' && cores <= 2) || (typeof mem === 'number' && mem <= 2);
  });
  const [scanId, setScanId] = useState(0);
  const [activeStep, setActiveStep] = useState(-1);
  const [selectedCompare, setSelectedCompare] = useState('b');
  const [hoveredCompare, setHoveredCompare] = useState(null);
  const [bundleDiscount, setBundleDiscount] = useState(-13);
  const [activeMemNode, setActiveMemNode] = useState('d30');
  const [footerMode, setFooterMode] = useState('auto');
  const [reducedMotion, setReducedMotion] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );

  // Living navbar state (adaptive dark/light + scroll-spy + smart auto-hide)
  const [activeNavId, setActiveNavId] = useState(null);
  const [navIsLight, setNavIsLight] = useState(false);
  const [navHidden, setNavHidden] = useState(false);
  const lastScrollYRef = useRef(0);
  const navHoldUntilRef = useRef(0);

  const { scrollYProgress } = useScroll();
  const navProgressScale = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 28,
    mass: 0.22,
  });

  // Hero typewriter auto-cycling state
  const [autoCyclePaused, setAutoCyclePaused] = useState(false);
  const [customInput, setCustomInput] = useState(null);
  const [typedPrompt, setTypedPrompt] = useState('');
  const [typePhase, setTypePhase] = useState('typing'); // 'typing' | 'pausing' | 'deleting'

  // Section refs & scroll-scrubbed timelines
  const rippleRef = useRef(null);
  const compareRef = useRef(null);
  const kontrolRef = useRef(null);
  const memRef = useRef(null);
  const footerRef = useRef(null);
  const rippleTimersRef = useRef([]);
  const [scrollRippleStep, setScrollRippleStep] = useState(-1);

  const { scrollYProgress: rippleProgress } = useScroll({
    target: rippleRef,
    offset: ['start 0.80', 'end 0.56'],
  });
  const rippleSmooth = useSpring(rippleProgress, { stiffness: 90, damping: 22, mass: 0.8 });
  const beamLeft = useTransform(rippleSmooth, [0.1, 0.86], ['0%', '100%']);
  const beamOpacity = useTransform(rippleSmooth, [0.08, 0.14, 0.82, 0.9], [0, 1, 1, 0]);

  useMotionValueEvent(rippleSmooth, 'change', (v) => {
    const next = v >= 0.82 ? 4 : v >= 0.7 ? 3 : v >= 0.52 ? 2 : v >= 0.33 ? 1 : v >= 0.14 ? 0 : -1;
    setScrollRippleStep((prev) => (prev === next ? prev : next));
  });

  const { scrollYProgress: compareProgress } = useScroll({
    target: compareRef,
    offset: ['start 0.88', 'start 0.26'],
  });
  const compareSmooth = useSpring(compareProgress, { stiffness: 90, damping: 22, mass: 0.8 });

  const { scrollYProgress: kontrolProgress } = useScroll({
    target: kontrolRef,
    offset: ['start 0.88', 'start 0.26'],
  });
  const kontrolSmooth = useSpring(kontrolProgress, { stiffness: 90, damping: 22, mass: 0.8 });
  const kontrolCardY = useTransform(kontrolSmooth, [0.08, 0.86], [40, 0]);
  const kontrolCardScale = useTransform(kontrolSmooth, [0.08, 0.86], [0.95, 1]);
  const kontrolCardOpacity = useTransform(kontrolSmooth, [0.08, 0.72], [0.15, 1]);

  const { scrollYProgress: memProgress } = useScroll({
    target: memRef,
    offset: ['start 0.84', 'end 0.62'],
  });
  const memSmooth = useSpring(memProgress, { stiffness: 90, damping: 22, mass: 0.8 });
  const memCurvePath = useTransform(memSmooth, [0.08, 0.78], [0, 1]);
  const memAreaOpacity = useTransform(memSmooth, [0.18, 0.82], [0, 1]);
  const memCard0Y = useTransform(memSmooth, [0.12, 0.54], [28, 0]);
  const memCard0Opacity = useTransform(memSmooth, [0.12, 0.48], [0.15, 1]);
  const memCard1Y = useTransform(memSmooth, [0.24, 0.68], [28, 0]);
  const memCard1Opacity = useTransform(memSmooth, [0.24, 0.6], [0.15, 1]);
  const memCard2Y = useTransform(memSmooth, [0.36, 0.8], [28, 0]);
  const memCard2Opacity = useTransform(memSmooth, [0.36, 0.72], [0.15, 1]);
  const memBar1Proj = useTransform(memSmooth, [0.22, 0.64], [0, 1]);
  const memBar1Real = useTransform(memSmooth, [0.3, 0.74], [0, 1]);
  const memBar2Proj = useTransform(memSmooth, [0.36, 0.78], [0, 1]);
  const memBar2Real = useTransform(memSmooth, [0.48, 0.9], [0, 1]);

  const { scrollYProgress: footerProgress } = useScroll({
    target: footerRef,
    offset: ['start 0.92', 'start 0.42'],
  });
  const footerSmooth = useSpring(footerProgress, { stiffness: 90, damping: 22, mass: 0.8 });
  const footerCtaY = useTransform(footerSmooth, [0, 0.72], [30, 0]);
  const footerCtaOpacity = useTransform(footerSmooth, [0, 0.62], [0.15, 1]);
  const footerCanvasY = useTransform(footerSmooth, [0.12, 0.88], [32, 0]);
  const footerCanvasScale = useTransform(footerSmooth, [0.12, 0.88], [0.95, 1]);
  const footerCanvasOpacity = useTransform(footerSmooth, [0.12, 0.75], [0.15, 1]);

  const scenario = SCENARIOS.find((s) => s.id === scenarioId) || SCENARIOS[0];
  const isSafeDiscount = bundleDiscount <= -10 && bundleDiscount >= -15;
  const disableFX = paused || reducedMotion;
  const effectiveRippleStep = Math.max(activeStep, scrollRippleStep);
  const displayPrompt =
    customInput !== null
      ? customInput
      : autoCyclePaused || disableFX
        ? scenario.prompt
        : typedPrompt;

  useEffect(() => {
    document.title = 'babari — Simulasikan Keputusan Untung UMKM F&B';
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return undefined;
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(
    () => () => {
      rippleTimersRef.current.forEach((id) => clearTimeout(id));
      rippleTimersRef.current = [];
    },
    []
  );

  // Scroll-Spy active link, Dark <-> Light adaptive navbar theme & Smart Auto-Hide
  useEffect(() => {
    let rafId = 0;

    const updateNav = () => {
      rafId = 0;
      const curr = window.scrollY;
      const delta = curr - lastScrollYRef.current;
      lastScrollYRef.current = curr;

      if (curr < 100 || menuOpen || performance.now() < navHoldUntilRef.current || delta < -5) {
        setNavHidden(false);
      } else if (curr >= 100 && delta > 6) {
        setNavHidden(true);
      }

      const yBar = 52;
      const yProbe = window.innerHeight * 0.34;

      // Adaptive light theme check
      let isLight = false;
      for (const lightId of ['integrasi', 'simulasi', 'kontrol']) {
        const el = document.getElementById(lightId);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.top <= yBar && r.bottom >= yBar) {
          isLight = true;
          break;
        }
      }
      if (!isLight) {
        const theaterEl = document.getElementById('beranda');
        if (theaterEl && theaterEl.offsetHeight > window.innerHeight * 1.5) {
          const r = theaterEl.getBoundingClientRect();
          if (r.top <= yBar && r.bottom >= yBar) {
            const denom = Math.max(1, r.height - window.innerHeight);
            const localP = -r.top / denom;
            if (localP >= 0.84) isLight = true;
          }
        }
      }
      setNavIsLight(isLight);

      // Scroll-Spy section mapping
      const spyMap = [
        ['integrasi', 'integrasi'],
        ['simulasi', 'simulasi'],
        ['ripple', 'bandingkan'],
        ['bandingkan', 'bandingkan'],
        ['kontrol', 'kontrol'],
        ['memori', 'memori'],
      ];
      let nextActive = null;
      for (const [domId, navId] of spyMap) {
        const el = document.getElementById(domId);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.top <= yProbe && r.bottom >= yProbe) {
          nextActive = navId;
          break;
        }
      }
      setActiveNavId(nextActive);
    };

    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(updateNav);
    };

    const onPointerMove = (e) => {
      if (e.clientY <= 64) {
        setNavHidden(false);
      }
    };

    lastScrollYRef.current = window.scrollY;
    updateNav();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [menuOpen]);

  // Realistic Hero Auto-Typing Decision Simulator
  useEffect(() => {
    if (!preloaderDone || autoCyclePaused || disableFX) {
      return undefined;
    }

    const fullText = scenario.prompt;
    let tid = 0;

    if (typePhase === 'typing') {
      if (typedPrompt.length < fullText.length) {
        tid = setTimeout(() => {
          setTypedPrompt(fullText.slice(0, typedPrompt.length + 1));
        }, 28);
      } else {
        setTypePhase('pausing');
      }
    } else if (typePhase === 'pausing') {
      tid = setTimeout(() => {
        setTypePhase('deleting');
      }, 2300);
    } else if (typePhase === 'deleting') {
      if (typedPrompt.length > 0) {
        tid = setTimeout(() => {
          setTypedPrompt((prev) => prev.slice(0, Math.max(0, prev.length - 2)));
        }, 13);
      } else {
        const idx = SCENARIOS.findIndex((s) => s.id === scenarioId);
        const nextScenario = SCENARIOS[(idx + 1) % SCENARIOS.length];
        setScenarioId(nextScenario.id);
        setHeroPulse((c) => c + 1);
        setTypePhase('typing');
      }
    }

    return () => clearTimeout(tid);
  }, [preloaderDone, autoCyclePaused, disableFX, scenario.prompt, scenarioId, typedPrompt, typePhase]);

  const triggerRippleCascade = () => {
    rippleTimersRef.current.forEach((id) => clearTimeout(id));
    rippleTimersRef.current = [];

    if (disableFX) {
      setActiveStep(4);
      return;
    }

    setScanId((c) => c + 1);
    setActiveStep(0);
    const schedule = [
      [260, 1],
      [520, 2],
      [780, 3],
      [1050, 4],
    ];
    schedule.forEach(([delay, step]) => {
      const tid = setTimeout(() => setActiveStep(step), delay);
      rippleTimersRef.current.push(tid);
    });
  };

  const handleSelectScenario = (id, withRipple = false) => {
    if (!withRipple) {
      setAutoCyclePaused(true);
      setCustomInput(null);
      const target = SCENARIOS.find((s) => s.id === id) || SCENARIOS[0];
      setTypedPrompt(target.prompt);
    }
    setScenarioId(id);
    setHeroPulse((c) => c + 1);
    if (withRipple) triggerRippleCascade();
  };

  const handleCycleScenario = () => {
    setAutoCyclePaused(true);
    setCustomInput(null);
    const idx = SCENARIOS.findIndex((s) => s.id === scenarioId);
    const next = SCENARIOS[(idx + 1) % SCENARIOS.length];
    setTypedPrompt(next.prompt);
    setScenarioId(next.id);
    setHeroPulse((c) => c + 1);
  };

  const scrollTo = (id) => {
    setMenuOpen(false);
    navHoldUntilRef.current = performance.now() + 900;
    setNavHidden(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#07090D] text-white font-sans antialiased overflow-x-clip">
      {/* Boot Preloader (00:02-00:04) */}
      {!preloaderDone && (
        <WelcomeBootPreloader
          reducedMotion={reducedMotion}
          onComplete={() => setPreloaderDone(true)}
        />
      )}

      {/* Sleek Smart Auto-Hide Adaptive Dark <-> Light Floating Pill Navbar */}
      <motion.header
        animate={{
          y: navHidden ? '-115%' : '0%',
          opacity: navHidden ? 0 : 1,
        }}
        transition={
          reducedMotion
            ? { duration: 0.15 }
            : { type: 'spring', stiffness: 280, damping: 28, mass: 0.75 }
        }
        className="fixed top-0 inset-x-0 z-40 px-4 sm:px-6 pt-3 pointer-events-none"
      >
        <div
          className={`relative max-w-5xl mx-auto h-11 sm:h-[46px] rounded-full backdrop-blur-xl saturate-150 border pl-3.5 pr-2 sm:pl-4 sm:pr-2.5 flex items-center justify-between gap-3 transition-colors duration-300 overflow-hidden ${
            navHidden ? 'pointer-events-none' : 'pointer-events-auto'
          } ${
            navIsLight
              ? 'bg-white/84 border-slate-200/90 text-[#12151C] shadow-[0_10px_28px_-12px_rgba(18,21,28,0.14),inset_0_1px_0_rgba(255,255,255,0.95)]'
              : 'bg-[#0B0E14]/88 border-white/[0.12] text-white shadow-[0_10px_30px_-10px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.12)]'
          }`}
        >
          <motion.a
            href="#beranda"
            onClick={(e) => {
              e.preventDefault();
              scrollTo('beranda');
            }}
            whileHover={disableFX ? undefined : { y: -1.5, scale: 1.04 }}
            transition={{ type: 'spring', stiffness: 360, damping: 18 }}
            className="group relative inline-flex items-center gap-2 focus:outline-none shrink-0"
            aria-label="babari Beranda"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-2 rounded-full opacity-0 group-hover:opacity-100 blur-md transition-opacity duration-300"
              style={{
                background: navIsLight
                  ? 'radial-gradient(circle, rgba(59,130,246,0.22), transparent 70%)'
                  : 'radial-gradient(circle, rgba(255,255,255,0.22), transparent 70%)',
              }}
            />
            <BabariLogo darkHero={!navIsLight} size="sm" showTagline={false} />
          </motion.a>

          <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-0.5 relative">
            {NAV_LINKS.map((item) => {
              const isActive = activeNavId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollTo(item.id)}
                  className={`relative z-10 px-3 py-1 rounded-full text-[11.5px] font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'text-white font-semibold'
                      : navIsLight
                        ? 'text-[#525866] hover:text-[#12151C]'
                        : 'text-white/68 hover:text-white'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      className={`absolute inset-0 rounded-full -z-10 ${
                        navIsLight
                          ? 'bg-[#12151C]'
                          : 'bg-white/14 border border-white/15'
                      }`}
                    />
                  )}
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              title={paused ? 'Aktifkan animasi' : 'Mode hemat performa'}
              aria-label={paused ? 'Aktifkan animasi' : 'Jeda animasi untuk hemat performa'}
              className={`hidden sm:inline-flex items-center gap-1 h-7 px-2.5 rounded-full border text-[10.5px] font-medium transition-colors cursor-pointer ${
                navIsLight
                  ? 'bg-[#ECEFF3] hover:bg-[#DFE4EB] border-[#DCE1E8] text-[#12151C]'
                  : 'bg-white/[0.05] hover:bg-white/[0.12] border-white/12 text-white/75'
              }`}
            >
              {paused ? <Play className="w-2.5 h-2.5" /> : <Pause className="w-2.5 h-2.5" />}
              <span>{paused ? 'Animasi Off' : 'Hemat'}</span>
            </button>

            <Link
              to={isAuthenticated ? '/' : '/login'}
              className={`hidden sm:inline-flex items-center h-7 px-2.5 rounded-full text-[11.5px] font-medium transition-colors ${
                navIsLight
                  ? 'text-[#525866] hover:text-[#12151C]'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              {isAuthenticated ? 'Dashboard' : 'Masuk'}
            </Link>

            <Link
              to="/login"
              className={`group/cta inline-flex items-center gap-1 h-8 px-3.5 rounded-full text-[11.5px] font-bold transition-all shrink-0 ${
                navIsLight
                  ? 'bg-[#12151C] hover:bg-[#1F2937] text-white shadow-sm'
                  : 'bg-gradient-to-b from-[#FFFFFF] via-[#F1F5F9] to-[#CBD5E1] hover:to-[#E2E8F0] text-[#0A0C10] shadow-[0_0_24px_-8px_rgba(255,255,255,0.45)]'
              }`}
            >
              <span>Mulai Gratis</span>
              <span className="inline-flex transition-transform duration-200 group-hover/cta:translate-x-[3px]">
                <ChevronsRight className="w-3 h-3" aria-hidden="true" />
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Toggle menu"
              className={`md:hidden inline-flex items-center justify-center w-8 h-8 rounded-full border cursor-pointer transition-colors ${
                navIsLight
                  ? 'bg-[#ECEFF3] border-[#DCE1E8] text-[#12151C]'
                  : 'bg-white/8 border-white/12 text-white'
              }`}
            >
              {menuOpen ? <X className="w-3.5 h-3.5" /> : <Menu className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* 1.5px Navy-Blue to Muted Gold scroll progress hairline along bottom edge */}
          {!reducedMotion && (
            <motion.div
              aria-hidden="true"
              style={{ scaleX: navProgressScale }}
              className="pointer-events-none absolute inset-x-4 bottom-0 h-[1.5px] origin-left bg-gradient-to-r from-[#1E3A8A] via-[#3B82F6] to-[#E5C158] shadow-[0_0_10px_rgba(59,130,246,0.7)]"
            />
          )}
        </div>
      </motion.header>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {menuOpen && (
          <motion.nav
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed inset-x-4 top-20 z-50 rounded-[22px] bg-[#11141B]/95 backdrop-blur-2xl border border-white/14 p-5 flex flex-col gap-2 md:hidden shadow-2xl"
          >
            {NAV_LINKS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollTo(item.id)}
                className="text-left px-4 py-2.5 rounded-xl text-sm font-medium text-white/85 hover:bg-white/10 transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 mt-1 border-t border-white/10 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/8 text-xs text-white/80 cursor-pointer"
              >
                {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                <span>{paused ? 'Animasi Off' : 'Hemat Performa'}</span>
              </button>
              <Link
                to={isAuthenticated ? '/' : '/login'}
                className="px-4 py-2 rounded-xl bg-white text-[#0A0C10] text-xs font-bold"
              >
                {isAuthenticated ? 'Dashboard' : 'Masuk'}
              </Link>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>

      <main className="relative">
        {/* UNIFIED SECTION 1 & 2: PINNED HERO -> HORIZON GLOW -> STATEMENT -> CONVERGENCE -> WHITE PORTAL */}
        <HeroToPortalTheater
          paused={paused}
          reducedMotion={reducedMotion}
          renderHeroCanvas={({ active }) => (
            <HeroDotMatrixCanvas
              paused={paused || !active}
              reducedMotion={reducedMotion}
            />
          )}
          renderHero={({ progress, disableFX: heroStatic }) => (
            <>
              {/* Live Auto-Typing Scenario Prompt Bar */}
              <div className="relative z-10 w-full max-w-3xl mx-auto flex flex-col items-center gap-3 mt-4">
                <div className="w-full max-w-2xl rounded-full bg-[#131720]/94 backdrop-blur-md border border-white/14 p-1.5 pl-2.5 flex items-center justify-between gap-3 shadow-[0_20px_54px_-18px_rgba(255,255,255,0.16)]">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="w-8 h-8 rounded-full bg-white/[0.06] border border-white/14 flex items-center justify-center shrink-0">
                      <BabariLogo darkHero compact size="sm" showTagline={false} />
                    </span>
                    <div className="relative flex-1 min-w-0 flex items-center">
                      <input
                        type="text"
                        aria-label="Skenario simulasi F&B"
                        value={displayPrompt}
                        onFocus={() => {
                          setAutoCyclePaused(true);
                          if (customInput === null) setTypedPrompt(scenario.prompt);
                        }}
                        onChange={(e) => {
                          setAutoCyclePaused(true);
                          setCustomInput(e.target.value);
                        }}
                        placeholder="Ketik skenario toko Anda..."
                        className="w-full bg-transparent text-xs sm:text-sm text-white/92 placeholder:text-white/40 focus:outline-none truncate"
                      />
                      {!autoCyclePaused && !heroStatic && customInput === null && (
                        <span
                          aria-hidden="true"
                          className="w-[1.5px] h-4 bg-white/85 shrink-0 ml-0.5 animate-pulse"
                        />
                      )}
                    </div>
                  </div>
                  <motion.button
                    type="button"
                    whileHover={heroStatic ? undefined : { scale: 1.03 }}
                    whileTap={heroStatic ? undefined : { scale: 0.95 }}
                    onClick={handleCycleScenario}
                    className="inline-flex items-center gap-1 h-9 px-4 rounded-full bg-gradient-to-b from-[#FFFFFF] via-[#F1F5F9] to-[#CBD5E1] hover:to-[#E2E8F0] text-[#0A0C10] text-xs font-bold shadow-[0_0_24px_-6px_rgba(226,232,240,0.48)] transition-all shrink-0 cursor-pointer"
                  >
                    <span>Simulasikan</span>
                    <ChevronsRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </motion.button>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 relative">
                  {SCENARIOS.map((item) => {
                    const active = item.id === scenarioId;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectScenario(item.id)}
                        className={`relative z-10 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'text-[#0A0C10] border-transparent'
                            : 'bg-white/[0.05] text-white/68 border-white/12 hover:text-white hover:bg-white/[0.1]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="hero-scenario-pill"
                            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                            className="absolute inset-0 rounded-full bg-white shadow-lg -z-10"
                          />
                        )}
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4 Floating KPI Cards: gentle bobbing + scroll depth + RollingNumber + SpotlightTiltCard */}
              <div className="relative z-10 w-full max-w-6xl mx-auto my-6 sm:my-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-end">
                {scenario.metrics.map((m, idx) => (
                  <HeroMetricScrubItem
                    key={m.title}
                    idx={idx}
                    progress={progress}
                    disableFX={heroStatic}
                    className={`flex flex-col items-center ${m.offset}`}
                  >
                    <motion.div
                      animate={
                        heroStatic
                          ? undefined
                          : { y: [0, idx % 2 === 0 ? -6 : -9, 0] }
                      }
                      transition={
                        heroStatic
                          ? undefined
                          : {
                              duration: 3.6 + idx * 0.45,
                              repeat: Infinity,
                              ease: 'easeInOut',
                            }
                      }
                      className="w-full flex flex-col items-center"
                    >
                      <SpotlightTiltCard
                        dark
                        tiltMax={8}
                        paused={paused}
                        reducedMotion={reducedMotion}
                        className="w-full rounded-[18px] bg-[#131720]/92 backdrop-blur-md border border-white/14 shadow-[0_18px_42px_-16px_rgba(0,0,0,0.72)] overflow-hidden"
                      >
                        {!heroStatic && heroPulse > 0 && (
                          <motion.div
                            key={`pulse-${heroPulse}-${idx}`}
                            aria-hidden="true"
                            initial={{ opacity: 0.5, x: '-110%' }}
                            animate={{ opacity: 0, x: '130%' }}
                            transition={{ duration: 0.65, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                            className="pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-white/25 to-transparent -skew-x-12 z-20"
                          />
                        )}
                        <div className="p-4">
                          <span className="text-[11px] font-medium text-white/55 block">{m.title}</span>
                          <div className="mt-1 leading-none">
                            <RollingNumber
                              value={m.num}
                              prefix={m.prefix}
                              suffix={m.suffix}
                              decimals={m.decimals}
                              signed={m.signed}
                              duration={0.62}
                              paused={paused}
                              reducedMotion={reducedMotion}
                              className="text-2xl font-bold tracking-tight text-white"
                            />
                          </div>
                          <svg viewBox="0 0 88 32" className="w-full h-8 mt-3" fill="none" aria-hidden="true">
                            <defs>
                              <linearGradient id={`heroSparkFill-${idx}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
                                <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                              </linearGradient>
                            </defs>
                            <path
                              d={`${m.activePath} L 86 30 L 2 30 Z`}
                              fill={`url(#heroSparkFill-${idx})`}
                            />
                            <path
                              d={m.basePath}
                              stroke="#64748B"
                              strokeWidth="1.2"
                              strokeDasharray="3 3"
                            />
                            <motion.path
                              key={`spark-${scenario.id}-${heroPulse}-${idx}`}
                              d={m.activePath}
                              stroke="#FFFFFF"
                              strokeWidth="2"
                              strokeLinecap="round"
                              initial={reducedMotion ? false : { pathLength: 0 }}
                              animate={{ pathLength: 1 }}
                              transition={{ duration: 0.68, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
                            />
                          </svg>
                        </div>
                      </SpotlightTiltCard>

                      <div className="hidden lg:flex flex-col items-center" aria-hidden="true">
                        <span className={`w-px ${m.stemH} bg-gradient-to-b from-white/35 to-white/85`} />
                        <span className="w-2 h-2 rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,0.95)]" />
                      </div>
                    </motion.div>
                  </HeroMetricScrubItem>
                ))}
              </div>

              {/* Bottom Hero Headline & Dual CTAs (100% crisp at scrollY = 0) */}
              <div className="relative z-10 w-full max-w-6xl mx-auto flex flex-col lg:flex-row lg:items-end justify-between gap-6 pt-2">
                <div className="max-w-xl">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/65 block mb-2.5">
                    ■ Simulator Keputusan UMKM F&amp;B
                  </span>
                  <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-semibold tracking-[-0.035em] leading-[1.06]">
                    <span className="text-white block">Simulasikan keputusan</span>
                    <span className="text-[#7D8594] block">sebelum dieksekusi.</span>
                  </h1>

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <Link
                      to="/login"
                      className="inline-flex items-center gap-2.5 h-11 pl-5 pr-2 rounded-full bg-gradient-to-b from-[#FFFFFF] via-[#F1F5F9] to-[#CBD5E1] text-[#0A0C10] text-sm font-bold shadow-[0_0_32px_-6px_rgba(226,232,240,0.5)] hover:to-[#E2E8F0] transition-all"
                    >
                      <span>Mulai Demo Gratis</span>
                      <span className="w-7 h-7 rounded-full bg-[#0A0C10] text-white flex items-center justify-center">
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => scrollTo('ripple')}
                      className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/14 text-white text-sm font-medium transition-colors cursor-pointer"
                    >
                      <span>Lihat cara kerja</span>
                    </button>
                  </div>
                </div>

                <p className="max-w-xs text-xs sm:text-sm text-white/55 leading-relaxed lg:text-right">
                  Lihat bagaimana setiap penyesuaian harga &amp; promo membentuk arus kas kopi, risoles, bakery, dan toko buah Anda.
                </p>
              </div>
            </>
          )}
        />

        {/* SECTION 3: INTERACTIVE NODE GRAPH (SVG Energy Pulses) & 3D RISING PEDESTALS */}
        <NodeGraphAndPedestalsSection paused={paused} reducedMotion={reducedMotion} />

        {/* SECTION 4: INTERACTIVE CLICK-AND-DRAG CIRCULAR DIAL SIMULATOR */}
        <Section3DTransition paused={paused} reducedMotion={reducedMotion}>
          <DialSimulatorSection paused={paused} reducedMotion={reducedMotion} />
        </Section3DTransition>

        {/* SECTION 5: DARK RIPPLE EFFECT (True Scroll-Scrubbed Laser Sweep & Cascade) */}
        <Section3DTransition paused={paused} reducedMotion={reducedMotion}>
          <section
            ref={rippleRef}
            id="ripple"
            className="relative bg-[#0A0C10] text-white py-24 sm:py-32 px-5 sm:px-8 overflow-hidden"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-30"
              style={{
                backgroundImage: 'radial-gradient(rgba(226,232,240,0.20) 1px, transparent 1px)',
                backgroundSize: '28px 28px',
              }}
            />

            <div className="relative z-10 max-w-6xl mx-auto">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-14">
                <StaggerContainer paused={paused} reducedMotion={reducedMotion} className="max-w-xl">
                  <StaggerItem reducedMotion={reducedMotion}>
                    <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/60">
                      ■ Efek Berantai
                    </span>
                  </StaggerItem>
                  <StaggerItem reducedMotion={reducedMotion}>
                    <h2 className="mt-3 text-3xl sm:text-5xl font-bold tracking-[-0.03em] leading-[1.08] text-white">
                      Setiap keputusan punya efek berantai.
                    </h2>
                  </StaggerItem>
                </StaggerContainer>

                <div className="flex flex-col lg:items-end gap-3">
                  <p className="text-xs sm:text-sm text-white/55 max-w-sm lg:text-right">
                    Lihat konsekuensi dari sinyal bahan baku hingga sinkronisasi storefront &amp; audit log.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 relative">
                    {SCENARIOS.map((item) => {
                      const active = item.id === scenarioId;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectScenario(item.id, true)}
                          className={`relative z-10 px-4 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                            active
                              ? 'text-[#0A0C10] border-transparent'
                              : 'bg-white/[0.05] text-white/70 border-white/12 hover:bg-white/[0.1] hover:text-white'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="ripple-scenario-pill"
                              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                              className="absolute inset-0 rounded-full bg-gradient-to-b from-[#FFFFFF] to-[#CBD5E1] shadow-[0_0_24px_-6px_rgba(226,232,240,0.55)] -z-10"
                            />
                          )}
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Staggered 4-card staircase + Scroll-Scrubbed Cool-Blue/Silver Vertical Laser Beam */}
              <div className="relative">
                {!disableFX && (
                  <motion.div
                    aria-hidden="true"
                    style={{
                      left: beamLeft,
                      opacity: beamOpacity,
                      willChange: 'left, opacity',
                      background:
                        'linear-gradient(180deg, transparent 0%, rgba(96,165,250,0.95) 22%, rgba(255,255,255,1) 50%, rgba(59,130,246,0.95) 78%, transparent 100%)',
                      boxShadow: '0 0 28px 5px rgba(59,130,246,0.55)',
                    }}
                    className="hidden lg:block pointer-events-none absolute -top-8 bottom-0 z-30 w-[2px]"
                  >
                    <span className="pointer-events-none absolute inset-y-0 right-full w-20 bg-gradient-to-r from-transparent to-[#3B82F6]/18" />
                    <span className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-3 py-1 rounded-full bg-[#0D131F] text-[#E5C158] border border-[#D4AF37]/45 text-[10px] font-bold shadow-lg">
                      {scenario.scanBadge}
                    </span>
                  </motion.div>
                )}

                {!disableFX && scanId > 0 && (
                  <motion.div
                    key={`scan-${scanId}`}
                    aria-hidden="true"
                    initial={{ left: '0%', opacity: 1 }}
                    animate={{ left: '100%', opacity: [0.95, 1, 0.92, 0] }}
                    transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
                    className="hidden lg:block pointer-events-none absolute -top-8 bottom-0 z-30 w-[2px]"
                    style={{
                      background:
                        'linear-gradient(180deg, transparent 0%, rgba(96,165,250,0.95) 22%, rgba(255,255,255,1) 50%, rgba(59,130,246,0.95) 78%, transparent 100%)',
                      boxShadow: '0 0 24px 4px rgba(59,130,246,0.45)',
                    }}
                  />
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-start">
                  {scenario.ripple.map((node, idx) => {
                    const stair =
                      idx === 0
                        ? 'lg:mt-0'
                        : idx === 1
                          ? 'lg:mt-7'
                          : idx === 2
                            ? 'lg:mt-14'
                            : 'lg:mt-20';
                    const isLit = disableFX || effectiveRippleStep >= idx;
                    const isCurrentPulse = !disableFX && effectiveRippleStep === idx;
                    const isWireframe = !disableFX && effectiveRippleStep < idx;
                    const arrowLit = disableFX || effectiveRippleStep > idx;

                    return (
                      <RippleScrubCard
                        key={`${scenario.id}-${node.step}`}
                        idx={idx}
                        progress={rippleSmooth}
                        disableFX={disableFX}
                        className={`relative ${stair}`}
                      >
                        <motion.div
                          animate={{
                            opacity: isLit ? 1 : 0.65,
                            scale: isCurrentPulse ? 1.03 : 1,
                          }}
                          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                        >
                          <SpotlightTiltCard
                            dark
                            tiltMax={6}
                            paused={paused}
                            reducedMotion={reducedMotion}
                            className={`rounded-[20px] backdrop-blur-md border transition-all duration-300 ${
                              isWireframe
                                ? 'bg-[#0B101A]/55 border-dashed border-white/15'
                                : isCurrentPulse
                                  ? 'bg-[#0E1523]/92 border-[#3B82F6]/55 shadow-[0_0_34px_-6px_rgba(59,130,246,0.42)]'
                                  : 'bg-[#0E1523]/92 border-white/20 shadow-2xl'
                            }`}
                          >
                            <article className="p-5 min-h-[196px] flex flex-col justify-between">
                              <div className="flex items-center justify-between gap-2">
                                <span className={`text-[10.5px] font-semibold ${isWireframe ? 'text-white/35' : 'text-white/62'}`}>
                                  {node.stage}
                                </span>
                                <span className="font-mono text-[10px] text-white/40">
                                  {node.step}
                                </span>
                              </div>

                              {isWireframe ? (
                                <>
                                  <pre className="my-3 font-mono text-[11px] leading-relaxed text-white/35 whitespace-pre-wrap">
                                    {node.code}
                                  </pre>
                                  <svg viewBox="0 0 88 30" className="w-full h-8 opacity-40" fill="none" aria-hidden="true">
                                    <path
                                      d={node.spark}
                                      stroke="#64748B"
                                      strokeWidth="1.5"
                                      strokeDasharray="4 4"
                                      strokeLinecap="round"
                                    />
                                  </svg>
                                </>
                              ) : (
                                <>
                                  <div className="my-3">
                                    <div className="text-2xl font-bold tracking-tight tabular-nums text-white">
                                      {node.metric}
                                    </div>
                                    <h3 className="text-xs font-semibold text-white/88 mt-1">
                                      {node.title}
                                    </h3>
                                    <p className="text-[11px] text-white/52 mt-0.5">{node.meta}</p>
                                  </div>
                                  <svg
                                    viewBox="0 0 88 30"
                                    className="w-full h-8"
                                    fill="none"
                                    aria-hidden="true"
                                  >
                                    <defs>
                                      <linearGradient id={`rsparkFill-${idx}`} x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="rgba(59,130,246,0.28)" />
                                        <stop offset="100%" stopColor="rgba(59,130,246,0)" />
                                      </linearGradient>
                                    </defs>
                                    <motion.path
                                      d={`${node.spark} L 86 29 L 2 29 Z`}
                                      fill={`url(#rsparkFill-${idx})`}
                                      initial={reducedMotion ? false : { opacity: 0 }}
                                      animate={{ opacity: isLit ? 1 : 0 }}
                                      transition={{ duration: 0.4 }}
                                    />
                                    <motion.path
                                      key={`rspark-${scenario.id}-${scanId}-${idx}`}
                                      d={node.spark}
                                      stroke={idx === 3 || isCurrentPulse ? '#60A5FA' : '#CBD5E1'}
                                      strokeWidth="2"
                                      strokeLinecap="round"
                                      initial={reducedMotion ? false : { pathLength: 0 }}
                                      animate={{ pathLength: isLit ? 1 : 0 }}
                                      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                                    />
                                  </svg>
                                </>
                              )}
                            </article>
                          </SpotlightTiltCard>
                        </motion.div>

                        {idx < scenario.ripple.length - 1 && (
                          <motion.span
                            aria-hidden="true"
                            animate={{
                              scale: arrowLit ? 1.12 : 0.94,
                              backgroundColor: arrowLit ? '#FFFFFF' : '#0A0C10',
                              color: arrowLit ? '#0A0C10' : '#64748B',
                            }}
                            transition={{ duration: 0.25 }}
                            className="hidden lg:flex absolute -right-4 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full border border-white/25 items-center justify-center shadow-md"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </motion.span>
                        )}
                      </RippleScrubCard>
                    );
                  })}
                </div>
              </div>

              <div className="mt-10 flex justify-center">
                <motion.div
                  animate={
                    !disableFX && effectiveRippleStep === 4
                      ? { scale: [1, 1.03, 1], opacity: [0.88, 1, 0.95] }
                      : undefined
                  }
                  transition={{ duration: 0.55 }}
                  className="inline-flex flex-wrap items-center justify-center gap-2.5 px-5 py-2.5 rounded-full bg-white/[0.06] border border-white/14 text-xs text-white/85"
                >
                  <span className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center">
                    <BabariLogo darkHero compact size="sm" showTagline={false} />
                  </span>
                  <span>Ringkasan: {scenario.summaryText}</span>
                </motion.div>
              </div>
            </div>
          </section>
        </Section3DTransition>

        {/* SECTION 6: DARK SIDE-BY-SIDE COMPARISON (Scroll-Scrubbed Formation + Focus Dimming) */}
        <Section3DTransition paused={paused} reducedMotion={reducedMotion}>
          <section
            ref={compareRef}
            id="bandingkan"
            className="relative bg-[#0A0C10] text-white py-24 sm:py-32 px-5 sm:px-8 border-t border-white/[0.06] overflow-hidden"
          >
            <div className="max-w-6xl mx-auto">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-16">
                <StaggerContainer paused={paused} reducedMotion={reducedMotion} className="max-w-xl">
                  <StaggerItem reducedMotion={reducedMotion}>
                    <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/60">
                      ■ Bandingkan
                    </span>
                  </StaggerItem>
                  <StaggerItem reducedMotion={reducedMotion}>
                    <h2 className="mt-3 text-3xl sm:text-5xl font-bold tracking-[-0.03em] leading-[1.08] text-white">
                      Jangan menebak. Bandingkan.
                    </h2>
                  </StaggerItem>
                </StaggerContainer>
                <p className="text-sm text-white/55 max-w-sm lg:text-right leading-relaxed">
                  Bandingkan jalur keputusan berdampingan. Pilih keseimbangan terbaik antara margin, perputaran stok, dan pelanggan.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-center">
                {COMPARE_CARDS.map((card, idx) => {
                  const isSelected = selectedCompare === card.id;
                  const isHovered = hoveredCompare === card.id;
                  const isDimmed = hoveredCompare !== null && !isHovered;
                  const isCenter = Boolean(card.recommended);

                  return (
                    <CompareScrubCard
                      key={card.id}
                      idx={idx}
                      progress={compareSmooth}
                      disableFX={disableFX}
                      className="relative"
                    >
                      <motion.div
                        animate={{
                          y: isHovered ? -8 : 0,
                          scale: isDimmed ? 0.98 : isHovered ? 1.015 : 1,
                          opacity: isDimmed ? 0.55 : 1,
                        }}
                        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                        className="relative"
                      >
                        {isCenter && (
                          <div className="hidden lg:flex justify-center -mb-5 relative z-20">
                            <BabariLogo3D
                              variant="dark"
                              size={68}
                              paused={paused}
                              reducedMotion={reducedMotion}
                            />
                          </div>
                        )}

                        <SpotlightTiltCard
                          dark
                          tiltMax={7}
                          paused={paused}
                          reducedMotion={reducedMotion}
                          onMouseEnter={() => setHoveredCompare(card.id)}
                          onMouseLeave={() => setHoveredCompare(null)}
                          className={`rounded-[24px] border transition-colors overflow-hidden ${
                            isCenter
                              ? 'bg-gradient-to-b from-[#111C33] via-[#0D1424] to-[#080B12] border-[#D4AF37]/55 shadow-[0_24px_64px_-16px_rgba(30,58,138,0.55),0_0_28px_-10px_rgba(212,175,55,0.28)]'
                              : isHovered || isSelected
                                ? 'bg-gradient-to-b from-[#152038] to-[#0A0E17] border-[#3B82F6]/45 shadow-[0_20px_50px_-18px_rgba(59,130,246,0.3)]'
                                : 'bg-[#0D121D]/90 border-white/12'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedCompare(card.id)}
                            className={`w-full text-left p-6 sm:p-7 relative cursor-pointer ${
                              isCenter ? 'lg:py-9' : ''
                            }`}
                          >
                            {isCenter && (
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute bottom-0 inset-x-0 h-28 opacity-30"
                                style={{
                                  backgroundImage:
                                    'radial-gradient(rgba(229, 193, 88, 0.72) 1px, transparent 1px)',
                                  backgroundSize: '12px 12px',
                                  maskImage: 'linear-gradient(to top, black, transparent)',
                                  WebkitMaskImage: 'linear-gradient(to top, black, transparent)',
                                }}
                              />
                            )}

                            <div className="relative z-10 flex items-center justify-between gap-2">
                              <span className="text-[10.5px] font-bold uppercase tracking-widest text-white/55">
                                {card.tag}
                              </span>
                              {card.recommended && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#E5C158] to-[#D4AF37] text-[#07090D] text-[10.5px] font-bold shadow-sm">
                                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                                  Direkomendasikan
                                </span>
                              )}
                            </div>

                            <h3 className="relative z-10 text-lg font-semibold text-white mt-3">
                              {card.title}
                            </h3>

                            <div className="relative z-10 mt-4">
                              <div className="text-3xl sm:text-4xl font-bold tracking-tight tabular-nums text-white">
                                {card.value}
                              </div>
                              <span className="text-[11px] text-white/50 mt-1 block">{card.sub}</span>
                            </div>

                            <div className="relative z-10 mt-6 pt-5 border-t border-white/12 flex flex-col gap-3">
                              {card.rows.map(([k, v]) => (
                                <div key={k} className="flex items-center justify-between text-xs">
                                  <span className="text-white/55">{k}</span>
                                  <span className="font-semibold text-white tabular-nums">{v}</span>
                                </div>
                              ))}
                            </div>
                          </button>
                        </SpotlightTiltCard>
                      </motion.div>
                    </CompareScrubCard>
                  );
                })}
              </div>
            </div>
          </section>
        </Section3DTransition>

        {/* SECTION 7: LIGHT AI CHALLENGE & GUARDRAIL */}
        <Section3DTransition paused={paused} reducedMotion={reducedMotion}>
          <section
            ref={kontrolRef}
            id="kontrol"
            className="relative bg-[#F8FAFC] text-[#12151C] py-24 sm:py-32 px-5 sm:px-8"
          >
            <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <StaggerContainer paused={paused} reducedMotion={reducedMotion} className="lg:col-span-5 flex flex-col gap-5">
                <StaggerItem reducedMotion={reducedMotion}>
                  <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#525866]">
                    ■ Kontrol &amp; Guardrail AI
                  </span>
                </StaggerItem>
                <StaggerItem reducedMotion={reducedMotion}>
                  <h2 className="text-3xl sm:text-5xl font-bold tracking-[-0.03em] leading-[1.08] text-[#12151C]">
                    Kecerdasan yang menjaga keputusan Anda.
                  </h2>
                </StaggerItem>
                <StaggerItem reducedMotion={reducedMotion}>
                  <p className="text-sm text-[#525866] leading-relaxed">
                    babari menguji kenaikan harga supplier terhadap tren pasar dan memastikan setiap saran promo tetap aman di atas modal dasar toko.
                  </p>
                </StaggerItem>

                <StaggerItem reducedMotion={reducedMotion}>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[#12151C] hover:bg-[#1F2937] text-white text-sm font-semibold transition-colors"
                  >
                    <span>Buka Approval Gate</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </StaggerItem>

                <StaggerItem reducedMotion={reducedMotion}>
                  <div className="grid grid-cols-3 gap-3 pt-2">
                    {[
                      { icon: TrendingUp, label: 'Uji Indeks Pasar' },
                      { icon: Calculator, label: '100% Eksak Python' },
                      { icon: ShieldCheck, label: 'Wajib Izin Pemilik' },
                    ].map((item) => {
                      const Icon = item.icon;
                      return (
                        <SpotlightTiltCard
                          key={item.label}
                          dark={false}
                          tiltMax={5}
                          paused={paused}
                          reducedMotion={reducedMotion}
                          className="rounded-[16px] bg-white border border-[#E2E6EC] shadow-xs"
                        >
                          <div className="p-3.5 flex flex-col gap-2">
                            <Icon className="w-4 h-4 text-[#12151C]" aria-hidden="true" />
                            <span className="text-[11.5px] font-semibold text-[#12151C] leading-snug">
                              {item.label}
                            </span>
                          </div>
                        </SpotlightTiltCard>
                      );
                    })}
                  </div>
                </StaggerItem>
              </StaggerContainer>

              {/* Obsidian-to-Silver Framed Challenge Mode Card */}
              <motion.div
                style={
                  disableFX
                    ? undefined
                    : {
                        y: kontrolCardY,
                        scale: kontrolCardScale,
                        opacity: kontrolCardOpacity,
                        willChange: 'transform, opacity',
                      }
                }
                className="lg:col-span-7"
              >
                <div className="rounded-[28px] p-5 sm:p-6 bg-gradient-to-b from-[#11151D] via-[#262E3D] to-[#D8DFE9] shadow-[0_24px_64px_-22px_rgba(18,21,28,0.34)]">
                  <div className="rounded-[20px] bg-white p-5 sm:p-6 text-[#12151C] shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#ECEFF3]">
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-[10px] bg-[#12151C] flex items-center justify-center">
                          <BabariLogo darkHero compact size="sm" showTagline={false} />
                        </span>
                        <div>
                          <span className="block text-xs font-bold text-[#12151C]">
                            babari • Guardrail Margin
                          </span>
                          <span className="block text-[10.5px] text-[#525866]">
                            Mode Verifikasi Otomatis
                          </span>
                        </div>
                      </div>

                      <motion.span
                        layout
                        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                        className={`px-3 py-1 rounded-full border text-[10.5px] font-semibold transition-colors duration-300 ${
                          isSafeDiscount
                            ? 'bg-[#EFF6FF] text-[#1E3A8A] border-[#93C5FD]'
                            : 'bg-[#FFFBEB] text-[#B45309] border-[#FCD34D]'
                        }`}
                      >
                        {isSafeDiscount ? 'Rentang Margin Aman ✓' : 'Perlu Tinjau Margin'}
                      </motion.span>
                    </div>

                    <h3 className="text-lg font-bold text-[#12151C] mt-4">
                      Kenaikan harga supplier ini melampaui tren pasar (+3,2%).
                    </h3>

                    <div className="mt-3 rounded-[12px] bg-[#F3F4F6] border border-[#E6E8EC] px-3.5 py-2.5 flex items-center justify-between text-xs">
                      <span className="text-[#525866]">Indeks komoditas kopi &amp; susu bulan ini</span>
                      <span className="font-bold text-[#12151C] tabular-nums">+3,2%</span>
                    </div>

                    <div className="mt-5 flex flex-col gap-2">
                      <div className="flex items-center justify-between text-xs">
                        <label
                          htmlFor="babari-challenge-discount"
                          className="font-semibold text-[#12151C]"
                        >
                          Diskon bundling stok lambat
                        </label>
                        <span className="px-2 py-0.5 rounded-full bg-[#12151C] text-white font-bold tabular-nums text-[11px]">
                          {bundleDiscount}%
                        </span>
                      </div>
                      <input
                        id="babari-challenge-discount"
                        type="range"
                        min={-25}
                        max={0}
                        step={1}
                        value={bundleDiscount}
                        onChange={(e) => setBundleDiscount(Number(e.target.value))}
                        className="w-full accent-[#12151C] cursor-pointer"
                      />
                      <div className="flex items-center justify-between text-[10.5px] text-[#525866]">
                        <span>-25%</span>
                        <span>Saran aman: -10% s/d -15%</span>
                        <span>0%</span>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-2.5">
                      <motion.button
                        type="button"
                        whileHover={disableFX ? undefined : { scale: 1.04 }}
                        whileTap={disableFX ? undefined : { scale: 0.93 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 18 }}
                        onClick={() => setBundleDiscount(-13)}
                        className="px-4 py-2 rounded-full bg-[#12151C] hover:bg-[#1F2937] text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Gunakan rentang saran
                      </motion.button>
                      <span className="text-[11px] text-[#525866]">
                        Nilai terpasang:{' '}
                        <strong className="text-[#12151C]">{bundleDiscount}%</strong>
                      </span>
                    </div>
                  </div>

                  <Link
                    to="/login"
                    className="mt-4 h-12 rounded-[14px] bg-[#12151C] hover:bg-[#1F2937] text-white px-4 flex items-center justify-between text-xs sm:text-sm font-semibold transition-colors"
                  >
                    <span>+ Buat draf RFQ Telegram &amp; paket bundling</span>
                    <span className="w-7 h-7 rounded-full bg-white text-[#12151C] flex items-center justify-center shrink-0">
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  </Link>
                </div>
              </motion.div>
            </div>
          </section>
        </Section3DTransition>

        {/* SECTION 8: DARK DECISION MEMORY TRAJECTORY (True Scroll-Scrubbed Draw & Milestones) */}
        <Section3DTransition paused={paused} reducedMotion={reducedMotion}>
          <section
            ref={memRef}
            id="memori"
            className="relative bg-[#0A0C10] text-white py-24 sm:py-32 px-5 sm:px-8 overflow-hidden"
          >
            <div className="max-w-6xl mx-auto">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-8 flex flex-col gap-6">
                  <StaggerContainer paused={paused} reducedMotion={reducedMotion} className="max-w-xl">
                    <StaggerItem reducedMotion={reducedMotion}>
                      <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/60">
                        ■ Memori Audit &amp; Realisasi
                      </span>
                    </StaggerItem>
                    <StaggerItem reducedMotion={reducedMotion}>
                      <h2 className="mt-3 text-3xl sm:text-5xl font-bold tracking-[-0.03em] leading-[1.08] text-white">
                        Setiap keputusan membuat toko lebih tajam.
                      </h2>
                    </StaggerItem>
                    <StaggerItem reducedMotion={reducedMotion}>
                      <p className="mt-3 text-sm text-white/55 leading-relaxed">
                        Proyeksi AI dibandingkan langsung dengan penjualan kasir nyata dan riwayat audit setiap periode.
                      </p>
                      <div className="mt-4 flex items-center gap-5 text-xs text-white/60">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-5 border-t border-dashed border-[#94A3B8]" />
                          Proyeksi AI
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-5 border-t-2 border-white" />
                          Realisasi Kasir
                        </span>
                      </div>
                    </StaggerItem>
                  </StaggerContainer>

                  {/* Diagonal SVG Trajectory */}
                  <div className="rounded-[22px] bg-white/[0.02] border border-white/10 p-3 sm:p-5 overflow-x-auto">
                    <svg viewBox="0 0 1000 320" className="w-full min-w-[600px] h-auto" fill="none">
                      <defs>
                        <linearGradient id="babariMemArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
                          <stop offset="100%" stopColor="rgba(255,255,255,0.0)" />
                        </linearGradient>
                      </defs>

                      <motion.path
                        d="M 40 288 C 105 294, 138 244, 180 252 C 242 264, 308 186, 375 198 C 442 210, 498 136, 565 148 C 632 160, 692 84, 755 96 C 825 108, 885 42, 940 30 L 940 304 L 40 304 Z"
                        fill="url(#babariMemArea)"
                        style={disableFX ? undefined : { opacity: memAreaOpacity }}
                      />

                      <motion.path
                        d="M 40 284 C 110 278, 140 248, 180 254 C 245 262, 310 198, 375 206 C 440 214, 500 144, 565 154 C 630 164, 690 96, 755 104 C 825 112, 885 48, 940 38"
                        stroke="#64748B"
                        strokeWidth="1.8"
                        strokeDasharray="6 6"
                        strokeLinecap="round"
                        style={disableFX ? undefined : { pathLength: memCurvePath }}
                      />

                      <motion.path
                        d="M 40 288 C 105 294, 138 244, 180 252 C 242 264, 308 186, 375 198 C 442 210, 498 136, 565 148 C 632 160, 692 84, 755 96 C 825 108, 885 42, 940 30"
                        stroke="#FFFFFF"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        style={disableFX ? undefined : { pathLength: memCurvePath }}
                      />

                      {MEMORY_NODES.map((n, idx) => (
                        <MemoryMilestoneNode
                          key={n.id}
                          node={n}
                          idx={idx}
                          active={activeMemNode === n.id}
                          progress={memSmooth}
                          disableFX={disableFX}
                          onSelect={() => setActiveMemNode(n.id)}
                        />
                      ))}
                    </svg>
                  </div>
                </div>

                {/* Right 3 Stacked Dark Glass Cards with Scroll-Scrubbed Bars */}
                <div className="lg:col-span-4 flex flex-col gap-4 lg:mt-16">
                  <motion.div
                    style={
                      disableFX
                        ? undefined
                        : { y: memCard0Y, opacity: memCard0Opacity, willChange: 'transform, opacity' }
                    }
                  >
                    <SpotlightTiltCard
                      dark
                      tiltMax={5}
                      paused={paused}
                      reducedMotion={reducedMotion}
                      className="rounded-[20px] bg-[#12161F]/90 border border-white/14"
                    >
                      <div className="p-5">
                        <span className="text-[10.5px] font-bold uppercase tracking-wider text-white/50">
                          Keputusan • Kopi Senja
                        </span>
                        <div className="text-2xl font-bold text-white mt-1.5">
                          Harga +8% &amp; Paket
                        </div>
                        <p className="text-xs text-white/55 mt-1">
                          Disetujui via Approval Gate Web • Tercatat otomatis
                        </p>
                      </div>
                    </SpotlightTiltCard>
                  </motion.div>

                  <motion.div
                    style={
                      disableFX
                        ? undefined
                        : { y: memCard1Y, opacity: memCard1Opacity, willChange: 'transform, opacity' }
                    }
                  >
                    <SpotlightTiltCard
                      dark
                      tiltMax={5}
                      paused={paused}
                      reducedMotion={reducedMotion}
                      className="rounded-[20px] bg-[#12161F]/90 border border-white/14"
                    >
                      <div className="p-5">
                        <span className="text-[10.5px] font-bold uppercase tracking-wider text-white/50">
                          Margin Bersih • 30 Hari
                        </span>
                        <div className="mt-1">
                          <RollingNumber
                            value={5.6}
                            signed
                            decimals={1}
                            suffix="pp"
                            paused={paused}
                            reducedMotion={reducedMotion}
                            className="text-3xl font-bold text-white"
                          />
                        </div>
                        <div className="mt-4 flex flex-col gap-2 text-[11px]">
                          <div className="flex items-center justify-between text-white/60">
                            <span>Proyeksi</span>
                            <span className="tabular-nums">+6,0pp</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <motion.div
                              style={disableFX ? undefined : { scaleX: memBar1Proj }}
                              className="h-full w-[88%] origin-left rounded-full bg-[#64748B]"
                            />
                          </div>
                          <div className="flex items-center justify-between text-white">
                            <span>Realisasi</span>
                            <span className="font-semibold tabular-nums">+5,6pp</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <motion.div
                              style={disableFX ? undefined : { scaleX: memBar1Real }}
                              className="h-full w-[82%] origin-left rounded-full bg-white"
                            />
                          </div>
                        </div>
                      </div>
                    </SpotlightTiltCard>
                  </motion.div>

                  <motion.div
                    style={
                      disableFX
                        ? undefined
                        : { y: memCard2Y, opacity: memCard2Opacity, willChange: 'transform, opacity' }
                    }
                  >
                    <SpotlightTiltCard
                      dark
                      tiltMax={5}
                      paused={paused}
                      reducedMotion={reducedMotion}
                      className="rounded-[20px] bg-[#12161F]/90 border border-white/14"
                    >
                      <div className="p-5">
                        <span className="text-[10.5px] font-bold uppercase tracking-wider text-white/50">
                          Stok Macet Cair • 30 Hari
                        </span>
                        <div className="mt-1">
                          <RollingNumber
                            value={1.27}
                            prefix="Rp "
                            suffix=" Jt"
                            decimals={2}
                            paused={paused}
                            reducedMotion={reducedMotion}
                            className="text-3xl font-bold text-white"
                          />
                        </div>
                        <div className="mt-4 flex flex-col gap-2 text-[11px]">
                          <div className="flex items-center justify-between text-white/60">
                            <span>Proyeksi</span>
                            <span className="tabular-nums">Rp 1,20 Jt</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <motion.div
                              style={disableFX ? undefined : { scaleX: memBar2Proj }}
                              className="h-full w-[84%] origin-left rounded-full bg-[#64748B]"
                            />
                          </div>
                          <div className="flex items-center justify-between text-white">
                            <span>Realisasi</span>
                            <span className="font-semibold tabular-nums">Rp 1,27 Jt</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <motion.div
                              style={disableFX ? undefined : { scaleX: memBar2Real }}
                              className="h-full w-[92%] origin-left rounded-full bg-white"
                            />
                          </div>
                        </div>
                      </div>
                    </SpotlightTiltCard>
                  </motion.div>
                </div>
              </div>
            </div>
          </section>
        </Section3DTransition>
      </main>

      {/* SECTION 9: DARK FOOTER + 3-STATE MORPHING PARTICLE CANVAS */}
      <footer
        ref={footerRef}
        id="mulai"
        className="relative bg-[#0A0C10] text-white pt-24 pb-12 px-5 sm:px-8 border-t border-white/[0.06] overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 inset-x-0 h-56 blur-[100px] opacity-25"
          style={{
            background: 'radial-gradient(ellipse at 50% 100%, #CBD5E1 0%, transparent 72%)',
          }}
        />

        <div className="relative z-10 max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center pb-16 border-b border-white/10">
            <motion.div
              style={
                disableFX
                  ? undefined
                  : { y: footerCtaY, opacity: footerCtaOpacity, willChange: 'transform, opacity' }
              }
              className="lg:col-span-5 flex flex-col items-start gap-5"
            >
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/60">
                ■ Mulai Sekarang
              </span>
              <h2 className="text-3xl sm:text-5xl font-bold tracking-[-0.03em] leading-[1.06] text-white">
                Ambil langkah berikutnya dengan kepastian.
              </h2>
              <p className="text-sm text-white/55 max-w-sm leading-relaxed">
                Jelajahi 15 menu toko demo, kasir QRIS, antrean dapur, dan persetujuan AI dalam hitungan menit.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2.5 h-11 pl-5 pr-2 rounded-full bg-gradient-to-b from-[#FFFFFF] via-[#F1F5F9] to-[#CBD5E1] text-[#0A0C10] text-sm font-bold shadow-[0_0_32px_-6px_rgba(226,232,240,0.5)] hover:to-[#E2E8F0] transition-all"
                >
                  <span>Mulai Demo Gratis</span>
                  <span className="w-7 h-7 rounded-full bg-[#0A0C10] text-white flex items-center justify-center">
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  className="inline-flex items-center gap-1.5 h-11 px-4 rounded-full bg-white/[0.05] hover:bg-white/[0.12] border border-white/12 text-xs font-medium text-white/78 transition-colors cursor-pointer"
                >
                  {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  <span>{paused ? 'Aktifkan Efek' : 'Hemat Performa'}</span>
                </button>
              </div>
            </motion.div>

            <motion.div
              style={
                disableFX
                  ? undefined
                  : {
                      y: footerCanvasY,
                      scale: footerCanvasScale,
                      opacity: footerCanvasOpacity,
                      willChange: 'transform, opacity',
                    }
              }
              className="lg:col-span-7 flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                {[
                  { id: 'auto', label: 'Otomatis' },
                  { id: 'histogram', label: 'Histogram' },
                  { id: 'swirl', label: 'Partikel' },
                  { id: 'twinrings', label: 'Monogram' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setFooterMode(m.id)}
                    className={`px-3 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                      footerMode === m.id
                        ? 'bg-white text-[#0A0C10] border-white font-semibold'
                        : 'bg-white/[0.04] text-white/58 border-white/10 hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <div className="rounded-[22px] bg-white/[0.02] border border-white/8 overflow-hidden">
                <FooterParticleCanvas
                  mode={footerMode}
                  paused={paused}
                  reducedMotion={reducedMotion}
                />
              </div>
            </motion.div>
          </div>

          <div className="pt-10 grid grid-cols-2 sm:grid-cols-5 gap-8 text-xs">
            <div className="col-span-2 sm:col-span-1 flex flex-col gap-2.5">
              <BabariLogo darkHero size="sm" showTagline />
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-semibold text-white/90 uppercase tracking-wider text-[10.5px]">
                Produk
              </span>
              <button type="button" onClick={() => scrollTo('integrasi')} className="text-left text-white/55 hover:text-white transition-colors cursor-pointer">
                Integrasi Data
              </button>
              <button type="button" onClick={() => scrollTo('simulasi')} className="text-left text-white/55 hover:text-white transition-colors cursor-pointer">
                Simulasi Dial
              </button>
              <button type="button" onClick={() => scrollTo('bandingkan')} className="text-left text-white/55 hover:text-white transition-colors cursor-pointer">
                Bandingkan Opsi
              </button>
              <button type="button" onClick={() => scrollTo('memori')} className="text-left text-white/55 hover:text-white transition-colors cursor-pointer">
                Memori Audit
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-semibold text-white/90 uppercase tracking-wider text-[10.5px]">
                UMKM F&amp;B
              </span>
              <span className="text-white/55">Kopi &amp; Minuman</span>
              <span className="text-white/55">Risoles &amp; Snack</span>
              <span className="text-white/55">Bakery &amp; Kue</span>
              <span className="text-white/55">Toko Buah &amp; Fresh</span>
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-semibold text-white/90 uppercase tracking-wider text-[10.5px]">
                Fitur
              </span>
              <Link to="/storefront" className="text-white/55 hover:text-white transition-colors">
                Kasir &amp; Menu
              </Link>
              <Link to="/approvals" className="text-white/55 hover:text-white transition-colors">
                Saran AI
              </Link>
              <Link to="/audit" className="text-white/55 hover:text-white transition-colors">
                Riwayat Audit
              </Link>
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-semibold text-white/90 uppercase tracking-wider text-[10.5px]">
                Akun
              </span>
              <Link to="/login" className="text-white/55 hover:text-white transition-colors">
                Masuk / Daftar
              </Link>
              <Link to="/onboarding" className="text-white/55 hover:text-white transition-colors">
                Import Data
              </Link>
              <Link to="/settings" className="text-white/55 hover:text-white transition-colors">
                Pengaturan
              </Link>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-white/8 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-white/42">
            <span>© 2026 babari.</span>
            <span>Pantau · Simulasikan · Setujui · Eksekusi · Audit</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
