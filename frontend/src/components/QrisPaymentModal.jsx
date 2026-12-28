import React, { useEffect, useId, useRef, useState } from 'react';
import { CheckCircle2, Clock, Copy, Loader2, QrCode, Upload } from 'lucide-react';
import { authApi, formatIDR, ordersApi } from '../services/api';
import ModalDialog from './ModalDialog';
import { TactileButton, useToast } from './MotionPrimitives';
import QrMatrixSvg from './QrMatrixSvg';

const MAX_QRIS_BYTES = 1_500_000;

export default function QrisPaymentModal({
  open,
  onClose,
  order,
  storeName,
  qrisImageUrl,
  onQrisUpdated,
  onPaymentConfirmed,
}) {
  const { showToast } = useToast();
  const titleId = useId();
  const fileInputRef = useRef(null);

  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  const [confirming, setConfirming] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!open || !order) return undefined;
    setSecondsLeft(15 * 60);
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, order]);

  if (!order) return null;

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const isQris = order.payment_method === 'QRIS';
  const qrPayload = `${storeName || 'babari'}|${order.order_code}|${order.payment_ref || ''}|${order.total_amount}`;

  const handleConfirmPaid = async () => {
    setConfirming(true);
    try {
      const updated = await ordersApi.confirmPayment(order.id);
      showToast(`Pembayaran ${updated.order_code} dikonfirmasi LUNAS!`, 'success');
      if (onPaymentConfirmed) await onPaymentConfirmed(updated);
    } catch (err) {
      showToast(err.message || 'Gagal mengonfirmasi pembayaran', 'error');
    } finally {
      setConfirming(false);
    }
  };

  const handleCopyRef = async () => {
    const text = order.payment_ref || order.order_code;
    try {
      await navigator.clipboard.writeText(text);
      showToast('Kode referensi disalin', 'success');
    } catch {
      showToast('Gagal menyalin referensi', 'error');
    }
  };

  const handleUploadQris = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      showToast('Gunakan gambar QRIS berformat PNG, JPG, atau WEBP.', 'error');
      return;
    }
    if (file.size > MAX_QRIS_BYTES) {
      showToast('Ukuran gambar QRIS maksimal 1,5 MB.', 'error');
      return;
    }

    setUploading(true);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
        reader.readAsDataURL(file);
      });
      await authApi.updateQris(dataUrl);
      if (onQrisUpdated) await onQrisUpdated(dataUrl);
      showToast('QRIS statis toko berhasil disimpan!', 'success');
    } catch (err) {
      showToast(err.message || 'Gagal mengunggah gambar QRIS', 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      titleId={titleId}
      title={isQris ? `Pembayaran QRIS — ${order.order_code}` : `Pembayaran Transfer — ${order.order_code}`}
      subtitle={`${storeName || 'Toko babari'} • Pelanggan: ${order.customer_name}`}
    >
      <div className="flex flex-col items-center gap-4">
        {/* Amount & Countdown Banner */}
        <div className="w-full rounded-[16px] bg-[#141820] text-white p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] uppercase tracking-wider text-white/60 block">
              Total Tagihan
            </span>
            <span className="text-2xl font-bold tabular-nums">
              {formatIDR(order.total_amount)}
            </span>
          </div>

          <div className="flex flex-col items-end gap-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/12 border border-white/18 text-xs font-mono font-semibold">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              {mm}:{ss}
            </span>
            <button
              type="button"
              onClick={handleCopyRef}
              className="inline-flex items-center gap-1 text-[11px] text-white/70 hover:text-white cursor-pointer font-mono"
            >
              <span>Ref: {order.payment_ref || order.order_code}</span>
              <Copy className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* QR Code Area */}
        {isQris ? (
          <div className="w-full rounded-[18px] bg-[#F3F4F6] border border-[#E6E8EC] p-5 flex flex-col items-center gap-3">
            <div className="flex items-center justify-between w-full max-w-[260px]">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#12151C]">
                <QrCode className="w-4 h-4" aria-hidden="true" />
                {qrisImageUrl ? 'QRIS Statis Toko' : 'QRIS Preview (Demo)'}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white border border-[#DDE1E7] text-[10px] font-semibold text-[#525866]">
                {qrisImageUrl ? 'Tersimpan' : 'Lokal'}
              </span>
            </div>

            {qrisImageUrl ? (
              <img
                src={qrisImageUrl}
                alt={`QRIS Toko ${storeName || 'babari'}`}
                className="w-[220px] h-[220px] object-contain rounded-[14px] bg-white border border-[#E6E8EC] p-2 shadow-xs"
              />
            ) : (
              <QrMatrixSvg value={qrPayload} size={208} />
            )}

            <p className="text-[11px] text-center text-[#525866] max-w-xs leading-relaxed">
              {qrisImageUrl
                ? 'Arahkan pelanggan memindai QRIS di atas dengan m-Banking / e-Wallet lalu masukkan nominal sesuai tagihan.'
                : 'Ini adalah kode QR preview lokal. Unggah gambar QRIS statis asli toko Anda agar pelanggan bisa langsung scan.'}
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleUploadQris}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-[#ECEFF3] border border-[#D4D9E1] text-[11px] font-semibold text-[#12151C] cursor-pointer disabled:opacity-50"
            >
              {uploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{qrisImageUrl ? 'Ganti Gambar QRIS Toko' : 'Upload QRIS Statis Toko'}</span>
            </button>
          </div>
        ) : (
          <div className="w-full rounded-[16px] bg-[#F3F4F6] border border-[#E6E8EC] p-5 text-xs text-[#374151] flex flex-col gap-2">
            <p className="font-semibold text-[#12151C]">Instruksi Transfer Bank</p>
            <p>
              Minta pelanggan mentransfer tepat sebesar{' '}
              <strong className="text-[#12151C] tabular-nums">{formatIDR(order.total_amount)}</strong>{' '}
              dengan berita transfer <strong className="font-mono">{order.payment_ref || order.order_code}</strong>.
            </p>
            <p className="text-[11px] text-light-outline">
              Setelah mutasi masuk, klik tombol konfirmasi di bawah agar pesanan berstatus LUNAS.
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-full text-xs font-semibold text-[#525866] hover:bg-[#F3F4F6] cursor-pointer"
          >
            Bayar Nanti (Simpan Antrean)
          </button>

          <TactileButton
            variant="approve"
            disabled={confirming}
            onClick={handleConfirmPaid}
            className="px-6 py-2.5 text-xs"
          >
            {confirming ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{confirming ? 'Mengonfirmasi...' : 'Konfirmasi Sudah Dibayar'}</span>
          </TactileButton>
        </div>
      </div>
    </ModalDialog>
  );
}
