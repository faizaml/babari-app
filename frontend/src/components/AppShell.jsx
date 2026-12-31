import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  Bell,
  Home,
  Loader2,
  LogOut,
  Menu,
  Plus,
  ReceiptText,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { agentApi } from '../services/api';
import AmbientMotionBg from './AmbientMotionBg';
import BabariLogo from './BabariLogo';
import { NavPillIndicator, TactileButton, useToast } from './MotionPrimitives';
import UpdateDataModal from './UpdateDataModal';
import { getBusinessMeta } from '../utils/businessProfile';

const NAV_SECTIONS = [
  {
    title: 'WORKSPACE',
    items: [
      { to: '/', label: 'Beranda', icon: Home },
      { to: '/storefront', label: 'Kasir & Menu', icon: Store, dynamicStoreLabel: true },
    ],
  },
  {
    title: 'INTELLIGENCE',
    items: [
      { to: '/approvals', label: 'Saran AI', icon: ShieldCheck, showBadge: true },
      { to: '/audit', label: 'Riwayat', icon: ReceiptText },
    ],
  },
  {
    title: 'SISTEM',
    items: [{ to: '/settings', label: 'Pengaturan', icon: Settings }],
  },
];

export default function AppShell({
  children,
  pendingCount = 0,
  onDataUpdated,
  onSearchClick,
}) {
  const { user, logout, refreshMe } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const bizMeta = getBusinessMeta(user?.business_type);

  const [updateOpen, setUpdateOpen] = useState(false);
  const [runningAgent, setRunningAgent] = useState(false);
  const [agentFlash, setAgentFlash] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [utilityHidden, setUtilityHidden] = useState(false);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let rafId = 0;

    const handleScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const curr = window.scrollY;
        const delta = curr - lastScrollYRef.current;
        lastScrollYRef.current = curr;

        if (curr < 90 || delta < -5) {
          setUtilityHidden(false);
        } else if (curr >= 90 && delta > 6) {
          setUtilityHidden(true);
        }
      });
    };

    const handlePointerMove = (e) => {
      if (e.clientY <= 64) {
        setUtilityHidden(false);
      }
    };

    lastScrollYRef.current = window.scrollY;
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('pointermove', handlePointerMove);
    };
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const initials = (user?.store_name || 'KS')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  const handleRunAgent = async () => {
    if (runningAgent) return;
    setRunningAgent(true);
    try {
      const res = await agentApi.run();
      setAgentFlash(true);
      setTimeout(() => setAgentFlash(false), 600);
      showToast(
        `babari Agent selesai (${res.traces.length} langkah) — menanti persetujuan`,
        'success'
      );
      setMobileMenuOpen(false);
      if (onDataUpdated) await onDataUpdated();
      navigate('/trace', { state: { runId: res.run_id } });
    } catch (err) {
      showToast(err.message || 'Gagal menjalankan babari Agent', 'error');
    } finally {
      setRunningAgent(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const renderSidebarContent = (layoutIdPrefix) => (
    <div className="flex flex-col h-full gap-5">
      {/* Brand (White logo on obsidian charcoal sidebar) */}
      <div className="flex items-start justify-between gap-2 px-2 pt-2">
        <Link to="/" className="rounded-[10px] inline-block">
          <BabariLogo darkHero size="md" showTagline />
        </Link>
        {layoutIdPrefix === 'mobile-sidebar' && (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup menu navigasi"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Grouped Apple-style Sidebar Navigation */}
      <nav aria-label="Navigasi utama" className="flex flex-col gap-4">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title} className="flex flex-col gap-1">
            <span className="px-3 pb-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/38 select-none">
              {section.title}
            </span>
            {section.items.map((item) => {
              const Icon = item.icon;
              const active =
                location.pathname === item.to ||
                (item.to === '/approvals' && location.pathname === '/trace');
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex items-center gap-3 px-3 py-2 rounded-[11px] text-[13px] tracking-[-0.01em] transition-colors duration-150 ${
                    active
                      ? 'text-white font-semibold'
                      : 'text-white/64 font-medium hover:bg-white/[0.07] hover:text-white'
                  }`}
                >
                  {active && (
                    <NavPillIndicator
                      layoutId={`${layoutIdPrefix}-pill`}
                      className="bg-white/14 border border-white/12 rounded-[11px]"
                    />
                  )}
                  <Icon className="relative z-10 w-[17px] h-[17px] shrink-0" aria-hidden="true" />
                  <span className="relative z-10 flex-1 truncate">
                    {item.dynamicStoreLabel ? bizMeta.navStoreLabel : item.label}
                  </span>
                  {item.showBadge && pendingCount > 0 && (
                    <span className="relative z-10 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-white text-[#151820] text-[10px] font-bold tabular-nums">
                      {pendingCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Sidebar Actions */}
      <div className="flex flex-col gap-2 pt-3">
        <TactileButton
          variant="secondary"
          onClick={handleRunAgent}
          disabled={runningAgent}
          confirmFlash={agentFlash}
          className="w-full py-2.5 px-4 text-xs bg-white text-[#12151C] border-white hover:bg-[#ECEFF3] shadow-sm justify-center"
        >
          {runningAgent ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
          ) : (
            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span className="truncate">
            {runningAgent ? 'Menganalisis...' : 'Cek & Beri Saran AI'}
          </span>
        </TactileButton>

        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            setUpdateOpen(true);
          }}
          className="w-full py-2.5 px-4 rounded-full bg-white/8 hover:bg-white/14 border border-white/14 text-white/90 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Update Harga / Stok</span>
        </button>
      </div>

      {/* Bottom Store Profile & Logout */}
      <div className="mt-auto pt-3 border-t border-white/10 flex flex-col gap-2.5">
        <div className="flex items-center gap-2.5 p-2 rounded-[14px] bg-white/6 border border-white/10">
          <div
            className="w-9 h-9 rounded-full bg-gradient-to-br from-[#E5E7EB] to-[#9CA3AF] text-[#11141B] flex items-center justify-center text-xs font-bold shrink-0"
            title={user?.store_name || 'Kopi Senja'}
          >
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-white truncate">
              {user?.store_name || 'Kopi Senja'}
            </div>
            <div className="text-[11px] text-white/55 truncate">
              {user?.business_type || 'UMKM F&B'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-[12px] text-xs font-medium text-white/65 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen babari-ambient-bg p-2 sm:p-3 flex items-stretch">
      <AmbientMotionBg />
      <div className="relative z-10 w-full flex flex-col lg:flex-row items-stretch lg:items-start gap-3">
        {/* Mobile-only compact bar */}
        <header className="lg:hidden babari-sidebar-dark rounded-[20px] px-4 py-3 flex items-center justify-between gap-3">
          <Link to="/" className="rounded-[8px]">
            <BabariLogo darkHero size="sm" showTagline={false} />
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/approvals')}
              aria-label="Notifikasi Approval Gate"
              className="relative w-9 h-9 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-white cursor-pointer"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {pendingCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-coral-danger babari-live-dot" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="w-9 h-9 rounded-full bg-white text-[#151820] flex items-center justify-center shadow-sm cursor-pointer"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Single Dark Obsidian Floating Left Sidebar (Desktop lg+) */}
        <aside
          aria-label="Navigasi samping babari"
          className="hidden lg:flex lg:flex-col lg:sticky lg:top-3 w-[246px] min-h-[calc(100vh-1.5rem)] babari-sidebar-dark rounded-[22px] p-4 shrink-0"
        >
          {renderSidebarContent('desktop-sidebar')}
        </aside>

        {/* Mobile Slide-Over Sidebar Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <div className="lg:hidden fixed inset-0 z-50 flex">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setMobileMenuOpen(false)}
                aria-hidden="true"
                className="fixed inset-0 bg-[#11141B]/55 backdrop-blur-xs"
              />
              <motion.aside
                aria-label="Menu navigasi mobile"
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                className="relative z-10 w-[274px] max-w-[85vw] h-full babari-sidebar-dark rounded-r-[24px] p-5 shadow-2xl overflow-y-auto"
              >
                {renderSidebarContent('mobile-sidebar')}
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        {/* Main Content Area with Sweeping Monochrome Waves */}
        <div className="relative flex-1 min-w-0 babari-shell rounded-[26px] overflow-x-clip">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[26px] overflow-hidden"
          >
            {/* Decorative sweeping monochrome waves (top-right, matching reference image) */}
            <svg
              viewBox="0 0 900 320"
              preserveAspectRatio="xMaxYMin slice"
              aria-hidden="true"
              className="pointer-events-none select-none absolute top-0 right-0 w-[68%] h-[280px] opacity-85"
              fill="none"
            >
              <defs>
                <linearGradient id="shellWaveA" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#E5E7EB" stopOpacity="0.18" />
                  <stop offset="60%" stopColor="#B8C0CC" stopOpacity="0.48" />
                  <stop offset="100%" stopColor="#6B7280" stopOpacity="0.42" />
                </linearGradient>
                <linearGradient id="shellWaveB" x1="0" y1="0" x2="0.9" y2="1">
                  <stop offset="0%" stopColor="#F3F4F6" stopOpacity="0.2" />
                  <stop offset="100%" stopColor="#9CA3AF" stopOpacity="0.52" />
                </linearGradient>
              </defs>
              <path
                d="M220 0 C 310 120, 510 40, 650 180 C 740 265, 835 230, 900 205 L 900 0 Z"
                fill="url(#shellWaveA)"
              />
              <path
                d="M460 320 C 520 140, 740 70, 900 180 L 900 320 Z"
                fill="url(#shellWaveB)"
                opacity="0.42"
              />
            </svg>
          </div>

          {/* Sleek Apple-style sticky auto-hiding utility bar with breadcrumb */}
          <motion.div
            animate={{
              y: utilityHidden ? '-130%' : '0%',
              opacity: utilityHidden ? 0 : 1,
            }}
            transition={{ type: 'spring', stiffness: 280, damping: 28, mass: 0.75 }}
            className={`sticky top-3 z-30 mx-4 sm:mx-6 mt-3 px-4 py-2 rounded-full bg-white/88 backdrop-blur-md border border-black/[0.07] shadow-[0_2px_10px_-4px_rgba(15,20,28,0.08)] flex items-center justify-between gap-4 ${
              utilityHidden ? 'pointer-events-none' : 'pointer-events-auto'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="hidden md:flex items-center gap-1.5 text-xs whitespace-nowrap select-none">
                <span className="text-[#8E95A2] font-medium">Workspace</span>
                <span className="text-[#C4C9D4]">/</span>
                <span className="font-semibold text-[#12151C] tracking-[-0.01em]">
                  {location.pathname === '/'
                    ? 'Beranda'
                    : location.pathname === '/storefront'
                      ? bizMeta.navStoreLabel
                      : location.pathname === '/approvals'
                        ? 'Saran AI'
                        : location.pathname === '/trace'
                          ? 'Alasan AI'
                          : location.pathname === '/audit'
                            ? 'Riwayat'
                            : location.pathname === '/settings'
                              ? 'Pengaturan'
                              : 'Overview'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (onSearchClick) {
                    onSearchClick();
                  } else {
                    navigate('/?focusSearch=1');
                  }
                }}
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F3F4F6] hover:bg-[#EAECEF] border border-black/[0.05] text-xs text-[#6B7280] transition-colors w-full max-w-[270px] cursor-pointer"
              >
                <Search className="w-3.5 h-3.5 shrink-0 text-[#8E95A2]" aria-hidden="true" />
                <span className="truncate">{bizMeta.searchPlaceholder}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => navigate('/approvals')}
                aria-label="Notifikasi Approval Gate"
                className="relative w-8 h-8 rounded-full bg-white/90 border border-[#E6E8EC] shadow-xs flex items-center justify-center text-[#374151] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                {pendingCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-coral-danger babari-live-dot" />
                )}
              </button>

              <Link
                to="/settings"
                title={`${user?.store_name || 'Kopi Senja'} — Profil & Keamanan Akun`}
                className="w-8 h-8 rounded-full bg-gradient-to-br from-[#374151] to-[#11141B] text-white border border-white shadow-sm flex items-center justify-center text-[11px] font-bold"
              >
                {initials}
              </Link>
            </div>
          </motion.div>

          <motion.main
            key={location.pathname}
            initial={{ opacity: 0.72, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 28, mass: 0.7 }}
            className="relative z-10 px-5 sm:px-7 pb-7 pt-4"
          >
            {children}
          </motion.main>
        </div>
      </div>

      <UpdateDataModal
        open={updateOpen}
        onClose={() => setUpdateOpen(false)}
        onSaved={async () => {
          await refreshMe();
          if (onDataUpdated) await onDataUpdated();
        }}
      />
    </div>
  );
}
