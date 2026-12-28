import React, { useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Layers,
  Loader2,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import BabariLogo from '../components/BabariLogo';
import BabariLogo3D from '../components/BabariLogo3D';
import ForgotPasswordModal from '../components/ForgotPasswordModal';
import {
  CursorFX,
  Magnetic,
  MouseParallax,
  RevealText,
  TiltCard,
} from '../components/InteractiveFX';
import Landing3DStage from '../components/Landing3DStage';
import { NavPillIndicator, TactileButton, useToast } from '../components/MotionPrimitives';
import PasswordStrengthBar from '../components/PasswordStrengthBar';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { id: 'beranda', num: '01', label: 'Beranda' },
  { id: 'tentang', num: '02', label: 'Tentang' },
  { id: 'arsitektur', num: '03', label: 'Cara Kerja' },
  { id: 'metrik', num: '04', label: 'Keunggulan' },
  { id: 'masuk', num: '05', label: 'Akses' },
];

const HERO_MENU_ITEMS = [
  { name: 'Kopi Susu 1L', pct: 28 },
  { name: 'Arabika Gayo', pct: 18 },
  { name: 'Paket Matcha', pct: 22 },
];

const CREW_BADGES = ['Kopi', 'Bakery', 'Snack', 'Resto'];

const PILLARS = [
  {
    num: '01',
    icon: TrendingUp,
    title: 'Pantau Harga Bahan',
    tag: 'Peringatan Dini',
    desc: 'Langsung tahu saat harga bahan dari supplier naik di atas harga pasar, sebelum untung harian toko ikut tergerus.',
    highlight: 'Cek Harga Pasar Otomatis',
  },
  {
    num: '02',
    icon: Layers,
    title: 'Hitung Untung Pasti',
    tag: '100% Akurat',
    desc: 'Setiap rupiah untung bersih per produk dihitung otomatis dari harga jual, modal bahan, dan potongan aplikasi.',
    highlight: 'Transparan & Tanpa Tebak-Tebakan',
  },
  {
    num: '03',
    icon: ShieldCheck,
    title: 'Setujui dengan 1 Klik',
    tag: 'Kendali Penuh',
    desc: 'Tidak ada harga menu, paket promo, atau pesan supplier yang berjalan sendiri — semuanya menunggu tombol Setujui dari Anda.',
    highlight: 'Terhubung ke Kasir & Dapur',
  },
];

const METRICS = [
  { value: '15 Menu', label: 'Contoh Usaha F&B', sub: 'Kopi, Snack, Bakery, Fresh' },
  { value: '100%', label: 'Hitungan Pasti', sub: 'Modal, Potongan & Untung' },
  { value: 'Real-Time', label: 'Kasir & Dapur', sub: 'QRIS, Tunai & Potong Stok' },
  { value: '1-Klik', label: 'Pesan Supplier', sub: 'Kirim Nego via Telegram' },
];

function MiniRing({ pct, size = 32, stroke = 3 }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - Math.max(0, Math.min(100, pct)) / 100);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90 shrink-0" aria-hidden="true">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="rgba(255,255,255,0.14)"
        strokeWidth={stroke}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="url(#babariRingSilver)"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={offset}
      />
    </svg>
  );
}

export default function LandingPage() {
  const { isAuthenticated, user, login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const scrollProgressRef = useRef(0);
  const progressBarRef = useRef(null);

  const [activeSection, setActiveSection] = useState('beranda');
  const [menuOpen, setMenuOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );

  // Embedded login form state (fixed-height non-jumping card)
  const storeId = useId();
  const emailId = useId();
  const passId = useId();
  const confirmPassId = useId();
  const [mode, setMode] = useState('masuk');
  const [storeName, setStoreName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    document.title = 'babari — Kendalikan Penuh Keuntungan Toko Anda';
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return undefined;
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    const sectionIds = NAV_ITEMS.map((item) => item.id);

    const onScroll = () => {
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const p = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      scrollProgressRef.current = p;

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleY(${p})`;
      }

      const probe = window.scrollY + window.innerHeight * 0.35;
      let current = 'beranda';
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= probe) {
          current = id;
        }
      }
      setActiveSection((prev) => (prev === current ? prev : current));
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const scrollToSection = (id) => {
    setMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  const routeAfterAuth = (loggedInUser) => {
    if ((loggedInUser?.sku_count ?? 0) === 0) {
      navigate('/onboarding');
    } else {
      navigate('/');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (mode === 'daftar') {
      if (!storeName.trim()) {
        setErrorMsg('Nama toko wajib diisi.');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('Password minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Konfirmasi password tidak cocok.');
        return;
      }
    }
    setSubmitting(true);
    try {
      const authed =
        mode === 'daftar'
          ? await register({
              store_name: storeName.trim(),
              email: email.trim(),
              password,
            })
          : await login(email.trim(), password);
      showToast(`Selamat datang, ${authed.store_name}!`, 'success');
      routeAfterAuth(authed);
    } catch (err) {
      setErrorMsg(err.message || 'Autentikasi gagal. Periksa email & password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setErrorMsg('');
    setDemoLoading(true);
    try {
      const authed = await login('demo@babari.id', 'demo123');
      showToast(`Masuk sebagai Akun Demo — ${authed.store_name}`, 'success');
      routeAfterAuth(authed);
    } catch (err) {
      setErrorMsg(err.message || 'Gagal masuk ke akun demo.');
    } finally {
      setDemoLoading(false);
    }
  };

  const healthR = 46;
  const healthCirc = 2 * Math.PI * healthR;
  const healthPct = 23.4;
  // Visualize 23.4% net margin nicely relative to 35% benchmark fill
  const healthOffset = healthCirc * (1 - healthPct / 35);

  return (
    <div
      className={`relative min-h-screen overflow-x-clip bg-[#07090D] text-white ${
        paused ? 'babari-motion-paused' : ''
      }`}
    >
      {/* Shared SVG gradient defs for monochrome silver progress rings */}
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <defs>
          <linearGradient id="babariRingSilver" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="55%" stopColor="#CBD5E1" />
            <stop offset="100%" stopColor="#64748B" />
          </linearGradient>
        </defs>
      </svg>

      {/* Custom silver interactive cursor */}
      <CursorFX paused={paused} />

      {/* Full-viewport 3D canvas stage: Eclipse Horizon -> Metallic Gimbal Rings -> Silver Horizon */}
      <Landing3DStage
        scrollProgressRef={scrollProgressRef}
        paused={paused}
        reducedMotion={reducedMotion}
      />

      {/* Top Floating Navigation Bar (Reference Image 1 Style) */}
      <header className="fixed top-0 inset-x-0 z-40 px-4 sm:px-8 py-4 flex items-center justify-between gap-4 pointer-events-none">
        <Magnetic strength={0.25} className="pointer-events-auto">
          <button
            type="button"
            onClick={() => scrollToSection('beranda')}
            className="rounded-[10px] transition-opacity hover:opacity-85 cursor-pointer"
          >
            <BabariLogo darkHero size="sm" showTagline={false} />
          </button>
        </Magnetic>

        {/* Center frosted glass pill nav (Desktop) */}
        <nav
          aria-label="Navigasi utama"
          className="pointer-events-auto hidden md:flex items-center gap-1 p-1 rounded-full bg-white/[0.06] backdrop-blur-xl border border-white/12 shadow-lg"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className={`relative px-4 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active ? 'text-white' : 'text-white/62 hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="welcome-top-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-white/16 border border-white/18"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="pointer-events-auto flex items-center gap-2">
          <Magnetic strength={0.25}>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'Lanjutkan animasi 3D' : 'Jeda animasi 3D'}
              title={paused ? 'Lanjutkan animasi 3D' : 'Jeda animasi 3D'}
              className="w-9 h-9 rounded-full flex items-center justify-center border border-white/18 bg-white/[0.07] hover:bg-white/[0.16] text-white backdrop-blur-md transition-colors cursor-pointer"
            >
              {paused ? (
                <Play className="w-3.5 h-3.5 ml-0.5" aria-hidden="true" />
              ) : (
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </Magnetic>

          <Magnetic strength={0.25}>
            <button
              type="button"
              onClick={() =>
                isAuthenticated
                  ? navigate((user?.sku_count ?? 0) === 0 ? '/onboarding' : '/')
                  : scrollToSection('masuk')
              }
              className="h-9 px-4 sm:px-5 rounded-full border border-white/30 bg-white/[0.1] hover:bg-white text-white hover:text-[#07090D] backdrop-blur-md text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-sm"
            >
              <span>{isAuthenticated ? 'Dashboard' : 'Masuk'}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />
            </button>
          </Magnetic>

          <Magnetic strength={0.25} className="md:hidden">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? 'Tutup menu' : 'Buka menu navigasi'}
              className="h-9 px-3.5 rounded-full border border-white/20 bg-white/[0.08] hover:bg-white/[0.16] text-white backdrop-blur-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>{menuOpen ? 'Tutup' : 'Menu'}</span>
              {menuOpen && <X className="w-3.5 h-3.5" aria-hidden="true" />}
            </button>
          </Magnetic>
        </div>
      </header>

      {/* Mobile Slide-Down Drawer */}
      <AnimatePresence>
        {menuOpen && (
          <motion.nav
            aria-label="Navigasi mobile"
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-30 bg-[#07090D]/95 backdrop-blur-2xl flex flex-col justify-center px-8 md:hidden"
          >
            <div className="w-full flex flex-col gap-3">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className="flex items-baseline gap-4 text-left py-2.5 border-b border-white/10 hover:border-white/40 transition-colors cursor-pointer"
                >
                  <span className="font-mono text-xs text-white/45">{item.num}</span>
                  <span className="text-3xl font-bold tracking-tight text-white/88 hover:text-white">
                    {item.label}
                  </span>
                </button>
              ))}
              <div className="pt-6 flex flex-wrap items-center gap-3">
                <Link
                  to="/login"
                  className="px-5 py-2.5 rounded-full bg-white text-[#07090D] text-xs font-bold"
                >
                  Halaman Login →
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    handleDemoLogin();
                  }}
                  className="px-5 py-2.5 rounded-full bg-white/10 border border-white/20 text-white text-xs font-semibold cursor-pointer"
                >
                  Demo 1-Klik
                </button>
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>

      {/* Thin Right-Edge Scroll Progress Rail */}
      <div
        aria-hidden="true"
        className="fixed right-3 sm:right-5 top-1/2 -translate-y-1/2 z-30 h-28 w-[3px] rounded-full bg-white/15 overflow-hidden pointer-events-none"
      >
        <div
          ref={progressBarRef}
          className="w-full h-full origin-top rounded-full bg-white"
          style={{ transform: 'scaleY(0)' }}
        />
      </div>

      {/* Main Content */}
      <main className="relative z-10">
        {/* SECTION 1: Eclipse Hero + 5-Card Frosted Glass Bento Showcase (Reference Image 1) */}
        <section
          id="beranda"
          className="relative min-h-[100vh] flex flex-col justify-center items-center px-5 sm:px-8 pt-28 pb-20"
        >
          <div className="w-full max-w-6xl mx-auto flex flex-col items-center text-center">
            <Magnetic strength={0.2}>
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/[0.08] backdrop-blur-xl border border-white/16 text-xs font-medium text-white/88 shadow-lg mb-6">
                <span className="w-2 h-2 rounded-full bg-white babari-live-dot" aria-hidden="true" />
                <span>Asisten Untung &amp; Arus Kas • UMKM F&amp;B</span>
              </div>
            </Magnetic>

            <h1 className="text-4xl sm:text-6xl lg:text-[68px] font-bold tracking-[-0.035em] leading-[1.06] text-white text-balance">
              <RevealText text="Kendalikan Penuh" />
              <br />
              <span className="babari-gradient-text-flow inline-block bg-gradient-to-r from-[#FFFFFF] via-[#CBD5E1] to-[#94A3B8] bg-clip-text text-transparent">
                Keuntungan Toko Anda
              </span>
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
              className="mt-5 max-w-xl text-sm sm:text-base text-white/70 leading-relaxed"
            >
              Platform pintar yang memantau harga bahan, potongan aplikasi, dan kasir toko Anda secara otomatis — selalu dalam persetujuan Anda.
            </motion.p>

            {/* Centered CTA Row */}
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Magnetic strength={0.3}>
                <button
                  type="button"
                  onClick={() => scrollToSection('masuk')}
                  className="babari-sheen h-12 pl-6 pr-2.5 rounded-full bg-gradient-to-r from-[#FFFFFF] via-[#E2E8F0] to-[#CBD5E1] text-[#0B0E14] text-sm font-bold inline-flex items-center gap-3 shadow-[0_14px_40px_-10px_rgba(255,255,255,0.42)] hover:brightness-105 transition-all cursor-pointer"
                >
                  <span>Mulai Gratis Sekarang</span>
                  <span className="w-7 h-7 rounded-full bg-[#0B0E14] text-white flex items-center justify-center shrink-0">
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </button>
              </Magnetic>

              <Magnetic strength={0.28}>
                <button
                  type="button"
                  onClick={handleDemoLogin}
                  disabled={demoLoading}
                  className="h-12 px-6 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/18 backdrop-blur-xl text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  {demoLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="w-4 h-4 text-white/85" aria-hidden="true" />
                  )}
                  <span>Coba Demo 1-Klik</span>
                </button>
              </Magnetic>
            </div>

            {/* 5-Card Frosted Glass Fintech Bento Showcase */}
            <div className="w-full mt-12 sm:mt-14 grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch text-left">
              {/* Left Column */}
              <div className="md:col-span-3 flex flex-col gap-4">
                <TiltCard
                  dark
                  max={10}
                  className="flex-1 rounded-[22px] bg-white/[0.06] backdrop-blur-2xl border border-white/14 shadow-2xl"
                >
                  <div className="p-5 flex flex-col justify-between gap-3 h-full">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-white/75">Kesehatan Untung</span>
                      <span className="w-2 h-2 rounded-full bg-white/70" aria-hidden="true" />
                    </div>
                    <div className="flex items-center justify-center py-1 relative">
                      <svg width="112" height="112" viewBox="0 0 112 112" className="-rotate-90" aria-hidden="true">
                        <circle cx="56" cy="56" r={healthR} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="7" />
                        <motion.circle
                          cx="56"
                          cy="56"
                          r={healthR}
                          fill="none"
                          stroke="url(#babariRingSilver)"
                          strokeWidth="7"
                          strokeLinecap="round"
                          strokeDasharray={healthCirc}
                          initial={{ strokeDashoffset: healthCirc }}
                          animate={{ strokeDashoffset: healthOffset }}
                          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                        <span className="text-xl font-bold tabular-nums text-white">23,4%</span>
                        <span className="text-[10px] text-white/55">Rata-rata</span>
                      </div>
                    </div>
                    <span className="text-[11px] text-white/60 text-center">
                      Di atas batas aman 15%
                    </span>
                  </div>
                </TiltCard>

                <TiltCard
                  dark
                  max={10}
                  className="rounded-[22px] bg-white/[0.06] backdrop-blur-2xl border border-white/14 shadow-2xl"
                >
                  <div className="p-5 flex flex-col gap-2">
                    <span className="text-xs font-medium text-white/75">Kas Stok Cair</span>
                    <span className="text-xl font-bold tabular-nums text-white">+Rp 1.275.000</span>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[10.5px] text-white/50">diperbarui hari ini</span>
                      <svg viewBox="0 0 72 22" className="w-16 h-5 shrink-0" fill="none" aria-hidden="true">
                        <motion.path
                          d="M2 18 C 14 17, 24 10, 38 12 C 50 14, 58 6, 70 3"
                          stroke="#E2E8F0"
                          strokeWidth="2"
                          strokeLinecap="round"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 1.1, delay: 0.25 }}
                        />
                      </svg>
                    </div>
                  </div>
                </TiltCard>
              </div>

              {/* Center Focal Glass Card with ghost depth panels */}
              <div className="md:col-span-6 relative flex flex-col">
                {/* Ghost frosted layers behind center card echoing Reference Image 1 */}
                <div
                  aria-hidden="true"
                  className="hidden lg:block pointer-events-none absolute -left-5 -right-5 top-4 bottom-4 -z-10 rounded-[28px] bg-white/[0.03] border border-white/8 backdrop-blur-md"
                />
                <div
                  aria-hidden="true"
                  className="hidden lg:block pointer-events-none absolute -left-2.5 -right-2.5 top-2 bottom-2 -z-10 rounded-[26px] bg-white/[0.04] border border-white/10"
                />

                <TiltCard
                  dark
                  max={8}
                  className="flex-1 rounded-[26px] border border-white/28 bg-gradient-to-b from-white/[0.14] via-white/[0.07] to-[#0D1017]/90 backdrop-blur-2xl shadow-[0_24px_70px_-15px_rgba(226,232,240,0.22)]"
                >
                  <div className="p-6 sm:p-8 flex flex-col justify-between gap-6 h-full min-h-[290px]">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-col gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-white/68">
                          Total Potensi Untung Terlindungi
                        </span>
                        <span className="self-start inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/20 text-[11px] font-semibold text-white">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-safe babari-live-dot" aria-hidden="true" />
                          Dipantau Real-Time
                        </span>
                      </div>

                      <div className="hidden sm:block -my-2 -mr-2">
                        <BabariLogo3D
                          variant="dark"
                          size={56}
                          paused={paused}
                          reducedMotion={reducedMotion}
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <div className="flex items-baseline gap-2.5 flex-wrap">
                        <span className="text-4xl sm:text-[50px] font-bold tracking-tight tabular-nums text-white leading-none">
                          Rp 4.825.000
                        </span>
                        <span className="text-xs text-white/60">/bulan</span>
                      </div>
                      <span className="text-xs text-white/55">
                        Estimasi dari penyesuaian harga &amp; paket promo stok lama
                      </span>
                    </div>

                    {/* Diagonal sheen divider + bottom 2-col metrics */}
                    <div className="pt-5 border-t border-white/15 grid grid-cols-2 gap-4">
                      <div className="rounded-[16px] bg-white/[0.06] border border-white/10 p-3.5">
                        <span className="block text-[11px] text-white/58">Omzet Kasir Hari Ini</span>
                        <span className="block text-lg sm:text-xl font-bold text-white tabular-nums mt-0.5">
                          Rp 1.850.000
                        </span>
                      </div>
                      <div className="rounded-[16px] bg-white/[0.06] border border-white/10 p-3.5">
                        <span className="block text-[11px] text-white/58">Modal &amp; Potongan</span>
                        <span className="block text-lg sm:text-xl font-bold text-white/90 tabular-nums mt-0.5">
                          Rp 1.120.000
                        </span>
                      </div>
                    </div>
                  </div>
                </TiltCard>
              </div>

              {/* Right Column */}
              <div className="md:col-span-3 flex flex-col gap-4">
                <TiltCard
                  dark
                  max={10}
                  className="flex-1 rounded-[22px] bg-white/[0.06] backdrop-blur-2xl border border-white/14 shadow-2xl"
                >
                  <div className="p-5 flex flex-col gap-3 h-full justify-between">
                    <span className="text-xs font-medium text-white/75">Pantauan Menu</span>
                    <div className="flex flex-col gap-2.5">
                      {HERO_MENU_ITEMS.map((item) => (
                        <div
                          key={item.name}
                          className="flex items-center justify-between gap-2.5 rounded-[12px] bg-white/[0.05] border border-white/10 px-3 py-2"
                        >
                          <div className="min-w-0">
                            <span className="block text-xs font-semibold text-white truncate">
                              {item.name}
                            </span>
                            <span className="block text-[10.5px] text-white/55 tabular-nums">
                              Untung {item.pct}%
                            </span>
                          </div>
                          <MiniRing pct={item.pct * 2.8} size={30} stroke={2.8} />
                        </div>
                      ))}
                    </div>
                  </div>
                </TiltCard>

                <TiltCard
                  dark
                  max={10}
                  className="rounded-[22px] bg-white/[0.06] backdrop-blur-2xl border border-white/14 shadow-2xl"
                >
                  <div className="p-5 flex flex-col gap-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-white/75">Target Untung Toko</span>
                      <span className="font-semibold text-white tabular-nums">80%</span>
                    </div>
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      <span className="text-lg font-bold text-white tabular-nums">Rp 4.825.000</span>
                      <span className="text-[11px] text-white/50">/ Rp 6,0 Jt</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-white/12 overflow-hidden">
                      <motion.div
                        className="h-full rounded-full bg-gradient-to-r from-[#94A3B8] via-[#E2E8F0] to-[#FFFFFF]"
                        initial={{ width: '0%' }}
                        animate={{ width: '80%' }}
                        transition={{ duration: 1.15, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </div>
                  </div>
                </TiltCard>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: Asymmetric Editorial + 3D Metallic Concentric Rings Centerpiece (Reference Image 2) */}
        <section
          id="tentang"
          className="relative min-h-[105vh] flex flex-col justify-center px-5 sm:px-8 py-28"
        >
          <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left Giant Stacked Headline */}
            <motion.div
              initial={{ opacity: 0, x: -24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-5 flex flex-col gap-5"
            >
              <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-white/55">
                Tentang babari
              </span>
              <h2 className="text-4xl sm:text-6xl font-bold leading-[1.03] tracking-[-0.035em] text-white">
                Asisten pintar
                <br />
                penjaga untung
                <br />
                <span className="babari-gradient-text-flow bg-gradient-to-r from-white via-[#CBD5E1] to-[#64748B] bg-clip-text text-transparent">
                  bisnis F&amp;B.
                </span>
              </h2>
              <p className="text-sm sm:text-base text-white/62 max-w-sm leading-relaxed">
                Bekerja otomatis di belakang layar. Keputusan tetap 100% di tangan Anda.
              </p>
            </motion.div>

            {/* Right Overlapping F&B Pill Cluster + Smoked Glass Card (leaving center open for 3D gimbal rings) */}
            <motion.div
              initial={{ opacity: 0, x: 24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.65, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-5 lg:col-start-8 flex flex-col items-start lg:items-end gap-4"
            >
              <MouseParallax depth={-18}>
                <div className="flex items-center -space-x-2">
                  {CREW_BADGES.map((label) => (
                    <motion.span
                      key={label}
                      data-cursor="hover"
                      whileHover={{ y: -4, scale: 1.08, zIndex: 20 }}
                      className="relative px-3.5 py-2 rounded-full bg-white/12 hover:bg-white text-white hover:text-[#0B0E14] border border-white/25 backdrop-blur-xl text-xs font-semibold shadow-lg transition-colors cursor-default"
                    >
                      {label}
                    </motion.span>
                  ))}
                </div>
              </MouseParallax>

              <TiltCard
                dark
                max={9}
                className="w-full rounded-[22px] bg-[#11151E]/78 backdrop-blur-2xl border border-white/16 shadow-2xl"
              >
                <div className="p-6 sm:p-7 flex flex-col gap-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-white/50">
                      Connecting Value. Creating More.
                    </span>
                    <span className="w-2 h-2 rounded-full bg-white/75" aria-hidden="true" />
                  </div>
                  <p className="text-sm sm:text-[15px] text-white/90 leading-relaxed">
                    &ldquo;Banyak pemilik kedai kopi, bakery, snack, dan resto baru sadar untungnya tipis saat tutup buku bulanan. <strong className="text-white">babari</strong> membantu mendeteksi kebocoran lebih awal, menyiapkan saran harga &amp; promo yang masuk akal, dan menunggu tombol Setuju dari Anda sebelum dijalankan.&rdquo;
                  </p>
                </div>
              </TiltCard>
            </motion.div>
          </div>

          {/* Bottom Wide Frosted-Glass Summary Card (echoing Reference Image 2 bottom bar) */}
          <div className="w-full max-w-6xl mx-auto mt-14">
            <TiltCard
              dark
              max={5}
              className="rounded-[26px] bg-white/[0.05] backdrop-blur-2xl border border-white/12 shadow-2xl"
            >
              <div className="p-7 sm:p-9 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-5">
                  <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/50 block mb-2">
                    Visi Kami
                  </span>
                  <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                    Mengapa babari hadir?
                  </h3>
                </div>
                <p className="md:col-span-7 text-sm sm:text-base text-white/72 leading-relaxed">
                  babari menjembatani pencatatan kasir harian dengan perlindungan untung otomatis bagi UMKM Indonesia. Dari pantau harga bahan, kasir QRIS, hingga pesan negosiasi ke supplier — semuanya menyatu dalam satu ruang kerja yang rapi dan mudah dipahami.
                </p>
              </div>
            </TiltCard>
          </div>
        </section>

        {/* SECTION 3: Cara Kerja (3 Symmetrical Dark Frosted Pillars + 4-Step Flow Strip) */}
        <section
          id="arsitektur"
          className="relative min-h-[100vh] flex flex-col justify-center items-center px-5 sm:px-8 py-28"
        >
          <div className="w-full max-w-6xl mx-auto flex flex-col gap-12">
            <div className="max-w-2xl mx-auto text-center">
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/55">
                Cara Kerja babari
              </span>
              <h2 className="text-3xl sm:text-5xl font-bold tracking-tight mt-3 text-white text-balance">
                Tiga Langkah Menjaga Untung Toko Anda
              </h2>
              <p className="text-sm sm:text-base text-white/65 mt-3 leading-relaxed">
                Sederhana, transparan, dan selalu menunggu persetujuan Anda sebelum dijalankan.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
              {PILLARS.map((p, idx) => {
                const Icon = p.icon;
                return (
                  <motion.div
                    key={p.num}
                    initial={{ opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.3 }}
                    transition={{
                      duration: 0.5,
                      delay: idx * 0.08,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="h-full"
                  >
                    <TiltCard
                      dark
                      max={11}
                      className="rounded-[24px] bg-white/[0.06] hover:bg-white/[0.11] backdrop-blur-2xl border border-white/14 shadow-2xl h-full transition-colors"
                    >
                      <article className="p-7 flex flex-col justify-between gap-6 h-full">
                        <div className="flex flex-col gap-4">
                          <div className="flex items-center justify-between gap-3">
                            <span className="w-11 h-11 rounded-[14px] bg-white/12 border border-white/20 flex items-center justify-center text-white">
                              <Icon className="w-5 h-5" aria-hidden="true" />
                            </span>
                            <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-white/85">
                              {p.tag}
                            </span>
                          </div>

                          <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                            {p.title}
                          </h3>

                          <p className="text-sm text-white/72 leading-relaxed">
                            {p.desc}
                          </p>
                        </div>

                        <div className="pt-4 border-t border-white/12 flex items-center justify-between text-xs font-semibold text-white/90">
                          <span>{p.highlight}</span>
                          <span className="text-white/45 font-bold">{p.num}</span>
                        </div>
                      </article>
                    </TiltCard>
                  </motion.div>
                );
              })}
            </div>

            {/* 4-Step Interactive Flow Strip */}
            <div className="rounded-[24px] bg-white/[0.04] backdrop-blur-xl border border-white/12 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                '1. Deteksi Harga Naik',
                '2. Hitung Saran Untung',
                '3. Anda Klik Setujui',
                '4. Menu & Kasir Terbarui',
              ].map((step, i) => (
                <motion.div
                  key={step}
                  data-cursor="hover"
                  whileHover={{ y: -3, scale: 1.03 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 20 }}
                  className="group flex items-center gap-3 px-4 py-3 rounded-[16px] bg-white/[0.06] hover:bg-white text-sm font-semibold text-white hover:text-[#0B0E14] border border-white/14 hover:border-white transition-colors cursor-default"
                >
                  <span className="w-6 h-6 rounded-full bg-white group-hover:bg-[#0B0E14] text-[#0B0E14] group-hover:text-white text-[11px] flex items-center justify-center shrink-0 transition-colors">
                    {i + 1}
                  </span>
                  <span>{step.replace(/^\d+\.\s/, '')}</span>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 4: Keunggulan Utama (4 Dark-Silver Glass TiltCard Metrics) */}
        <section
          id="metrik"
          className="relative min-h-[68vh] flex flex-col justify-center items-center px-5 sm:px-8 py-24"
        >
          <div className="w-full max-w-6xl mx-auto flex flex-col gap-10">
            <div className="text-center max-w-2xl mx-auto">
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/55">
                Keunggulan Utama
              </span>
              <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-white mt-3">
                Dirancang Siap Pakai Untuk Operasional Harian
              </h2>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {METRICS.map((m) => (
                <TiltCard
                  key={m.label}
                  dark
                  max={12}
                  className="rounded-[22px] bg-white/[0.07] backdrop-blur-xl border border-white/15 shadow-2xl"
                >
                  <div className="p-6 flex flex-col gap-2 text-center items-center h-full justify-center">
                    <span className="text-3xl sm:text-4xl font-bold tracking-tight text-white tabular-nums">
                      {m.value}
                    </span>
                    <span className="text-sm font-semibold text-white/90">
                      {m.label}
                    </span>
                    <span className="text-xs text-white/58">{m.sub}</span>
                  </div>
                </TiltCard>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 5: Akses Sistem & Signature Gray-White babari Login Card */}
        <section
          id="masuk"
          className="relative min-h-[100vh] flex flex-col justify-center items-center px-5 sm:px-8 py-24"
        >
          <div className="relative z-10 w-full max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Editorial Copy Left */}
            <div className="lg:col-span-5 flex flex-col gap-5 text-white">
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/55">
                Akses Sistem
              </span>
              <h2 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-white">
                Siap Mengamankan Untung Toko Anda?
              </h2>
              <p className="text-sm text-white/68 leading-relaxed">
                Masuk ke Command Center babari atau langsung jelajahi simulasi lengkap 15 menu Kopi Senja dengan satu klik.
              </p>

              <ul className="flex flex-col gap-2.5 pt-2 text-sm text-white/85">
                {[
                  'Upload Excel/CSV atau tempel chat nota WA supplier',
                  'Simulasi kenaikan harga bahan & potongan aplikasi',
                  'Kasir QRIS, kembalian tunai, & antrean dapur otomatis',
                ].map((line) => (
                  <motion.li
                    key={line}
                    whileHover={{ x: 6 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 22 }}
                    className="flex items-center gap-2.5 cursor-default"
                  >
                    <CheckCircle2 className="w-4 h-4 text-white shrink-0" aria-hidden="true" />
                    <span>{line}</span>
                  </motion.li>
                ))}
              </ul>

              <div className="pt-2">
                <Magnetic strength={0.2}>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/80 hover:text-white underline underline-offset-4"
                  >
                    Buka halaman login penuh
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </Magnetic>
              </div>
            </div>

            {/* Embedded Fixed-Height Signature Silver-White Auth Card Right */}
            <div className="lg:col-span-7">
              <TiltCard max={3.5} elevate={0} glare={false} className="rounded-[26px]">
                {isAuthenticated ? (
                  <div className="babari-shell rounded-[26px] p-8 sm:p-10 flex flex-col justify-center items-start gap-5 min-h-[360px] text-[#12151C]">
                    <span className="px-3 py-1 rounded-full bg-emerald-bg text-emerald-text border border-emerald-safe/30 text-xs font-semibold">
                      Sesi Aktif
                    </span>
                    <div>
                      <h3 className="text-2xl font-bold text-[#12151C]">
                        Halo, {user?.store_name || 'Pengguna babari'}!
                      </h3>
                      <p className="text-sm text-[#525866] mt-1">
                        Anda sudah masuk ke akun {user?.email}. Lanjutkan ke Command Center untuk memantau keuntungan &amp; saran AI.
                      </p>
                    </div>
                    <TactileButton
                      onClick={() =>
                        navigate((user?.sku_count ?? 0) === 0 ? '/onboarding' : '/')
                      }
                      className="px-6 py-3 text-sm"
                    >
                      <span>Buka Command Center</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </TactileButton>
                  </div>
                ) : (
                  <div className="babari-shell rounded-[26px] p-6 sm:p-9 lg:h-[676px] flex flex-col overflow-hidden text-[#12151C]">
                    {/* Fixed Segmented Toggle */}
                    <div
                      className="p-1 rounded-full bg-[#F3F4F6] border border-[#E6E8EC] grid grid-cols-2 gap-1 shrink-0"
                      role="tablist"
                      aria-label="Mode akses landing"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={mode === 'masuk'}
                        onClick={() => {
                          setMode('masuk');
                          setErrorMsg('');
                          setConfirmPassword('');
                        }}
                        className={`relative h-10 px-4 rounded-full text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center whitespace-nowrap ${
                          mode === 'masuk'
                            ? 'text-white'
                            : 'text-light-on-surface-variant hover:text-[#12151C]'
                        }`}
                      >
                        {mode === 'masuk' && <NavPillIndicator layoutId="landing-auth-pill" />}
                        <span className="relative z-10">Masuk</span>
                      </button>

                      <button
                        type="button"
                        role="tab"
                        aria-selected={mode === 'daftar'}
                        onClick={() => {
                          setMode('daftar');
                          setErrorMsg('');
                          setConfirmPassword('');
                        }}
                        className={`relative h-10 px-4 rounded-full text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center whitespace-nowrap ${
                          mode === 'daftar'
                            ? 'text-white'
                            : 'text-light-on-surface-variant hover:text-[#12151C]'
                        }`}
                      >
                        {mode === 'daftar' && <NavPillIndicator layoutId="landing-auth-pill" />}
                        <span className="relative z-10">Daftar Toko Baru</span>
                      </button>
                    </div>

                    {/* Fixed Header Slot */}
                    <div className="mt-5 min-h-[54px] shrink-0">
                      <h3 className="text-xl font-bold text-[#12151C]">
                        {mode === 'daftar' ? 'Buat Command Center Toko' : 'Masuk ke Command Center'}
                      </h3>
                      <p className="text-xs text-[#525866] mt-1">
                        {mode === 'daftar'
                          ? 'Mulai pantau untung & arus kas bisnis F&B Anda.'
                          : 'Akses beranda, saran AI, & kasir QRIS toko Anda.'}
                      </p>
                    </div>

                    <form className="flex flex-col flex-1 mt-2" onSubmit={handleSubmit}>
                      <div className="min-h-[24px] mb-1">
                        <AnimatePresence mode="wait">
                          {errorMsg && (
                            <motion.div
                              key={errorMsg}
                              role="alert"
                              initial={{ opacity: 0, y: -4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -4 }}
                              transition={{ duration: 0.16 }}
                              className="rounded-[10px] bg-coral-bg border border-coral-danger/35 px-3 py-1.5 text-xs font-medium text-coral-text"
                            >
                              {errorMsg}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>

                      <div className="flex flex-col gap-3">
                        <div className="flex flex-col gap-1">
                          <label htmlFor={emailId} className="text-xs font-semibold text-[#12151C]">
                            Email
                          </label>
                          <input
                            id={emailId}
                            type="email"
                            required
                            autoComplete="email"
                            placeholder="pemilik@kopisenja.id"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full h-[44px] rounded-[12px] border border-[#E2E6EC] bg-white px-4 text-sm text-[#12151C] placeholder:text-light-outline"
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <div className="flex items-center justify-between gap-2">
                            <label htmlFor={passId} className="text-xs font-semibold text-[#12151C]">
                              Password
                            </label>
                            {mode === 'masuk' && (
                              <button
                                type="button"
                                onClick={() => setForgotOpen(true)}
                                className="text-[11px] font-semibold text-[#525866] hover:text-[#12151C] hover:underline cursor-pointer"
                              >
                                Lupa password?
                              </button>
                            )}
                          </div>
                          <div className="relative">
                            <input
                              id={passId}
                              type={showPassword ? 'text' : 'password'}
                              required
                              minLength={6}
                              autoComplete={mode === 'daftar' ? 'new-password' : 'current-password'}
                              placeholder="••••••••••••"
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              className="w-full h-[44px] rounded-[12px] border border-[#E2E6EC] bg-white pl-4 pr-11 text-sm text-[#12151C] placeholder:text-light-outline"
                            />
                            <button
                              type="button"
                              aria-pressed={showPassword}
                              aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                              onClick={() => setShowPassword((prev) => !prev)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-light-outline hover:text-[#12151C] cursor-pointer"
                            >
                              {showPassword ? (
                                <EyeOff className="w-4 h-4" aria-hidden="true" />
                              ) : (
                                <Eye className="w-4 h-4" aria-hidden="true" />
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="min-h-[96px]">
                          <AnimatePresence mode="wait">
                            {mode === 'daftar' && (
                              <motion.div
                                key="landing-register-extras"
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -4 }}
                                transition={{ duration: 0.16 }}
                                className="flex flex-col gap-2"
                              >
                                <PasswordStrengthBar password={password} />
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  <div className="flex flex-col gap-1">
                                    <label htmlFor={storeId} className="text-xs font-semibold text-[#12151C]">
                                      Nama Toko
                                    </label>
                                    <input
                                      id={storeId}
                                      type="text"
                                      required
                                      placeholder="Kopi Senja"
                                      value={storeName}
                                      onChange={(e) => setStoreName(e.target.value)}
                                      className="w-full h-[44px] rounded-[12px] border border-[#E2E6EC] bg-white px-3.5 text-sm text-[#12151C] placeholder:text-light-outline"
                                    />
                                  </div>
                                  <div className="flex flex-col gap-1">
                                    <label htmlFor={confirmPassId} className="text-xs font-semibold text-[#12151C]">
                                      Ulangi Password
                                    </label>
                                    <input
                                      id={confirmPassId}
                                      type={showPassword ? 'text' : 'password'}
                                      required
                                      minLength={6}
                                      autoComplete="new-password"
                                      placeholder="Konfirmasi"
                                      value={confirmPassword}
                                      onChange={(e) => setConfirmPassword(e.target.value)}
                                      className={`w-full h-[44px] rounded-[12px] border bg-white px-3.5 text-sm text-[#12151C] placeholder:text-light-outline ${
                                        confirmPassword && confirmPassword !== password
                                          ? 'border-coral-danger'
                                          : 'border-[#E2E6EC]'
                                      }`}
                                    />
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>

                      <div className="mt-auto pt-3 flex flex-col gap-3">
                        <TactileButton
                          type="submit"
                          disabled={submitting || demoLoading}
                          variant="primary"
                          className="w-full h-[46px] text-sm"
                        >
                          {submitting && (
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          )}
                          <span>
                            {mode === 'daftar'
                              ? 'Daftar & Lanjutkan Setup'
                              : 'Masuk ke Command Center'}
                          </span>
                        </TactileButton>

                        <div className="flex items-center gap-3">
                          <div className="h-px flex-1 bg-[#E2E6EC]" />
                          <span className="text-[11px] text-light-outline">atau</span>
                          <div className="h-px flex-1 bg-[#E2E6EC]" />
                        </div>

                        <TactileButton
                          onClick={handleDemoLogin}
                          disabled={demoLoading || submitting}
                          variant="secondary"
                          className="w-full h-[46px] text-sm bg-[#F3F4F6] border-[#D8DCE2] hover:bg-[#E5E8EC] text-[#12151C]"
                        >
                          {demoLoading ? (
                            <Loader2 className="w-4 h-4 animate-spin text-[#374151]" aria-hidden="true" />
                          ) : (
                            <Sparkles className="w-4 h-4 text-[#374151]" aria-hidden="true" />
                          )}
                          <span>Coba Akun Demo (1-Klik — Kopi Senja)</span>
                        </TactileButton>
                      </div>
                    </form>
                  </div>
                )}
              </TiltCard>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Minimal Dark-Glass Footer */}
      <footer className="relative z-10 px-6 sm:px-10 py-8 border-t border-white/10 bg-[#080A0F]/80 backdrop-blur-md text-white/70">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <BabariLogo darkHero size="sm" showTagline />
          <div className="flex flex-wrap items-center gap-5 text-xs font-medium">
            <Magnetic strength={0.2}>
              <button
                type="button"
                onClick={() => scrollToSection('tentang')}
                className="hover:text-white cursor-pointer transition-colors"
              >
                Tentang
              </button>
            </Magnetic>
            <Magnetic strength={0.2}>
              <button
                type="button"
                onClick={() => scrollToSection('arsitektur')}
                className="hover:text-white cursor-pointer transition-colors"
              >
                Cara Kerja
              </button>
            </Magnetic>
            <Magnetic strength={0.2}>
              <Link to="/login" className="hover:text-white transition-colors">
                Masuk
              </Link>
            </Magnetic>
            <span className="text-white/40">© {new Date().getFullYear()} babari</span>
          </div>
        </div>
      </footer>

      <ForgotPasswordModal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        initialEmail={email}
        onResetSuccess={(resetEmail) => {
          setEmail(resetEmail);
          setPassword('');
          setMode('masuk');
        }}
      />
    </div>
  );
}
