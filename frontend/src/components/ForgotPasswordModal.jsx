import React, { useEffect, useId, useState } from 'react';
import { CheckCircle2, Copy, KeyRound, Loader2 } from 'lucide-react';
import { authApi } from '../services/api';
import ModalDialog from './ModalDialog';
import { TactileButton, useToast } from './MotionPrimitives';
import PasswordStrengthBar from './PasswordStrengthBar';

export default function ForgotPasswordModal({
  open,
  onClose,
  initialEmail = '',
  onResetSuccess,
}) {
  const { showToast } = useToast();
  const titleId = useId();
  const emailId = useId();
  const codeId = useId();
  const newPassId = useId();
  const confirmId = useId();

  const [step, setStep] = useState('request'); // 'request' | 'reset'
  const [email, setEmail] = useState(initialEmail);
  const [resetCode, setResetCode] = useState('');
  const [devCode, setDevCode] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (open) {
      setStep('request');
      setEmail(initialEmail || '');
      setResetCode('');
      setDevCode('');
      setInfoMessage('');
      setNewPassword('');
      setConfirmPassword('');
      setErrorMsg('');
    }
  }, [open, initialEmail]);

  const handleRequestCode = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
      setInfoMessage(res.message);
      setDevCode(res.dev_reset_code || '');
      if (res.dev_reset_code) {
        setResetCode(res.dev_reset_code);
      }
      setStep('reset');
      showToast('Permintaan reset password diproses', 'info');
    } catch (err) {
      setErrorMsg(err.message || 'Gagal memproses permintaan reset.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (newPassword.length < 6) {
      setErrorMsg('Password baru minimal 6 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Konfirmasi password tidak cocok.');
      return;
    }
    setLoading(true);
    try {
      const res = await authApi.resetPassword({
        email: email.trim(),
        reset_code: resetCode.trim(),
        new_password: newPassword,
      });
      showToast(res.message || 'Password berhasil direset!', 'success');
      if (onResetSuccess) onResetSuccess(email.trim());
      onClose();
    } catch (err) {
      setErrorMsg(err.message || 'Kode reset tidak valid atau sudah kadaluarsa.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCode = async () => {
    if (!devCode) return;
    try {
      await navigator.clipboard.writeText(devCode);
      showToast('Kode reset disalin', 'success');
    } catch {
      showToast('Gagal menyalin kode', 'error');
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      titleId={titleId}
      title="Lupa & Reset Password"
      subtitle="Buat kode reset sekali pakai untuk memperbarui password akun Anda."
    >
      <div className="flex flex-col gap-4">
        {errorMsg && (
          <div
            role="alert"
            className="rounded-[12px] bg-coral-bg border border-coral-danger/35 px-3.5 py-2.5 text-xs font-medium text-coral-text"
          >
            {errorMsg}
          </div>
        )}

        {step === 'request' ? (
          <form className="flex flex-col gap-4" onSubmit={handleRequestCode}>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={emailId} className="text-xs font-semibold text-midnight-navy">
                Email Terdaftar
              </label>
              <input
                id={emailId}
                type="email"
                required
                autoComplete="email"
                placeholder="nama@toko.id"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-[46px] rounded-[12px] border border-[#E2E6EC] bg-[#FAFBFD] px-4 text-sm text-midnight-navy placeholder:text-light-outline focus:bg-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-full text-xs font-semibold text-[#525866] hover:bg-[#F3F4F6] cursor-pointer"
              >
                Batal
              </button>
              <TactileButton type="submit" disabled={loading} className="px-5 py-2.5 text-xs">
                {loading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Kirim Kode Reset</span>
              </TactileButton>
            </div>
          </form>
        ) : (
          <form className="flex flex-col gap-3.5" onSubmit={handleResetPassword}>
            <div className="rounded-[12px] bg-[#F3F4F6] border border-[#E2E6EC] p-3.5 text-xs text-[#374151] flex flex-col gap-2">
              <p>{infoMessage}</p>
              {devCode && (
                <div className="flex items-center justify-between gap-2 rounded-[10px] bg-white border border-[#D4D9E1] px-3 py-2">
                  <span className="font-mono text-sm font-bold tracking-[0.14em] text-[#12151C]">
                    {devCode}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#374151] hover:text-[#12151C] cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Salin
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor={codeId} className="text-xs font-semibold text-midnight-navy">
                Kode Reset
              </label>
              <input
                id={codeId}
                type="text"
                required
                placeholder="Contoh: A1B2C3D4"
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value.toUpperCase())}
                className="w-full h-[44px] rounded-[12px] border border-[#E2E6EC] bg-[#FAFBFD] px-4 font-mono text-sm tracking-widest text-midnight-navy placeholder:text-light-outline focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor={newPassId} className="text-xs font-semibold text-midnight-navy">
                  Password Baru
                </label>
                <input
                  id={newPassId}
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="Min. 6 karakter"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full h-[44px] rounded-[12px] border border-[#E2E6EC] bg-[#FAFBFD] px-4 text-sm text-midnight-navy placeholder:text-light-outline focus:bg-white"
                />
                <PasswordStrengthBar password={newPassword} />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor={confirmId} className="text-xs font-semibold text-midnight-navy">
                  Konfirmasi Password
                </label>
                <input
                  id={confirmId}
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="Ulangi password baru"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full h-[44px] rounded-[12px] border border-[#E2E6EC] bg-[#FAFBFD] px-4 text-sm text-midnight-navy placeholder:text-light-outline focus:bg-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStep('request')}
                className="text-xs font-semibold text-[#525866] hover:text-[#12151C] cursor-pointer"
              >
                ← Ganti email
              </button>
              <TactileButton type="submit" disabled={loading} className="px-5 py-2.5 text-xs">
                {loading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Simpan Password Baru</span>
              </TactileButton>
            </div>
          </form>
        )}
      </div>
    </ModalDialog>
  );
}
