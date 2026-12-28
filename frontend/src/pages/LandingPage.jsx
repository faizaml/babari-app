import React, { useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown,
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
  Zap,
} from 'lucide-react';
import BabariLogo from '../components/BabariLogo';
import BabariLogo3D from '../components/BabariLogo3D';
import ForgotPasswordModal from '../components/ForgotPasswordModal';
import Landing3DStage from '../components/Landing3DStage';
import { NavPillIndicator, TactileButton, useToast } from '../components/MotionPrimitives';
import PasswordStrengthBar from '../components/PasswordStrengthBar';
import { useAuth } from '../context/AuthContext';

const PILLARS = [
  {
    num: '01',
    icon: TrendingUp,
    title: 'Dual-Layer Price Watcher',
    tag: 'Early Warning HPP',
    desc: 'Membandingkan lonjakan nota supplier internal dengan indeks harga bahan pokok F&B pasar agar kenaikan tidak wajar langsung terdeteksi.',
    metric: 'Layer 1 Internal vs Layer 2 Pasar',
  },
  {
    num: '02',
    icon: Layers,
    title: 'Deterministic Margin Engine',
    tag: '0% Halusinasi Angka',
    desc: 'AI Gemini hanya bertindak sebagai analis & orkestrator. Seluruh rumus HPP, biaya admin platform, dan margin bersih dieksekusi Python secara eksak.',
    metric: 'margin_bersih = jual − hpp − admin',
  },
  {
    num: '03',
    icon: ShieldCheck,
    title: 'HITL Gate & Live POS Sync',
    tag: 'Kontrol Penuh Pemilik',
    desc: 'Agen wajib berhenti di PENDING_APPROVAL. Setelah Anda klik Setuju, harga katalog, bundling dead-stock, RFQ Telegram, dan stok kasir otomatis sinkron.',
    metric: 'PENDING → EXECUTING → EXECUTED',
  },
];

const METRICS = [
  { value: '15 SKU', label: 'Data Demo F&B', sub: 'Kopi, Snack, Bakery, Fresh' },
  { value: '0%', label: 'Halusinasi Hitung', sub: 'Audit Python Deterministik' },
  { value: '3 dtk', label: 'Auto-Sync Live', sub: 'Approval, Kasir & Dapur' },
  { value: '1-Klik', label: 'RFQ Telegram', sub: 'Terkirim ke @babari_agent_bot' },
];

const FLOATING_BADGES = [
  { text: 'Margin +18.4%', pos: 'top-[20%] left-[6%] lg:left-[9%]', dot: 'bg-emerald-safe' },
  { text: 'HPP Watch Live', pos: 'top-[24%] right-[6%] lg:right-[10%]', dot: 'bg-amber-warn' },
  { text: 'Auto-Bundle Ready', pos: 'bottom-[26%] left-[5%] lg:left-[8%]', dot: 'bg-white' },
  { text: 'HITL Gate Locked', pos: 'bottom-[22%] right-[6%] lg:right-[9%]', dot: 'bg-emerald-safe' },
];

export default function LandingPage() {
  const { isAuthenticated, user, login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const scrollProgressRef = useRef(0);
  const progressBarRef = useRef(null);

  const [isDarkHeader, setIsDarkHeader] = useState(false);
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
    document.title = 'babari — Autonomous Profit & Cashflow Agent';
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return undefined;
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const p = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      scrollProgressRef.current = p;

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleY(${p})`;
      }

      const darkNow = p > 0.17 && p < 0.85;
      setIsDarkHeader((prev) => (prev === darkNow ? prev : darkNow));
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

  return (
    <div
      className={`relative min-h-screen overflow-x-clip ${
        paused ? 'babari-motion-paused' : ''
      }`}
    >
      {/* Full-viewport 3D scroll-driven canvas stage */}
      <Landing3DStage
        scrollProgressRef={scrollProgressRef}
        paused={paused}
        reducedMotion={reducedMotion}
      />

      {/* Lusion-inspired minimal floating header */}
      <header className="fixed top-0 inset-x-0 z-40 px-5 sm:px-8 py-5 flex items-center justify-between gap-4 pointer-events-none">
        <button
          type="button"
          onClick={() => scrollToSection('beranda')}
          className="pointer-events-auto rounded-[10px] transition-opacity hover:opacity-85 cursor-pointer"
        >
          <BabariLogo darkHero={isDarkHeader} size="sm" showTagline={false} />
        </button>

        <div className="pointer-events-auto flex items-center gap-2.5">
          {/* WCAG 2.2.2 Pause / Play control for continuous 3D background motion */}
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Lanjutkan animasi 3D' : 'Jeda animasi 3D'}
            title={paused ? 'Lanjutkan animasi 3D' : 'Jeda animasi 3D'}
            className={`w-10 h-10 rounded-full flex items-center justify-center border transition-colors cursor-pointer backdrop-blur-md ${
              isDarkHeader
                ? 'bg-white/12 border-white/22 text-white hover:bg-white/22'
                : 'bg-white/85 border-[#DDE1E7] text-[#12151C] hover:bg-white'
            }`}
          >
            {paused ? (
              <Play className="w-3.5 h-3.5 ml-0.5" aria-hidden="true" />
            ) : (
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              isAuthenticated
                ? navigate((user?.sku_count ?? 0) === 0 ? '/onboarding' : '/')
                : scrollToSection('masuk')
            }
            className={`px-4 sm:px-5 h-10 rounded-full text-[11px] font-bold tracking-[0.06em] uppercase flex items-center gap-2 transition-colors cursor-pointer shadow-sm ${
              isDarkHeader
                ? 'bg-white text-[#11141B] hover:bg-[#E5E7EB]'
                : 'bg-[#151820] text-white hover:bg-[#282E3A]'
            }`}
          >
            <span>{isAuthenticated ? 'Dashboard' : 'Masuk'}</span>
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isDarkHeader ? 'bg-[#11141B]' : 'bg-white'
              }`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Tutup menu' : 'Buka menu navigasi'}
            className={`px-4 h-10 rounded-full text-[11px] font-bold tracking-[0.06em] uppercase flex items-center gap-2 border transition-colors cursor-pointer backdrop-blur-md ${
              isDarkHeader
                ? 'bg-white/12 border-white/22 text-white hover:bg-white/22'
                : 'bg-[#ECEFF3]/92 border-[#DDE1E7] text-[#12151C] hover:bg-white'
            }`}
          >
            <span>{menuOpen ? 'Tutup' : 'Menu'}</span>
            {menuOpen ? (
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <span className="flex items-center gap-1" aria-hidden="true">
                <span className={`w-1 h-1 rounded-full ${isDarkHeader ? 'bg-white' : 'bg-[#12151C]'}`} />
                <span className={`w-1 h-1 rounded-full ${isDarkHeader ? 'bg-white' : 'bg-[#12151C]'}`} />
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Slide-down Fullscreen Navigation Drawer */}
      <AnimatePresence>
        {menuOpen && (
          <motion.nav
            aria-label="Navigasi landing page"
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-30 bg-[#0D1017]/94 backdrop-blur-2xl flex flex-col justify-center px-8 sm:px-16"
          >
            <div className="max-w-4xl mx-auto w-full flex flex-col gap-3">
              {[
                { id: 'beranda', num: '00', label: 'Beranda' },
                { id: 'tentang', num: '01', label: 'Tentang babari' },
                { id: 'arsitektur', num: '02', label: 'Arsitektur 3D' },
                { id: 'metrik', num: '03', label: 'Metrik & Bukti' },
                { id: 'masuk', num: '04', label: 'Masuk / Daftar' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className="group flex items-baseline gap-5 text-left py-2 border-b border-white/10 hover:border-white/40 transition-colors cursor-pointer"
                >
                  <span className="font-mono text-xs text-white/45 group-hover:text-white/80">
                    {item.num}
                  </span>
                  <span className="text-3xl sm:text-5xl font-bold tracking-tight text-white/82 group-hover:text-white group-hover:translate-x-2 transition-all">
                    {item.label}
                  </span>
                </button>
              ))}

              <div className="pt-6 flex flex-wrap items-center gap-3">
                <Link
                  to="/login"
                  className="px-5 py-2.5 rounded-full bg-white text-[#11141B] text-xs font-bold hover:bg-[#E5E7EB] transition-colors"
                >
                  Buka Halaman Login →
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    handleDemoLogin();
                  }}
                  className="px-5 py-2.5 rounded-full bg-white/10 border border-white/20 text-white text-xs font-semibold hover:bg-white/20 transition-colors cursor-pointer"
                >
                  Coba Akun Demo (1-Klik)
                </button>
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>

      {/* Thin Right-Edge Scroll Progress Rail (Lusion signature) */}
      <div
        aria-hidden="true"
        className="fixed right-3 sm:right-5 top-1/2 -translate-y-1/2 z-30 h-32 w-[3px] rounded-full bg-[#9CA3AF]/30 overflow-hidden pointer-events-none"
      >
        <div
          ref={progressBarRef}
          className={`w-full h-full origin-top rounded-full transition-colors duration-300 ${
            isDarkHeader ? 'bg-white' : 'bg-[#12151C]'
          }`}
          style={{ transform: 'scaleY(0)' }}
        />
      </div>

      {/* Main Scroll-Cinema Story Content */}
      <main className="relative z-10">
        {/* CHAPTER 0: Ethereal Flowing Gray-White Gradient Hero + 3D Babari Logo */}
        <section
          id="beranda"
          className="relative min-h-[108vh] flex flex-col justify-between items-center text-center px-6 pt-28 pb-12 overflow-hidden"
        >
          {/* Ambient CSS moving gray-white liquid gradient blobs */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div
              className="babari-mesh-blob-a absolute -top-24 -left-24 w-[48vw] h-[48vw] max-w-[640px] max-h-[640px] rounded-full blur-3xl opacity-70"
              style={{
                background:
                  'radial-gradient(circle, rgba(156,163,175,0.48) 0%, rgba(229,231,235,0.34) 48%, transparent 74%)',
              }}
            />
            <div
              className="babari-mesh-blob-b absolute -bottom-24 -right-24 w-[52vw] h-[52vw] max-w-[700px] max-h-[700px] rounded-full blur-3xl opacity-75"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(203,213,225,0.46) 46%, transparent 75%)',
              }}
            />
          </div>

          <div className="relative z-10 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/80 backdrop-blur-md border border-[#E2E6EC] text-xs font-semibold text-[#374151] shadow-xs">
            <span className="w-2 h-2 rounded-full bg-[#12151C] babari-live-dot" aria-hidden="true" />
            <span>Autonomous Profit &amp; Cashflow Agent • UMKM F&amp;B</span>
          </div>

          <div className="relative z-10 max-w-4xl mx-auto flex flex-col items-center gap-5 my-auto py-4">
            {/* Interactive 3D Extruded babari Mark */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="mb-1"
            >
              <BabariLogo3D
                variant="light"
                size={96}
                paused={paused}
                reducedMotion={reducedMotion}
              />
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="text-4xl sm:text-6xl lg:text-[70px] font-bold tracking-[-0.035em] leading-[1.04] text-[#12151C] text-balance"
            >
              Profit Toko Tidak Boleh{' '}
              <span className="babari-gradient-text-flow bg-gradient-to-r from-[#12151C] via-[#6B7280] to-[#12151C] bg-clip-text text-transparent">
                Bocor Diam-Diam.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-xl text-sm sm:text-base text-[#525866] leading-relaxed"
            >
              babari mengawasi kenaikan HPP supplier, biaya admin platform, dan stok mati secara real-time — lalu menyiapkan aksi penyelamatan margin yang menunggu persetujuan Anda.
            </motion.p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => scrollToSection('masuk')}
                className="babari-sheen inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#12151C] text-white text-sm font-semibold shadow-lg hover:bg-[#232833] transition-colors cursor-pointer"
              >
                <span>Mulai Sekarang</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleDemoLogin}
                disabled={demoLoading}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white/85 backdrop-blur-md border border-[#D4D9E1] text-[#12151C] text-sm font-semibold hover:bg-white transition-colors cursor-pointer"
              >
                {demoLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                )}
                <span>Coba Demo 1-Klik</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => scrollToSection('tentang')}
            className="relative z-10 inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-white/88 backdrop-blur-md border border-[#DDE1E7] text-[11px] font-bold tracking-[0.08em] uppercase text-[#12151C] shadow-sm hover:bg-white transition-colors cursor-pointer"
          >
            <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Scroll untuk Eksplorasi</span>
            <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </section>

        {/* CHAPTER 1: Deep Obsidian Orbit & About Us + Dark 3D Babari Emblem */}
        <section
          id="tentang"
          className="relative min-h-[120vh] flex flex-col justify-center items-center px-6 py-28 text-white overflow-hidden"
        >
          {/* Floating monochrome glass chips orbiting hero centerpiece */}
          <div className="hidden md:block pointer-events-none">
            {FLOATING_BADGES.map((b) => (
              <div
                key={b.text}
                className={`absolute ${b.pos} inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/8 backdrop-blur-xl border border-white/16 text-xs font-medium text-white/90 shadow-xl`}
              >
                <span className={`w-2 h-2 rounded-full ${b.dot}`} aria-hidden="true" />
                <span>{b.text}</span>
              </div>
            ))}
          </div>

          <div className="relative z-10 max-w-4xl mx-auto text-center flex flex-col items-center gap-6">
            <BabariLogo3D
              variant="dark"
              size={112}
              paused={paused}
              reducedMotion={reducedMotion}
            />

            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/60">
              Tentang babari — Connecting Value. Creating More.
            </span>

            <h2 className="text-4xl sm:text-6xl lg:text-[68px] font-bold tracking-[-0.03em] leading-[1.06] text-balance">
              Otonom. Akurat.
              <br />
              <span className="babari-gradient-text-flow bg-gradient-to-r from-white via-[#94A3B8] to-white bg-clip-text text-transparent">
                Dalam Kendali Anda.
              </span>
            </h2>

            {/* About Us Glass Card */}
            <div className="mt-4 max-w-2xl w-full rounded-[24px] bg-white/7 backdrop-blur-2xl border border-white/14 p-7 sm:p-9 text-left shadow-2xl flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono text-white/55">ABOUT US / 01</span>
                <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-white">
                  Human-in-the-Loop
                </span>
              </div>
              <p className="text-base sm:text-lg text-white/92 font-medium leading-relaxed">
                Banyak pemilik kedai kopi, bakery, snack, toko buah, dan resto baru sadar rugi setelah tutup buku bulanan — akibat lonjakan harga bahan, kenaikan komisi platform, dan stok yang mengendap.
              </p>
              <p className="text-sm text-white/68 leading-relaxed">
                <strong className="text-white">babari</strong> hadir sebagai mitra finansial berbasis AI agent untuk UMKM F&amp;B Indonesia. Ia mendeteksi kebocoran lebih awal, menghitung koreksi harga dengan rumus deterministik Python, menyusun bundling dead-stock &amp; draf negosiasi supplier ke Telegram — tanpa pernah mengubah harga sepihak sebelum Anda menekan Setuju.
              </p>
            </div>
          </div>
        </section>

        {/* CHAPTER 2: Infinite 3D Data Tunnel (Lusion Corridor!) */}
        <section
          id="arsitektur"
          className="relative min-h-[200vh] flex flex-col justify-between items-center px-6 py-32 text-white"
        >
          <div className="max-w-3xl mx-auto text-center mb-20">
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/55">
              Arsitektur Inti • 02
            </span>
            <h2 className="text-3xl sm:text-5xl font-bold tracking-tight mt-3">
              Melintasi Pipeline Cerdas babari
            </h2>
            <p className="text-sm text-white/65 mt-3 max-w-lg mx-auto">
              Setiap keputusan melewati 3 lapisan transparan sebelum menyentuh katalog live, kasir POS, dan supplier Anda.
            </p>
          </div>

          <div className="w-full max-w-4xl mx-auto flex flex-col gap-28 sm:gap-36 my-auto">
            {PILLARS.map((p, idx) => {
              const Icon = p.icon;
              return (
                <motion.article
                  key={p.num}
                  initial={{ opacity: 0, y: 28 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.35 }}
                  transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                  className={`w-full max-w-lg rounded-[24px] bg-[#121620]/72 backdrop-blur-2xl border border-white/16 p-7 sm:p-8 shadow-2xl flex flex-col gap-4 ${
                    idx % 2 === 1 ? 'self-end' : 'self-start'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 text-xs font-mono text-white/60">
                      <Icon className="w-4 h-4 text-white" aria-hidden="true" />
                      {p.num} / {p.tag}
                    </span>
                    <Zap className="w-3.5 h-3.5 text-white/45" aria-hidden="true" />
                  </div>
                  <h3 className="text-2xl font-bold text-white tracking-tight">
                    {p.title}
                  </h3>
                  <p className="text-sm text-white/75 leading-relaxed">
                    {p.desc}
                  </p>
                  <div className="pt-2 border-t border-white/10 font-mono text-[11px] text-[#CBD5E1]">
                    {p.metric}
                  </div>
                </motion.article>
              );
            })}
          </div>
        </section>

        {/* CHAPTER 3: Silver-White Horizon Metrics & Proof */}
        <section
          id="metrik"
          className="relative min-h-[82vh] flex flex-col justify-center items-center px-6 py-24"
        >
          <div className="w-full max-w-5xl mx-auto flex flex-col gap-10">
            <div className="text-center max-w-2xl mx-auto">
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#525866]">
                Bukti &amp; Transparansi • 03
              </span>
              <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#12151C] mt-3">
                Dirancang Siap Pakai Untuk Operasional Harian
              </h2>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {METRICS.map((m) => (
                <div
                  key={m.label}
                  className="babari-bento rounded-[22px] p-6 flex flex-col gap-2 text-center items-center"
                >
                  <span className="text-3xl sm:text-4xl font-bold tracking-tight text-[#12151C] tabular-nums">
                    {m.value}
                  </span>
                  <span className="text-sm font-semibold text-[#1F242E]">
                    {m.label}
                  </span>
                  <span className="text-xs text-light-outline">{m.sub}</span>
                </div>
              ))}
            </div>

            {/* Process Strip */}
            <div className="babari-shell rounded-[24px] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
              {[
                '1. Deteksi Krisis HPP',
                '2. Audit Margin Python',
                '3. Approval Pemilik',
                '4. Live POS & RFQ Telegram',
              ].map((step, i) => (
                <div key={step} className="flex items-center gap-3 text-sm font-semibold text-[#12151C]">
                  <span className="w-6 h-6 rounded-full bg-[#12151C] text-white text-[11px] flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <span>{step.replace(/^\d+\.\s/, '')}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CHAPTER 4: Embedded Consistent Login System */}
        <section
          id="masuk"
          className="relative min-h-[100vh] flex flex-col justify-center items-center px-6 py-24 overflow-hidden"
        >
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div
              className="babari-mesh-blob-b absolute -top-20 right-[-8%] w-[44vw] h-[44vw] max-w-[580px] max-h-[580px] rounded-full blur-3xl opacity-65"
              style={{
                background:
                  'radial-gradient(circle, rgba(148,163,184,0.44) 0%, rgba(229,231,235,0.28) 50%, transparent 75%)',
              }}
            />
            <div
              className="babari-mesh-blob-a absolute bottom-[-12%] left-[-6%] w-[42vw] h-[42vw] max-w-[540px] max-h-[540px] rounded-full blur-3xl opacity-70"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.92) 0%, rgba(203,213,225,0.38) 48%, transparent 76%)',
              }}
            />
          </div>

          <div className="relative z-10 w-full max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Editorial Copy Left */}
            <div className="lg:col-span-5 flex flex-col gap-5">
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#525866]">
                Akses Sistem • 04
              </span>
              <h2 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-[#12151C]">
                Siap Mengamankan Margin Toko Anda?
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                Masuk ke Command Center babari atau langsung jelajahi simulasi lengkap 15 SKU Kopi Senja dengan satu klik.
              </p>

              <ul className="flex flex-col gap-2.5 pt-2 text-sm text-[#1F242E]">
                {[
                  'Upload CSV / nota chat WA supplier otomatis',
                  'Simulasi kenaikan HPP +15% & Admin 8%',
                  'Kasir POS mini + Antrean Dapur + Export CSV',
                ].map((line) => (
                  <li key={line} className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#12151C] shrink-0" aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#374151] hover:text-[#12151C] underline underline-offset-4"
                >
                  Buka halaman login penuh
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* Embedded Fixed-Height Auth Card Right */}
            <div className="lg:col-span-7">
              {isAuthenticated ? (
                <div className="babari-shell rounded-[26px] p-8 sm:p-10 flex flex-col justify-center items-start gap-5 min-h-[360px]">
                  <span className="px-3 py-1 rounded-full bg-emerald-bg text-emerald-text border border-emerald-safe/30 text-xs font-semibold">
                    Sesi Aktif
                  </span>
                  <div>
                    <h3 className="text-2xl font-bold text-[#12151C]">
                      Halo, {user?.store_name || 'Pengguna babari'}!
                    </h3>
                    <p className="text-sm text-[#525866] mt-1">
                      Anda sudah masuk ke akun {user?.email}. Lanjutkan ke Command Center untuk memantau margin &amp; approval.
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
                <div className="babari-shell rounded-[26px] p-6 sm:p-9 lg:h-[676px] flex flex-col overflow-hidden">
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
                        ? 'Mulai pantau margin & arus kas bisnis F&B Anda.'
                        : 'Akses dashboard, trace agen, & kasir POS toko Anda.'}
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
            </div>
          </div>
        </section>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="relative z-10 px-6 sm:px-10 py-8 border-t border-[#12151C]/10 bg-white/75 backdrop-blur-md">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <BabariLogo size="sm" showTagline />
          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-[#525866]">
            <button
              type="button"
              onClick={() => scrollToSection('tentang')}
              className="hover:text-[#12151C] cursor-pointer"
            >
              Tentang Kami
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('arsitektur')}
              className="hover:text-[#12151C] cursor-pointer"
            >
              Arsitektur
            </button>
            <Link to="/login" className="hover:text-[#12151C]">
              Masuk
            </Link>
            <span className="text-light-outline">© {new Date().getFullYear()} babari</span>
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
