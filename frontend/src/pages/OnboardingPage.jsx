import React, { useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, ShieldAlert } from 'lucide-react';
import AmbientMotionBg from '../components/AmbientMotionBg';
import BabariLogo from '../components/BabariLogo';
import IngestionWorkbench from '../components/IngestionWorkbench';
import { BentoCard, TactileButton, useToast } from '../components/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import {
  ALL_BUSINESS_TYPES,
  BUSINESS_TYPE_GROUPS,
  getBusinessMeta,
} from '../utils/businessProfile';

const BUSINESS_TYPES = ALL_BUSINESS_TYPES.map((o) => o.value);

export default function OnboardingPage() {
  const { user, updateGuardrails, refreshMe, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const storeId = useId();
  const typeId = useId();
  const marginId = useId();
  const daysId = useId();

  const [step, setStep] = useState(1); // 1: Guardrail -> 2: Input Data -> 3: Selesai/Confirm
  const [storeName, setStoreName] = useState(user?.store_name || '');
  const [businessType, setBusinessType] = useState(
    user?.business_type || 'Kopi & Minuman'
  );
  const [minMarginPct, setMinMarginPct] = useState(
    String(user?.min_margin_pct ?? 15)
  );
  const [deadstockDays, setDeadstockDays] = useState(
    String(user?.deadstock_days ?? 20)
  );
  const [savingGuardrails, setSavingGuardrails] = useState(false);

  const handleSwitchAccount = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const handleSaveStep1 = async (e) => {
    e.preventDefault();
    setSavingGuardrails(true);
    try {
      await updateGuardrails({
        store_name: storeName.trim() || user?.store_name || 'Toko Saya',
        business_type: businessType,
        min_margin_pct: Number(minMarginPct || 15),
        deadstock_days: parseInt(deadstockDays || '20', 10),
      });
      showToast('Profil usaha & guardrail margin disimpan', 'success');
      setStep(2);
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan guardrail', 'error');
    } finally {
      setSavingGuardrails(false);
    }
  };

  return (
    <div className="relative min-h-screen babari-ambient-bg p-4 sm:p-6 lg:p-8 flex items-center justify-center">
      <AmbientMotionBg />
      <div className="relative z-10 w-full max-w-5xl babari-shell rounded-[28px] p-5 sm:p-7 flex flex-col gap-6">
        {/* Header + 3-Step Pill Tracker */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <BabariLogo showTagline={false} />

          <nav
            aria-label="Langkah onboarding"
            className="p-1 rounded-full bg-white/85 border border-light-outline-variant flex flex-wrap items-center gap-1"
          >
            {[
              { num: 1, label: '1. Setup Guardrail' },
              { num: 2, label: '2. Input Data & Scraper' },
              { num: 3, label: '3. Konfirmasi & Simpan' },
            ].map((s) => {
              const done = step > s.num;
              const active = step === s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => {
                    if (s.num <= step) setStep(s.num);
                  }}
                  aria-current={active ? 'step' : undefined}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    done
                      ? 'bg-emerald-bg text-emerald-text'
                      : active
                        ? 'bg-slate-ink text-white shadow-sm'
                        : 'text-light-outline'
                  }`}
                >
                  {done && <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
                  <span>{s.label}</span>
                </button>
              );
            })}
          </nav>

          {(user?.sku_count ?? 0) > 0 && (
            <button
              type="button"
              onClick={() => navigate('/')}
              className="text-xs font-semibold text-light-primary hover:underline cursor-pointer"
            >
              Kembali ke Dashboard
            </button>
          )}
        </header>

        {/* Main Centered Bento Card */}
        <main>
          <BentoCard interactive={false} className="p-6 sm:p-8 flex flex-col gap-6">
            {step === 1 && (
              <form onSubmit={handleSaveStep1} className="flex flex-col gap-6">
                <div>
                  <h1 className="text-2xl font-bold text-midnight-navy">
                    Atur Batas Keamanan Margin Toko Anda
                  </h1>
                  <p className="text-sm text-light-on-surface-variant mt-1">
                    babari Agent akan otomatis memberi peringatan dan menahan kerugian jika margin bersih SKU turun di bawah batas ini.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor={storeId} className="text-xs font-semibold text-midnight-navy">
                      Nama Toko / Usaha
                    </label>
                    <input
                      id={storeId}
                      type="text"
                      required
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                      placeholder="Contoh: Kopi Senja / Dapur Risoles"
                      className="rounded-[12px] border border-light-outline-variant bg-white px-4 py-3 text-sm"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor={typeId} className="text-xs font-semibold text-midnight-navy">
                      Kategori Usaha UMKM
                    </label>
                    <select
                      id={typeId}
                      value={businessType}
                      onChange={(e) => setBusinessType(e.target.value)}
                      className="rounded-[12px] border border-light-outline-variant bg-white px-4 py-3 text-sm font-medium text-midnight-navy"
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
                      {getBusinessMeta(businessType).modeBadge}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor={marginId} className="text-xs font-semibold text-midnight-navy">
                      Minimal Margin Bersih (%)
                    </label>
                    <input
                      id={marginId}
                      type="number"
                      min="1"
                      max="90"
                      step="0.5"
                      required
                      value={minMarginPct}
                      onChange={(e) => setMinMarginPct(e.target.value)}
                      className="rounded-[12px] border border-light-outline-variant bg-white px-4 py-3 text-sm tabular-nums font-semibold"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor={daysId} className="text-xs font-semibold text-midnight-navy">
                      Batas Dead-Stock (Hari)
                    </label>
                    <input
                      id={daysId}
                      type="number"
                      min="1"
                      max="365"
                      required
                      value={deadstockDays}
                      onChange={(e) => setDeadstockDays(e.target.value)}
                      className="rounded-[12px] border border-light-outline-variant bg-white px-4 py-3 text-sm tabular-nums font-semibold"
                    />
                  </div>
                </div>

                <div className="rounded-[14px] bg-sky-ambient/50 border border-royal-blue/20 p-4 flex items-center gap-3 text-xs text-midnight-navy">
                  <ShieldAlert className="w-4 h-4 text-royal-blue shrink-0" aria-hidden="true" />
                  <span>
                    Guardrail default UMKM F&amp;B: <strong>15%</strong> margin bersih minimum &amp;{' '}
                    <strong>20 hari</strong> batas stok macet sebelum dibuatkan paket bundling.
                  </span>
                </div>

                <footer className="pt-4 border-t border-light-outline-variant flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleSwitchAccount}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-light-on-surface-variant hover:text-midnight-navy cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Ganti Akun</span>
                  </button>

                  <TactileButton
                    type="submit"
                    disabled={savingGuardrails}
                    variant="primary"
                    className="px-6 py-3 text-sm"
                  >
                    {savingGuardrails && (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    )}
                    <span>Lanjut ke Input Data</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </TactileButton>
                </footer>
              </form>
            )}

            {step === 2 && (
              <div className="flex flex-col gap-5">
                <div>
                  <h1 className="text-2xl font-bold text-midnight-navy">
                    Masukkan Data Produk Toko Anda
                  </h1>
                  <p className="text-sm text-light-on-surface-variant mt-1">
                    Struktur data tiap toko berbeda — AI babari otomatis merapikannya ke standar margin, lalu tandai baris tanpa HPP untuk konfirmasi.
                  </p>
                </div>

                <IngestionWorkbench
                  submitLabel="Simpan & Mulai Audit Pertama →"
                  onSaved={async () => {
                    await refreshMe();
                    setStep(3);
                  }}
                />

                <footer className="pt-3 border-t border-light-outline-variant flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-light-on-surface-variant hover:text-midnight-navy cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Kembali ke Step 1</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSwitchAccount}
                    className="text-xs font-semibold text-light-on-surface-variant hover:text-midnight-navy cursor-pointer"
                  >
                    Ganti Akun
                  </button>
                </footer>
              </div>
            )}

            {step === 3 && (
              <div className="py-8 flex flex-col items-center text-center gap-4">
                <div className="w-16 h-16 rounded-full bg-emerald-bg text-emerald-text flex items-center justify-center shadow-sm">
                  <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
                </div>
                <h1 className="text-2xl font-bold text-midnight-navy">
                  Setup Toko &amp; Katalog Selesai!
                </h1>
                <p className="text-sm text-light-on-surface-variant max-w-md">
                  Seluruh SKU telah tersimpan dengan guardrail margin {minMarginPct}% dan batas dead-stock {deadstockDays} hari.
                </p>
                <div className="flex items-center gap-3 pt-2">
                  <TactileButton
                    onClick={() => navigate('/')}
                    variant="primary"
                    className="px-7 py-3 text-sm"
                  >
                    <span>Buka Command Center</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </TactileButton>
                </div>
              </div>
            )}
          </BentoCard>
        </main>
      </div>
    </div>
  );
}
