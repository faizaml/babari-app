import React, { useId } from 'react';
import { CheckCircle2, Copy, Printer } from 'lucide-react';
import { formatDateTimeID, formatIDR } from '../services/api';
import ModalDialog from './ModalDialog';
import { TactileButton, useToast } from './MotionPrimitives';

export default function ReceiptModal({ open, onClose, order, storeName }) {
  const { showToast } = useToast();
  const titleId = useId();

  if (!order) return null;

  const isPaid = (order.payment_status || 'LUNAS') === 'LUNAS';

  const buildReceiptText = () => {
    const lines = [
      `STRUK PEMBELIAN — ${storeName || 'babari'}`,
      `No. Pesanan: ${order.order_code}`,
      `Waktu: ${formatDateTimeID(order.created_at)}`,
      `Pelanggan: ${order.customer_name}`,
      `Metode: ${order.payment_method} (${isPaid ? 'LUNAS' : 'MENUNGGU BAYAR'})`,
      '--------------------------------',
      ...(order.items || []).map(
        (it) => `${it.quantity}x ${it.sku_name} — ${formatIDR(it.subtotal)}`
      ),
      '--------------------------------',
      `TOTAL: ${formatIDR(order.total_amount)}`,
    ];
    if (order.payment_method === 'TUNAI' && order.cash_received !== null && order.cash_received !== undefined) {
      lines.push(`Diterima: ${formatIDR(order.cash_received)}`);
      lines.push(`Kembalian: ${formatIDR(order.change_amount ?? 0)}`);
    }
    if (order.payment_ref) {
      lines.push(`Ref: ${order.payment_ref}`);
    }
    if (order.notes) {
      lines.push(`Catatan: ${order.notes}`);
    }
    lines.push('Terima kasih telah berbelanja!');
    return lines.join('\n');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildReceiptText());
      showToast('Struk berhasil disalin (siap kirim WA)', 'success');
    } catch {
      showToast('Gagal menyalin struk', 'error');
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      titleId={titleId}
      title={`Struk Digital — ${order.order_code}`}
      subtitle={`${storeName || 'babari'} • ${formatDateTimeID(order.created_at)}`}
    >
      <div className="flex flex-col gap-4">
        <div className="rounded-[16px] bg-[#FAFBFD] border border-dashed border-[#CBD5E1] p-5 font-mono text-xs text-[#12151C] flex flex-col gap-3">
          <div className="text-center border-b border-dashed border-[#CBD5E1] pb-3">
            <div className="font-sans text-base font-bold">{storeName || 'babari'}</div>
            <div className="text-[11px] text-[#525866] mt-0.5">
              {order.order_code} • {order.customer_name}
            </div>
            <span
              className={`mt-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-sans text-[10.5px] font-bold ${
                isPaid
                  ? 'bg-emerald-bg text-emerald-text'
                  : 'bg-amber-bg text-amber-text'
              }`}
            >
              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
              {isPaid ? 'LUNAS' : 'MENUNGGU BAYAR'} • {order.payment_method}
            </span>
          </div>

          <ul className="flex flex-col gap-1.5 border-b border-dashed border-[#CBD5E1] pb-3">
            {(order.items || []).map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3">
                <span>
                  {item.quantity}x {item.sku_name}
                </span>
                <span className="tabular-nums shrink-0">{formatIDR(item.subtotal)}</span>
              </li>
            ))}
          </ul>

          <div className="flex flex-col gap-1 text-xs">
            <div className="flex items-center justify-between font-bold text-sm">
              <span>TOTAL</span>
              <span className="tabular-nums">{formatIDR(order.total_amount)}</span>
            </div>
            {order.payment_method === 'TUNAI' &&
              order.cash_received !== null &&
              order.cash_received !== undefined && (
                <>
                  <div className="flex items-center justify-between text-[#525866]">
                    <span>Uang Diterima</span>
                    <span className="tabular-nums">{formatIDR(order.cash_received)}</span>
                  </div>
                  <div className="flex items-center justify-between text-[#12151C] font-semibold">
                    <span>Kembalian</span>
                    <span className="tabular-nums">{formatIDR(order.change_amount ?? 0)}</span>
                  </div>
                </>
              )}
            {order.payment_ref && (
              <div className="flex items-center justify-between text-[#525866] pt-1">
                <span>Referensi</span>
                <span>{order.payment_ref}</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#F3F4F6] hover:bg-[#E5E8EC] border border-[#DDE1E7] text-xs font-semibold text-[#12151C] cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Salin Struk (WA)</span>
          </button>

          <TactileButton
            variant="primary"
            onClick={() => window.print()}
            className="px-5 py-2.5 text-xs"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cetak Struk</span>
          </TactileButton>
        </div>
      </div>
    </ModalDialog>
  );
}
