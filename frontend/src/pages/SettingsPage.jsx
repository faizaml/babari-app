import React, { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  ShieldCheck,
  Smartphone,
  Store,
  UserCircle2,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import { BentoCard, TactileButton, useToast } from '../components/MotionPrimitives';
import PasswordStrengthBar from '../components/PasswordStrengthBar';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../services/api';
import {
  ALL_BUSINESS_TYPES,
  BUSINESS_TYPE_GROUPS,
  getBusinessMeta,
} from '../utils/businessProfile';

const BUSINESS_TYPES = ALL_BUSINESS_TYPES.map((o) => o.value);

export default function SettingsPage() {
  const { user, updateProfile } = useAuth();
  const { showToast } = useToast();

  const nameId = useId();
  const emailId = useId();
  const storeId = useId();
  const typeId = useId();
  const marginId = useId();
  const deadstockId = useId();
  const curPassId = useId();
  const newPassId = useId();
  const confPassId = useId();

  const isDemo = user?.email?.toLowerCase() === 'demo@babari.id';

  const [profileForm, setProfileForm] = useState({
    name: '',
    email: '',
    store_name: '',
    business_type: 'Kopi & Minuman',
    min_margin_pct: 15,
    deadstock_days: 20,
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPass, setSavingPass] = useState(false);
  const [passError, setPassError] = useState('');

  useEffect(() => {
    if (user) {
      setProfileForm({
        name: user.name || '',
        email: user.email || '',
        store_name: user.store_name || '',
        business_type: user.business_type || 'Kopi & Minuman',
        min_margin_pct: user.min_margin_pct ?? 15,
        deadstock_days: user.deadstock_days ?? 20,
      });
    }
  }, [user]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileError('');
    setSavingProfile(true);
    try {
      const payload = {
        name: profileForm.name.trim(),
        store_name: profileForm.store_name.trim(),
        business_type: profileForm.business_type,
        min_margin_pct: Number(profileForm.min_margin_pct),
        deadstock_days: Number(profileForm.deadstock_days),
      };
      if (!isDemo) {
        payload.email = profileForm.email.trim();
      }
      await updateProfile(payload);
      showToast('Profil & guardrail toko berhasil disimpan', 'success');
    } catch (err) {
      setProfileError(err.message || 'Gagal memperbarui profil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPassError('');
    if (newPassword.length < 6) {
      setPassError('Password baru minimal 6 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassError('Konfirmasi password baru tidak cocok.');
      return;
    }
    setSavingPass(true);
    try {
      const res = await authApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast(res.message || 'Password berhasil diperbarui', 'success');
    } catch (err) {
      setPassError(err.message || 'Gagal memperbarui password.');
    } finally {
      setSavingPass(false);
    }
  };

  return (
    <AppShell>
      <div className="flex flex-col gap-5">
        <header className="pt-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-light-outline">
            Akun &amp; Keamanan
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#12151C] mt-0.5">
            Profil &amp; Pengaturan Toko
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-1">
            Kelola identitas pemilik, informasi toko F&amp;B, batas guardrail margin, serta keamanan password.
          </p>
        </header>

        {isDemo && (
          <div className="rounded-[16px] bg-[#F3F4F6] border border-[#D8DCE2] px-4 py-3 text-xs text-[#374151] flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#12151C] shrink-0" aria-hidden="true" />
            <span>
              Anda sedang memakai <strong>Akun Demo</strong> (`demo@babari.id`). Nama toko &amp; guardrail bisa diubah, namun email dan password dikunci agar akun demo tetap aman digunakan bersama.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Card 1: Profile, Store Info & Guardrails */}
          <BentoCard interactive={false} className="lg:col-span-7 p-6">
            <div className="flex items-center gap-2.5 pb-4 border-b border-[#ECEFF3]">
              <span className="w-9 h-9 rounded-[11px] bg-[#ECEFF3] text-[#1F242E] flex items-center justify-center shrink-0">
                <UserCircle2 className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[15px] font-bold text-[#12151C]">
                  Profil Pemilik &amp; Toko
                </h2>
                <p className="text-xs text-light-outline">
                  Perubahan langsung memperbarui sesi JWT aktif Anda.
                </p>
              </div>
            </div>

            <form className="flex flex-col gap-4 pt-5" onSubmit={handleSaveProfile}>
              {profileError && (
                <div
                  role="alert"
                  className="rounded-[12px] bg-coral-bg border border-coral-danger/35 px-3.5 py-2.5 text-xs font-medium text-coral-text"
                >
                  {profileError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor={nameId} className="text-xs font-semibold text-[#12151C]">
                    Nama Pemilik
                  </label>
                  <input
                    id={nameId}
                    type="text"
                    required
                    value={profileForm.name}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, name: e.target.value }))
                    }
                    className="w-full h-[44px] rounded-[12px] border border-[#E2E6EC] bg-[#FAFBFD] px-3.5 text-sm text-[#12151C] focus:bg-white"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor={emailId} className="text-xs font-semibold text-[#12151C]">
                    Email Login
                  </label>
                  <input
                    id={emailId}
                    type="email"
                    required
                    disabled={isDemo}
                    value={profileForm.email}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, email: e.target.value }))
                    }
                    className="w-full h-[44px] rounded-[12px] border border-[#E2E6EC] bg-[#FAFBFD] px-3.5 text-sm text-[#12151C] focus:bg-white disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor={storeId} className="text-xs font-semibold text-[#12151C]">
                    Nama Toko
                  </label>
                  <div className="relative">
                    <Store
                      className="w-4 h-4 text-light-outline absolute left-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      id={storeId}
                      type="text"
                      required
                      value={profileForm.store_name}
                      onChange={(e) =>
                        setProfileForm((p) => ({ ...p, store_name: e.target.value }))
                      }
                      className="w-full h-[44px] rounded-[12px] border border-[#E2E6EC] bg-[#FAFBFD] pl-9 pr-3.5 text-sm text-[#12151C] focus:bg-white"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor={typeId} className="text-xs font-semibold text-[#12151C]">
                    Kategori Usaha UMKM
                  </label>
                  <select
                    id={typeId}
                    value={profileForm.business_type}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, business_type: e.target.value }))
                    }
                    className="w-full h-[44px] rounded-[12px] border border-[#E2E6EC] bg-[#FAFBFD] px-3.5 text-sm text-[#12151C] focus:bg-white cursor-pointer"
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
                  <span className="text-[11px] text-light-on-surface-variant">
                    {getBusinessMeta(profileForm.business_type).modeBadge}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor={marginId} className="text-xs font-semibold text-[#12151C]">
                    Guardrail Margin Minimum (%)
                  </label>
                  <input
                    id={marginId}
                    type="number"
                    min={0}
                    max={95}
                    step={0.5}
                    required
                    value={profileForm.min_margin_pct}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, min_margin_pct: e.target.value }))
                    }
                    className="w-full h-[44px] rounded-[12px] border border-[#E2E6EC] bg-[#FAFBFD] px-3.5 text-sm tabular-nums text-[#12151C] focus:bg-white"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor={deadstockId} className="text-xs font-semibold text-[#12151C]">
                    Batas Dead-Stock (hari)
                  </label>
                  <input
                    id={deadstockId}
                    type="number"
                    min={1}
                    max={365}
                    required
                    value={profileForm.deadstock_days}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, deadstock_days: e.target.value }))
                    }
                    className="w-full h-[44px] rounded-[12px] border border-[#E2E6EC] bg-[#FAFBFD] px-3.5 text-sm tabular-nums text-[#12151C] focus:bg-white"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <TactileButton
                  type="submit"
                  disabled={savingProfile}
                  className="px-6 py-2.5 text-xs"
                >
                  {savingProfile ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>Simpan Profil &amp; Guardrail</span>
                </TactileButton>
              </div>
            </form>
          </BentoCard>

          {/* Card 2: Change Password */}
          <BentoCard interactive={false} className="lg:col-span-5 p-6">
            <div className="flex items-center gap-2.5 pb-4 border-b border-[#ECEFF3]">
              <span className="w-9 h-9 rounded-[11px] bg-[#ECEFF3] text-[#1F242E] flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[15px] font-bold text-[#12151C]">
                  Ganti Password
                </h2>
                <p className="text-xs text-light-outline">
                  Password disimpan aman dengan hash bcrypt.
                </p>
              </div>
            </div>

            <form className="flex flex-col gap-3.5 pt-5" onSubmit={handleChangePassword}>
              {passError && (
                <div
                  role="alert"
                  className="rounded-[12px] bg-coral-bg border border-coral-danger/35 px-3.5 py-2.5 text-xs font-medium text-coral-text"
                >
                  {passError}
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label htmlFor={curPassId} className="text-xs font-semibold text-[#12151C]">
                  Password Saat Ini
                </label>
                <input
                  id={curPassId}
                  type="password"
                  required
                  disabled={isDemo}
                  autoComplete="current-password"
                  placeholder="••••••••••••"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full h-[44px] rounded-[12px] border border-[#E2E6EC] bg-[#FAFBFD] px-3.5 text-sm text-[#12151C] focus:bg-white disabled:opacity-60 disabled:cursor-not-allowed"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor={newPassId} className="text-xs font-semibold text-[#12151C]">
                  Password Baru
                </label>
                <input
                  id={newPassId}
                  type="password"
                  required
                  minLength={6}
                  disabled={isDemo}
                  autoComplete="new-password"
                  placeholder="Min. 6 karakter"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full h-[44px] rounded-[12px] border border-[#E2E6EC] bg-[#FAFBFD] px-3.5 text-sm text-[#12151C] focus:bg-white disabled:opacity-60 disabled:cursor-not-allowed"
                />
                <PasswordStrengthBar password={newPassword} />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor={confPassId} className="text-xs font-semibold text-[#12151C]">
                  Konfirmasi Password Baru
                </label>
                <input
                  id={confPassId}
                  type="password"
                  required
                  minLength={6}
                  disabled={isDemo}
                  autoComplete="new-password"
                  placeholder="Ulangi password baru"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={`w-full h-[44px] rounded-[12px] border bg-[#FAFBFD] px-3.5 text-sm text-[#12151C] focus:bg-white disabled:opacity-60 disabled:cursor-not-allowed ${
                    confirmPassword && confirmPassword !== newPassword
                      ? 'border-coral-danger'
                      : 'border-[#E2E6EC]'
                  }`}
                />
              </div>

              <div className="pt-2 flex justify-end">
                <TactileButton
                  type="submit"
                  disabled={savingPass || isDemo}
                  className="px-6 py-2.5 text-xs"
                >
                  {savingPass ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>Perbarui Password</span>
                </TactileButton>
              </div>
            </form>
          </BentoCard>
        </div>

        {/* Alat Tambahan (dipindahkan dari sidebar agar navigasi utama ringkas) */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Link
            to="/onboarding"
            className="babari-bento rounded-[20px] p-5 flex items-center justify-between gap-4 hover:border-[#9CA3AF] transition-colors"
          >
            <div className="flex items-center gap-3.5">
              <span className="w-10 h-10 rounded-[12px] bg-[#ECEFF3] text-[#12151C] flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-[#12151C]">
                  Import Data &amp; Setup Awal
                </h2>
                <p className="text-xs text-light-outline mt-0.5">
                  Upload file Excel/CSV atau tempel chat nota WA supplier.
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#525866] shrink-0" aria-hidden="true" />
          </Link>

          <Link
            to="/mobile"
            className="babari-bento rounded-[20px] p-5 flex items-center justify-between gap-4 hover:border-[#9CA3AF] transition-colors"
          >
            <div className="flex items-center gap-3.5">
              <span className="w-10 h-10 rounded-[12px] bg-[#ECEFF3] text-[#12151C] flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-[#12151C]">
                  Tampilan Persetujuan HP (PWA)
                </h2>
                <p className="text-xs text-light-outline mt-0.5">
                  Buka tampilan ringkas 1-tap Setuju / Tolak khusus layar HP.
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#525866] shrink-0" aria-hidden="true" />
          </Link>
        </section>
      </div>
    </AppShell>
  );
}
