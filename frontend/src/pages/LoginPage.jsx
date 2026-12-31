import React, { useId, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Eye, EyeOff, Loader2, Sparkles, TrendingUp } from 'lucide-react';
import AmbientMotionBg from '../components/AmbientMotionBg';
import BabariLogo from '../components/BabariLogo';
import ForgotPasswordModal from '../components/ForgotPasswordModal';
import Login3DCanvas from '../components/Login3DCanvas';
import { NavPillIndicator, TactileButton, useToast } from '../components/MotionPrimitives';
import PasswordStrengthBar from '../components/PasswordStrengthBar';
import { useAuth } from '../context/AuthContext';
import {
  BUSINESS_TYPE_GROUPS,
  getBusinessDefaults,
  isRetailBusiness,
} from '../utils/businessProfile';

export default function LoginPage() {
  const { login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const storeId = useId();
  const bizTypeId = useId();
  const emailId = useId();
  const passId = useId();
  const confirmPassId = useId();
  const errId = useId();

  const [mode, setMode] = useState('masuk'); // 'masuk' | 'daftar'
  const [storeName, setStoreName] = useState('');
  const [businessType, setBusinessType] = useState('Toko Kelontong & Sembako');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const routeAfterAuth = (loggedInUser) => {
    if ((loggedInUser?.sku_count ?? 0) === 0) {
      navigate('/onboarding');
    } else {
      navigate('/');
    }
  };

  const switchMode = (next) => {
    setMode(next);
    setErrorMsg('');
    setConfirmPassword('');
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
      const defaults = getBusinessDefaults(businessType);
      const user =
        mode === 'daftar'
          ? await register({
              store_name: storeName.trim(),
              business_type: businessType,
              min_margin_pct: defaults.min_margin_pct,
              deadstock_days: defaults.deadstock_days,
              email: email.trim(),
              password,
            })
          : await login(email.trim(), password);
      showToast(`Selamat datang, ${user.store_name}!`, 'success');
      routeAfterAuth(user);
    } catch (err) {
      setErrorMsg(err.message || 'Autentikasi gagal. Periksa kembali email & password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setErrorMsg('');
    setDemoLoading(true);
    try {
      const user = await login('demo@babari.id', 'demo123');
      showToast(`Masuk sebagai Akun Demo — ${user.store_name}`, 'success');
      routeAfterAuth(user);
    } catch (err) {
      setErrorMsg(err.message || 'Gagal masuk ke akun demo.');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen babari-ambient-bg flex items-center justify-center p-4 sm:p-8">
      <AmbientMotionBg />
      <main className="relative z-10 w-full max-w-[1120px] babari-shell rounded-[28px] p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch lg:min-h-[760px]">
        {/* Left Obsidian Hero Panel — fixed consistent height across modes */}
        <section className="lg:col-span-5 babari-hero-card rounded-[22px] p-7 sm:p-9 flex flex-col justify-between min-h-[480px] lg:h-full text-white relative overflow-hidden">
          <Login3DCanvas />

          <header className="relative z-10 flex items-start justify-between gap-2">
            <div className="pointer-events-none">
              <BabariLogo darkHero />
            </div>
            <Link
              to="/welcome"
              className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/18 text-[11px] font-semibold text-white/90 transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3 h-3" aria-hidden="true" />
              <span>Beranda</span>
            </Link>
          </header>

          <div className="relative z-10 pointer-events-none flex flex-col gap-6 my-auto py-6">
            <h1 className="text-3xl sm:text-[34px] font-bold leading-[1.15] tracking-tight text-balance">
              Jaga Margin &amp; Arus Kas Toko Secara Otonom.
            </h1>

            <div className="rounded-[22px] bg-white/10 backdrop-blur-xl border border-white/20 p-5 shadow-2xl flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-white/78">
                  Simulasi Profit Terlindungi
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/12 border border-white/20 text-xs font-medium text-white">
                  <TrendingUp className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                  Live
                </span>
              </div>

              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-2xl sm:text-3xl font-bold tabular-nums text-white">
                  +Rp 4.800.000
                </span>
                <span className="text-xs text-white/70">/bln Profit Diselamatkan</span>
              </div>

              <svg
                viewBox="0 0 320 68"
                className="w-full h-16 overflow-visible"
                fill="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="loginSparkFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#E5E7EB" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="#9CA3AF" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M4 58 C 52 56, 78 42, 118 44 C 158 46, 178 24, 218 28 C 254 31, 282 14, 314 6 L 314 68 L 4 68 Z"
                  fill="url(#loginSparkFill)"
                />
                <path
                  d="M4 58 C 52 56, 78 42, 118 44 C 158 46, 178 24, 218 28 C 254 31, 282 14, 314 6"
                  stroke="#F8FAFC"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle cx="314" cy="6" r="4.5" fill="#FFFFFF" stroke="#181C24" strokeWidth="1.5" />
              </svg>
            </div>
          </div>

          <footer className="relative z-10 pointer-events-none flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/10 border border-white/18 text-xs font-medium text-white/90 whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-white babari-live-dot" aria-hidden="true" />
              AI Autopilot • Human-in-the-Loop
            </span>
            <span className="text-[11px] text-white/50 whitespace-nowrap">
              3D Tilt
            </span>
          </footer>
        </section>

        {/* Right Crisp White & Silver Form Panel — locked top/bottom anchors */}
        <section className="lg:col-span-7 bg-white/95 backdrop-blur-xl border border-[#E6E8EC]/80 rounded-[22px] p-7 sm:p-10 lg:px-12 lg:py-9 flex flex-col lg:h-full overflow-hidden">
          <div className="w-full max-w-md mx-auto flex flex-col h-full">
            {/* Fixed-position Segmented Pill Toggle */}
            <div
              className="p-1 rounded-full bg-[#F3F4F6] border border-[#E6E8EC] grid grid-cols-2 gap-1 shrink-0"
              role="tablist"
              aria-label="Mode akses"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'masuk'}
                onClick={() => switchMode('masuk')}
                className={`relative h-10 px-4 rounded-full text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center whitespace-nowrap ${
                  mode === 'masuk'
                    ? 'text-white'
                    : 'text-light-on-surface-variant hover:text-midnight-navy'
                }`}
              >
                {mode === 'masuk' && <NavPillIndicator layoutId="auth-mode-pill" />}
                <span className="relative z-10">Masuk</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={mode === 'daftar'}
                onClick={() => switchMode('daftar')}
                className={`relative h-10 px-4 rounded-full text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center whitespace-nowrap ${
                  mode === 'daftar'
                    ? 'text-white'
                    : 'text-light-on-surface-variant hover:text-midnight-navy'
                }`}
              >
                {mode === 'daftar' && <NavPillIndicator layoutId="auth-mode-pill" />}
                <span className="relative z-10">Daftar Toko Baru</span>
              </button>
            </div>

            {/* Fixed-height Heading & Subtitle block */}
            <div className="mt-5 min-h-[70px] shrink-0">
              <h2 className="text-2xl font-bold text-midnight-navy leading-tight">
                {mode === 'daftar'
                  ? 'Buat Command Center Toko'
                  : 'Selamat Datang Kembali'}
              </h2>
              <p className="text-sm text-light-on-surface-variant mt-1.5 leading-snug">
                {mode === 'daftar'
                  ? 'Siapkan guardrail margin dan hubungkan katalog produk toko Anda.'
                  : 'Pantau kesehatan margin dan persetujuan agent toko Anda.'}
              </p>
            </div>

            {/* Form area occupies consistent flex space */}
            <form className="flex flex-col flex-1 mt-2" onSubmit={handleSubmit}>
              {/* Alert slot with zero layout jump */}
              <div className="min-h-[28px] mb-1">
                <AnimatePresence mode="wait">
                  {errorMsg && (
                    <motion.div
                      key={errorMsg}
                      id={errId}
                      role="alert"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16 }}
                      className="rounded-[10px] bg-coral-bg border border-coral-danger/35 px-3.5 py-1.5 text-xs font-medium text-coral-text"
                    >
                      {errorMsg}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor={emailId} className="text-xs font-semibold text-midnight-navy">
                    Email
                  </label>
                  <input
                    id={emailId}
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="pemilik@kopisenja.id"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-[44px] rounded-[12px] border border-[#E2E6EC] bg-[#FAFBFD] px-4 text-sm text-midnight-navy placeholder:text-light-outline focus:bg-white transition-colors"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor={passId} className="text-xs font-semibold text-midnight-navy">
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
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete={mode === 'daftar' ? 'new-password' : 'current-password'}
                      placeholder="••••••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full h-[44px] rounded-[12px] border border-[#E2E6EC] bg-[#FAFBFD] pl-4 pr-11 text-sm text-midnight-navy placeholder:text-light-outline focus:bg-white transition-colors"
                    />
                    <button
                      type="button"
                      aria-pressed={showPassword}
                      aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-light-outline hover:text-midnight-navy cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Reserved consistent slot for Register extras so Email & Password stay anchored */}
                <div className="min-h-[100px]">
                  <AnimatePresence mode="wait">
                    {mode === 'daftar' && (
                      <motion.div
                        key="register-extras"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.18 }}
                        className="flex flex-col gap-2"
                      >
                        <PasswordStrengthBar password={password} />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="flex flex-col gap-1">
                            <label htmlFor={storeId} className="text-xs font-semibold text-midnight-navy">
                              Nama Toko
                            </label>
                            <input
                              id={storeId}
                              name="store_name"
                              type="text"
                              required
                              placeholder={isRetailBusiness(businessType) ? 'Kelontong Berkah' : 'Kopi Senja'}
                              value={storeName}
                              onChange={(e) => setStoreName(e.target.value)}
                              className="w-full h-[42px] rounded-[12px] border border-[#E2E6EC] bg-[#FAFBFD] px-3.5 text-sm text-midnight-navy placeholder:text-light-outline focus:bg-white transition-colors"
                            />
                          </div>

                          <div className="flex flex-col gap-1">
                            <label htmlFor={confirmPassId} className="text-xs font-semibold text-midnight-navy">
                              Ulangi Password
                            </label>
                            <input
                              id={confirmPassId}
                              name="confirm_password"
                              type={showPassword ? 'text' : 'password'}
                              required
                              minLength={6}
                              autoComplete="new-password"
                              placeholder="Konfirmasi"
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                              className={`w-full h-[42px] rounded-[12px] border bg-[#FAFBFD] px-3.5 text-sm text-midnight-navy placeholder:text-light-outline focus:bg-white transition-colors ${
                                confirmPassword && confirmPassword !== password
                                  ? 'border-coral-danger'
                                  : 'border-[#E2E6EC]'
                              }`}
                            />
                          </div>
                        </div>

                        <div className="flex flex-col gap-1">
                          <div className="flex items-center justify-between gap-2">
                            <label htmlFor={bizTypeId} className="text-xs font-semibold text-midnight-navy">
                              Kategori Usaha
                            </label>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#ECEFF3] text-[#374151]">
                              {isRetailBusiness(businessType)
                                ? 'Retail (Tanpa Dapur)'
                                : 'F&B (Pakai Dapur)'}
                            </span>
                          </div>
                          <select
                            id={bizTypeId}
                            name="business_type"
                            value={businessType}
                            onChange={(e) => setBusinessType(e.target.value)}
                            className="w-full h-[42px] rounded-[12px] border border-[#E2E6EC] bg-[#FAFBFD] px-3.5 text-xs sm:text-sm text-midnight-navy focus:bg-white transition-colors cursor-pointer"
                          >
                            {BUSINESS_TYPE_GROUPS.map((grp) => (
                              <optgroup key={grp.groupLabel} label={grp.groupLabel}>
                                {grp.options.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.value}
                                  </option>
                                ))}
                              </optgroup>
                            ))}
                          </select>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Action buttons pinned identically at bottom */}
              <div className="mt-auto pt-3 flex flex-col gap-3">
                <TactileButton
                  type="submit"
                  disabled={submitting || demoLoading}
                  variant="primary"
                  className="w-full h-[48px] text-sm"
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
                  <div className="h-px flex-1 bg-[#E6E8EC]" />
                  <span className="text-xs text-light-outline">atau</span>
                  <div className="h-px flex-1 bg-[#E6E8EC]" />
                </div>

                <TactileButton
                  onClick={handleDemoLogin}
                  disabled={demoLoading || submitting}
                  variant="secondary"
                  className="w-full h-[48px] text-sm bg-[#F3F4F6] border-[#D8DCE2] hover:bg-[#E5E8EC] text-midnight-navy"
                >
                  {demoLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#374151]" aria-hidden="true" />
                  ) : (
                    <Sparkles className="w-4 h-4 text-[#374151]" aria-hidden="true" />
                  )}
                  <span>Coba Akun Demo (1-Klik — Kopi Senja 15 SKU)</span>
                </TactileButton>
              </div>
            </form>
          </div>
        </section>
      </main>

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
