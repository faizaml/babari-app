import React, { useId, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  FileSpreadsheet,
  Loader2,
  MessageSquareText,
  Sparkles,
  Zap,
} from 'lucide-react';
import { formatIDR, ingestApi } from '../services/api';
import { TactileButton, useToast } from './MotionPrimitives';

const SAMPLE_CHAT =
  'Pagi kak dari @SupplierKopiNusantara, update harga Biji Kopi Arabika 1kg naik jadi Rp 172.000 per kg (stok ready 24 pack) dan Oat Milk Barista 1L Rp 41.000 (stok 18 karton).';

const SAMPLE_CSV_PREVIEW = [
  {
    sku_code: 'KOP-01',
    name: 'Kopi Susu 1L',
    hpp: 45000,
    selling_price: 65000,
    admin_fee_pct: 6,
    stock: 40,
    days_unsold: 1,
    supplier_name: 'Roastery Senja Internal',
    needs_hpp_confirmation: false,
    suggested_hpp_estimate: 39000,
  },
  {
    sku_code: 'SRP-02',
    name: 'Sirup Karamel 500ml',
    hpp: 35000,
    selling_price: 55000,
    admin_fee_pct: 6,
    stock: 85,
    days_unsold: 25,
    supplier_name: 'PT Rasa Manis Nusantara',
    needs_hpp_confirmation: false,
    suggested_hpp_estimate: 33000,
  },
  {
    sku_code: 'BJK-03',
    name: 'Biji Kopi Arabika 1kg',
    hpp: '',
    selling_price: 185000,
    admin_fee_pct: 6,
    stock: 20,
    days_unsold: 3,
    supplier_name: '@SupplierKopiNusantara',
    needs_hpp_confirmation: true,
    suggested_hpp_estimate: 111000,
  },
];

/**
 * Shared AI Data Ingestion & HPP Preview/Confirm workflow used in both
 * /onboarding (Wizard Step 2-3) and the Homepage "+ Update Data" modal.
 */
export default function IngestionWorkbench({
  onSaved,
  submitLabel = 'Simpan & Perbarui Katalog',
  compact = false,
}) {
  const { showToast } = useToast();
  const fileInputRef = useRef(null);
  const chatId = useId();

  const [method, setMethod] = useState('csv'); // 'csv' | 'chat' | 'manual'
  const [chatText, setChatText] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [loadingParse, setLoadingParse] = useState(false);
  const [loadingSave, setLoadingSave] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [previewMeta, setPreviewMeta] = useState(null);
  const [rows, setRows] = useState([]);

  const [manualForm, setManualForm] = useState({
    sku_code: '',
    name: '',
    hpp: '',
    selling_price: '',
    admin_fee_pct: '6',
    stock: '20',
    supplier_name: '',
  });

  const normalizePreviewRows = (items) =>
    items.map((item) => ({
      sku_code: item.sku_code,
      name: item.name,
      hpp: item.hpp !== null && item.hpp !== undefined ? String(item.hpp) : '',
      selling_price:
        item.selling_price !== null && item.selling_price !== undefined
          ? String(item.selling_price)
          : '',
      admin_fee_pct: item.admin_fee_pct ?? 6,
      stock: item.stock ?? 0,
      days_unsold: item.days_unsold ?? 0,
      supplier_name: item.supplier_name || '',
      needs_hpp_confirmation: Boolean(item.needs_hpp_confirmation),
      suggested_hpp_estimate:
        item.suggested_hpp_estimate ??
        (item.selling_price ? Math.round(Number(item.selling_price) * 0.6) : 0),
    }));

  const handleFileSelected = async (file) => {
    if (!file) return;
    setErrorMsg('');
    setLoadingParse(true);
    try {
      const res = await ingestApi.uploadCsv(file);
      setPreviewMeta({
        sourceSummary: res.source_summary,
        model: res.ai_model_used,
        needsCount: res.needs_confirmation_count,
      });
      setRows(normalizePreviewRows(res.items || []));
      showToast(`${res.total_detected} SKU berhasil dipetakan AI`, 'success');
    } catch (err) {
      setErrorMsg(err.message || 'Gagal membaca file CSV/Excel.');
      showToast(err.message || 'Gagal memproses file', 'error');
    } finally {
      setLoadingParse(false);
    }
  };

  const handleParseChat = async () => {
    if (!chatText.trim()) {
      setErrorMsg('Tempel pesan chat WhatsApp atau nota supplier terlebih dahulu.');
      return;
    }
    setErrorMsg('');
    setLoadingParse(true);
    try {
      const res = await ingestApi.parseChat(chatText.trim(), 'whatsapp');
      setPreviewMeta({
        sourceSummary: res.source_summary,
        model: res.ai_model_used,
        needsCount: res.needs_confirmation_count,
      });
      setRows(normalizePreviewRows(res.items || []));
      showToast(`${res.total_detected} item diekstrak dari chat`, 'success');
    } catch (err) {
      setErrorMsg(err.message || 'Gagal mem-parsing teks supplier.');
      showToast(err.message || 'Gagal parsing chat', 'error');
    } finally {
      setLoadingParse(false);
    }
  };

  const handleAddManualRow = (e) => {
    e.preventDefault();
    if (!manualForm.name.trim() || !manualForm.selling_price) {
      setErrorMsg('Nama produk dan harga jual wajib diisi.');
      return;
    }
    setErrorMsg('');
    const code =
      manualForm.sku_code.trim().toUpperCase() ||
      `SKU-${String(rows.length + 1).padStart(2, '0')}`;
    const selling = Number(manualForm.selling_price);
    const hppNum = manualForm.hpp ? Number(manualForm.hpp) : '';
    setRows((prev) => [
      ...prev,
      {
        sku_code: code,
        name: manualForm.name.trim(),
        hpp: hppNum !== '' ? String(hppNum) : '',
        selling_price: String(selling),
        admin_fee_pct: Number(manualForm.admin_fee_pct || 6),
        stock: Number(manualForm.stock || 0),
        days_unsold: 0,
        supplier_name: manualForm.supplier_name.trim(),
        needs_hpp_confirmation: hppNum === '' || hppNum <= 0,
        suggested_hpp_estimate: Math.round(selling * 0.6),
      },
    ]);
    setManualForm({
      sku_code: '',
      name: '',
      hpp: '',
      selling_price: '',
      admin_fee_pct: '6',
      stock: '20',
      supplier_name: '',
    });
    showToast('Baris ditambahkan ke pratinjau', 'info');
  };

  const handleUseSample = () => {
    setErrorMsg('');
    setPreviewMeta({
      sourceSummary: 'Data sampel katalog Kopi Senja (1 SKU perlu konfirmasi HPP)',
      model: 'sample-preset',
      needsCount: 1,
    });
    setRows(normalizePreviewRows(SAMPLE_CSV_PREVIEW));
    showToast('Data sampel dimuat ke pratinjau', 'info');
  };

  const fillEstimatedHPP = () => {
    setRows((prev) =>
      prev.map((row) => {
        const hasHpp = Number(row.hpp) > 0;
        if (hasHpp) return row;
        const est =
          row.suggested_hpp_estimate ||
          (Number(row.selling_price) > 0
            ? Math.round(Number(row.selling_price) * 0.6)
            : 0);
        return {
          ...row,
          hpp: est > 0 ? String(est) : '',
          needs_hpp_confirmation: est <= 0,
        };
      })
    );
    showToast('Estimasi HPP 60% diterapkan pada baris kosong', 'info');
  };

  const updateRowField = (index, field, value) => {
    setRows((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row;
        const updated = { ...row, [field]: value };
        updated.needs_hpp_confirmation = !(Number(updated.hpp) > 0);
        return updated;
      })
    );
  };

  const handleConfirmSave = async () => {
    if (rows.length === 0) {
      setErrorMsg('Belum ada data SKU di tabel pratinjau.');
      return;
    }
    const invalidRow = rows.find(
      (r) => !(Number(r.hpp) > 0) || !(Number(r.selling_price) > 0)
    );
    if (invalidRow) {
      setErrorMsg(
        `Lengkapi HPP dan Harga Jual untuk ${invalidRow.name} (${invalidRow.sku_code}) atau klik "Isi Estimasi 60%".`
      );
      return;
    }

    setErrorMsg('');
    setLoadingSave(true);
    try {
      const payload = rows.map((r) => ({
        sku_code: r.sku_code.trim().toUpperCase(),
        name: r.name.trim(),
        hpp: Number(r.hpp),
        selling_price: Number(r.selling_price),
        admin_fee_pct: Number(r.admin_fee_pct || 6),
        stock: Math.max(0, parseInt(r.stock || 0, 10)),
        days_unsold: Math.max(0, parseInt(r.days_unsold || 0, 10)),
        supplier_name: r.supplier_name?.trim() || null,
      }));
      const result = await ingestApi.confirm(payload);
      showToast(`${result.saved_count} SKU tersimpan ke database`, 'success');
      if (onSaved) await onSaved(result);
    } catch (err) {
      setErrorMsg(err.message || 'Gagal menyimpan data SKU.');
      showToast(err.message || 'Gagal menyimpan', 'error');
    } finally {
      setLoadingSave(false);
    }
  };

  const missingHppCount = rows.filter((r) => !(Number(r.hpp) > 0)).length;

  return (
    <div className="flex flex-col gap-5">
      {/* Method Tabs */}
      <div
        className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1.5 rounded-[14px] bg-light-surface-container-low border border-light-outline-variant"
        role="tablist"
        aria-label="Metode input produk"
      >
        <button
          type="button"
          role="tab"
          aria-selected={method === 'csv'}
          onClick={() => setMethod('csv')}
          className={`py-2 px-3 rounded-[10px] text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
            method === 'csv'
              ? 'bg-white text-midnight-navy shadow-sm border border-light-outline-variant/70'
              : 'text-light-on-surface-variant hover:text-midnight-navy'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4 text-royal-blue shrink-0" aria-hidden="true" />
          <span>Upload CSV / Excel</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={method === 'chat'}
          onClick={() => setMethod('chat')}
          className={`py-2 px-3 rounded-[10px] text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
            method === 'chat'
              ? 'bg-white text-midnight-navy shadow-sm border border-light-outline-variant/70'
              : 'text-light-on-surface-variant hover:text-midnight-navy'
          }`}
        >
          <MessageSquareText className="w-4 h-4 text-royal-blue shrink-0" aria-hidden="true" />
          <span>Paste Chat WA / Nota</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={method === 'manual'}
          onClick={() => setMethod('manual')}
          className={`py-2 px-3 rounded-[10px] text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
            method === 'manual'
              ? 'bg-white text-midnight-navy shadow-sm border border-light-outline-variant/70'
              : 'text-light-on-surface-variant hover:text-midnight-navy'
          }`}
        >
          <Sparkles className="w-4 h-4 text-royal-blue shrink-0" aria-hidden="true" />
          <span>Input Manual Cepat</span>
        </button>
      </div>

      {/* Method 1: CSV / Excel Drag & Drop */}
      {method === 'csv' && (
        <div className="flex flex-col gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xlsm,.tsv,.txt"
            className="visually-hidden"
            aria-label="Pilih file CSV atau Excel"
            onChange={(e) => handleFileSelected(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              handleFileSelected(e.dataTransfer.files?.[0]);
            }}
            className={`w-full rounded-[16px] border-2 border-dashed p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-2 transition-colors cursor-pointer ${
              dragActive
                ? 'border-royal-blue bg-sky-ambient/70'
                : 'border-royal-blue/35 bg-sky-ambient/40 hover:bg-sky-ambient/60'
            }`}
          >
            <div className="w-11 h-11 rounded-full bg-white shadow-sm flex items-center justify-center text-royal-blue">
              {loadingParse ? (
                <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
              ) : (
                <CloudUpload className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <p className="text-sm font-semibold text-midnight-navy">
              {loadingParse
                ? 'Memetakan kolom dengan Gemini Structured Output...'
                : 'Klik atau tarik file CSV/Excel kasir Anda ke sini'}
            </p>
            <p className="text-xs text-light-on-surface-variant">
              Mendukung format MokaPOS, Majoo, Qasir, Shopee, atau spreadsheet bebas (.csv, .xlsx)
            </p>
          </button>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleUseSample}
              className="text-xs font-semibold text-light-primary hover:underline cursor-pointer"
            >
              Gunakan Data Sampel (3 Produk)
            </button>
          </div>
        </div>
      )}

      {/* Method 2: WA Chat / Supplier Invoice Parser */}
      {method === 'chat' && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor={chatId} className="text-xs font-semibold text-midnight-navy">
              Teks Chat WhatsApp / Nota Supplier
            </label>
            <button
              type="button"
              onClick={() => setChatText(SAMPLE_CHAT)}
              className="text-xs font-semibold text-light-primary hover:underline cursor-pointer"
            >
              Isi Contoh Chat Supplier
            </button>
          </div>
          <textarea
            id={chatId}
            rows={compact ? 3 : 4}
            value={chatText}
            onChange={(e) => setChatText(e.target.value)}
            placeholder="Tempel chat supplier, misal: Biji Kopi Arabika 1kg naik jadi Rp 172.000, stok 24 pack..."
            className="w-full rounded-[14px] border border-light-outline-variant bg-white px-4 py-3 text-sm text-midnight-navy placeholder:text-light-outline focus:border-royal-blue"
          />
          <div className="flex justify-end">
            <TactileButton
              onClick={handleParseChat}
              disabled={loadingParse}
              variant="secondary"
              className="px-5 py-2.5 text-xs"
            >
              {loadingParse ? (
                <Loader2 className="w-4 h-4 animate-spin text-royal-blue" aria-hidden="true" />
              ) : (
                <Sparkles className="w-4 h-4 text-royal-blue" aria-hidden="true" />
              )}
              <span>{loadingParse ? 'Menganalisis...' : 'Parse dengan AI'}</span>
            </TactileButton>
          </div>
        </div>
      )}

      {/* Method 3: Quick Manual Form */}
      {method === 'manual' && (
        <form
          onSubmit={handleAddManualRow}
          className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-[16px] bg-light-surface-container-low/80 border border-light-outline-variant"
        >
          <div className="flex flex-col gap-1">
            <label htmlFor={`${chatId}-code`} className="text-xs font-semibold text-midnight-navy">
              Kode SKU
            </label>
            <input
              id={`${chatId}-code`}
              type="text"
              placeholder="KOP-09"
              value={manualForm.sku_code}
              onChange={(e) => setManualForm((p) => ({ ...p, sku_code: e.target.value }))}
              className="rounded-[10px] border border-light-outline-variant bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-col gap-1 sm:col-span-2">
            <label htmlFor={`${chatId}-name`} className="text-xs font-semibold text-midnight-navy">
              Nama Produk *
            </label>
            <input
              id={`${chatId}-name`}
              type="text"
              required
              placeholder="Contoh: Es Kopi Pandan 1L"
              value={manualForm.name}
              onChange={(e) => setManualForm((p) => ({ ...p, name: e.target.value }))}
              className="rounded-[10px] border border-light-outline-variant bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={`${chatId}-hpp`} className="text-xs font-semibold text-midnight-navy">
              HPP Modal (Rp)
            </label>
            <input
              id={`${chatId}-hpp`}
              type="number"
              min="0"
              placeholder="42000"
              value={manualForm.hpp}
              onChange={(e) => setManualForm((p) => ({ ...p, hpp: e.target.value }))}
              className="rounded-[10px] border border-light-outline-variant bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={`${chatId}-sell`} className="text-xs font-semibold text-midnight-navy">
              Harga Jual (Rp) *
            </label>
            <input
              id={`${chatId}-sell`}
              type="number"
              min="1"
              required
              placeholder="68000"
              value={manualForm.selling_price}
              onChange={(e) => setManualForm((p) => ({ ...p, selling_price: e.target.value }))}
              className="rounded-[10px] border border-light-outline-variant bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={`${chatId}-stock`} className="text-xs font-semibold text-midnight-navy">
              Stok
            </label>
            <input
              id={`${chatId}-stock`}
              type="number"
              min="0"
              value={manualForm.stock}
              onChange={(e) => setManualForm((p) => ({ ...p, stock: e.target.value }))}
              className="rounded-[10px] border border-light-outline-variant bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-3 flex justify-end">
            <TactileButton type="submit" variant="secondary" className="px-4 py-2 text-xs">
              + Tambah ke Pratinjau
            </TactileButton>
          </div>
        </form>
      )}

      {/* Error Alert */}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-[12px] bg-coral-bg border border-coral-danger/35 px-4 py-3 text-xs font-medium text-coral-text flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Preview & Confirm HPP Table */}
      {rows.length > 0 && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-midnight-navy">
                Pratinjau Hasil Pemetaan AI — {rows.length} Produk Terdeteksi
              </h2>
              {previewMeta?.sourceSummary && (
                <p className="text-xs text-light-on-surface-variant">
                  {previewMeta.sourceSummary}
                </p>
              )}
            </div>

            {missingHppCount > 0 && (
              <button
                type="button"
                onClick={fillEstimatedHPP}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-bg text-amber-text border border-amber-warn/35 text-xs font-semibold hover:opacity-90 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Isi Estimasi 60% ({missingHppCount} kosong)</span>
              </button>
            )}
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-label="Pratinjau pemetaan SKU"
            className="w-full overflow-x-auto rounded-[14px] border border-light-outline-variant bg-white"
          >
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant text-xs font-semibold text-light-on-surface-variant">
                <tr>
                  <th scope="col" className="px-4 py-2.5">SKU</th>
                  <th scope="col" className="px-4 py-2.5">Nama Produk</th>
                  <th scope="col" className="px-4 py-2.5">Harga Jual (Rp)</th>
                  <th scope="col" className="px-4 py-2.5 bg-amber-bg/60 text-amber-text">
                    HPP Modal (Wajib Diisi)
                  </th>
                  <th scope="col" className="px-4 py-2.5">Stok</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant/60">
                {rows.map((row, idx) => {
                  const needsHpp = !(Number(row.hpp) > 0);
                  return (
                    <tr key={`${row.sku_code}-${idx}`}>
                      <td className="px-4 py-2.5 font-mono text-xs text-light-on-surface-variant">
                        {row.sku_code}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-midnight-navy">
                        <div>{row.name}</div>
                        {row.supplier_name && (
                          <div className="text-[11px] text-light-outline">
                            {row.supplier_name}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums">
                        <input
                          type="number"
                          min="1"
                          aria-label={`Harga Jual ${row.name}`}
                          value={row.selling_price}
                          onChange={(e) =>
                            updateRowField(idx, 'selling_price', e.target.value)
                          }
                          className="w-28 rounded-[8px] border border-light-outline-variant px-2.5 py-1.5 text-xs font-medium tabular-nums"
                        />
                      </td>
                      <td
                        className={`px-4 py-2.5 ${
                          needsHpp ? 'bg-amber-bg/35' : 'bg-emerald-bg/20'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min="1"
                            placeholder={
                              row.suggested_hpp_estimate
                                ? `Est. ${formatIDR(row.suggested_hpp_estimate, { withPrefix: false })}`
                                : 'Masukkan HPP...'
                            }
                            aria-label={`HPP Modal ${row.name}`}
                            value={row.hpp}
                            onChange={(e) => updateRowField(idx, 'hpp', e.target.value)}
                            className={`w-32 rounded-[8px] border bg-white px-2.5 py-1.5 text-xs font-semibold tabular-nums ${
                              needsHpp
                                ? 'border-amber-warn ring-1 ring-amber-warn/30'
                                : 'border-emerald-safe/50'
                            }`}
                          />
                          {needsHpp ? (
                            <span className="text-[11px] font-semibold text-amber-text whitespace-nowrap">
                              Perlu HPP
                            </span>
                          ) : (
                            <CheckCircle2
                              className="w-4 h-4 text-emerald-safe shrink-0"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 tabular-nums text-xs text-light-on-surface-variant">
                        {row.stock} pcs
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-end pt-2">
            <TactileButton
              onClick={handleConfirmSave}
              disabled={loadingSave}
              variant="primary"
              className="px-6 py-2.5 text-sm"
            >
              {loadingSave ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-cyan-glow" aria-hidden="true" />
              )}
              <span>{loadingSave ? 'Menyimpan...' : submitLabel}</span>
            </TactileButton>
          </div>
        </div>
      )}
    </div>
  );
}
