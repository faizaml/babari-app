import React, { useCallback, useEffect, useId, useState } from 'react';
import { Copy, Download, ChevronDown, ChevronUp } from 'lucide-react';
import AppShell from '../components/AppShell';
import { BentoCard, TactileButton, useToast } from '../components/MotionPrimitives';
import { auditApi, formatDateTimeID, formatIDR } from '../services/api';

export default function AuditPage() {
  const { showToast } = useToast();
  const tableHeadingId = useId();

  const [data, setData] = useState({
    logs: [],
    total: 0,
    executed_count: 0,
    rejected_count: 0,
    total_financial_impact_idr: 0,
  });
  const [filter, setFilter] = useState('ALL');
  const [expandedId, setExpandedId] = useState(null);
  const [exporting, setExporting] = useState(false);

  const loadLogs = useCallback(async () => {
    try {
      const statusParam = filter === 'ALL' ? '' : filter;
      const res = await auditApi.list(statusParam);
      setData(res);
    } catch (err) {
      showToast(err.message || 'Gagal memuat audit log', 'error');
    }
  }, [filter, showToast]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      await auditApi.exportCsv();
      showToast('CSV audit log berhasil diunduh', 'success');
    } catch (err) {
      showToast(err.message || 'Gagal ekspor CSV', 'error');
    } finally {
      setExporting(false);
    }
  };

  const copyWebhookJson = async (e, raw) => {
    e.stopPropagation();
    try {
      let text = raw || '{}';
      try {
        text = JSON.stringify(JSON.parse(raw), null, 2);
      } catch {
        // keep raw
      }
      await navigator.clipboard.writeText(text);
      showToast('Tersalin', 'success');
    } catch {
      showToast('Gagal menyalin payload', 'error');
    }
  };

  const latestWebhook = data.logs.find(
    (l) => l.tool_name === 'send_supplier_webhook'
  );
  let parsedWebhook = null;
  if (latestWebhook?.webhook_response) {
    try {
      parsedWebhook = JSON.parse(latestWebhook.webhook_response);
    } catch {
      parsedWebhook = null;
    }
  }
  const sentTelegramText =
    parsedWebhook?.response?.result?.text ||
    'Belum ada pesan nego supplier terkirim pada sesi ini.';

  const approvedRate =
    data.total > 0
      ? Math.round((data.executed_count / data.total) * 100)
      : 100;

  return (
    <AppShell onDataUpdated={loadLogs}>
      <div className="flex flex-col gap-5">
        {/* Sub-header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-midnight-navy">
              Webhook &amp; Audit Trail
            </h1>
            <p className="text-sm text-light-on-surface-variant">
              Transparansi penuh eksekusi tool calling, pesan Telegram supplier, dan histori persetujuan manusia
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-full bg-white border border-light-outline-variant">
              {[
                { key: 'ALL', label: 'Semua Aksi' },
                { key: 'EXECUTED', label: 'Selesai' },
                { key: 'REJECTED', label: 'Rejected' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    filter === tab.key
                      ? 'bg-slate-ink text-white'
                      : 'text-light-on-surface-variant hover:text-midnight-navy'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <TactileButton
              variant="secondary"
              onClick={handleExportCsv}
              disabled={exporting}
              className="px-4 py-2 text-xs"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{exporting ? 'Mengunduh...' : 'Export CSV'}</span>
            </TactileButton>
          </div>
        </div>

        {/* Top 2-Col Bento Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <BentoCard className="lg:col-span-7 p-6 flex flex-col justify-between gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-midnight-navy">
                Live Telegram Bot Webhook Preview
              </h2>
              <span
                className={`px-3 py-1 rounded-full font-mono text-xs border ${
                  parsedWebhook?.ok
                    ? 'bg-emerald-bg text-emerald-text border-emerald-safe/30'
                    : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant'
                }`}
              >
                {parsedWebhook?.ok
                  ? `200 OK • Delivered (msg #${parsedWebhook.message_id || '-'})`
                  : 'Menunggu Pengiriman'}
              </span>
            </div>

            <div className="rounded-[14px] bg-sky-ambient/45 border border-royal-blue/20 p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-royal-blue">
                  babari Bot (@{parsedWebhook?.bot_username || 'babari_agent_bot'})
                </span>
                <span className="font-mono text-light-on-surface-variant tabular-nums">
                  {latestWebhook ? formatDateTimeID(latestWebhook.created_at) : '-'}
                </span>
              </div>
              <p className="text-sm text-midnight-navy whitespace-pre-line leading-relaxed">
                {sentTelegramText}
              </p>
            </div>
          </BentoCard>

          <BentoCard variant="hero" className="lg:col-span-5 p-6 flex flex-col justify-between gap-4">
            <h2 className="relative z-10 text-[15px] font-semibold text-white">
              Ringkasan Eksekusi &amp; Keandalan
            </h2>

            <div className="relative z-10 flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[14px] bg-white/15 border border-white/25 p-3.5 flex flex-col justify-between gap-1">
                  <span className="text-[11px] font-medium text-white/85">
                    Total Tool Calls
                  </span>
                  <span className="text-3xl font-bold text-white tabular-nums leading-none">
                    {data.total}
                  </span>
                </div>
                <div className="rounded-[14px] bg-white/15 border border-white/25 p-3.5 flex flex-col justify-between gap-1">
                  <span className="text-[11px] font-medium text-white/85">
                    Tingkat Disetujui
                  </span>
                  <span className="text-3xl font-bold text-white tabular-nums leading-none">
                    {approvedRate}%
                  </span>
                </div>
              </div>

              <div className="rounded-[14px] bg-white/15 border border-white/25 px-4 py-3 flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-white/85">
                  Total Dampak Finansial
                </span>
                <span className="text-xl font-bold text-white tabular-nums whitespace-nowrap">
                  {formatIDR(data.total_financial_impact_idr)}
                </span>
              </div>
            </div>
          </BentoCard>
        </div>

        {/* Audit Table */}
        <BentoCard interactive={false} className="p-6 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 id={tableHeadingId} className="text-base font-bold text-midnight-navy">
              Riwayat Audit Eksekusi Agen
            </h2>
            <span className="text-xs text-light-outline">
              Klik baris untuk lihat &amp; salin payload JSON
            </span>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby={tableHeadingId}
            className="w-full overflow-x-auto rounded-[14px] border border-light-outline-variant bg-white"
          >
            <table className="w-full text-left border-collapse">
              <caption className="visually-hidden">Riwayat eksekusi audit log agen babari</caption>
              <thead className="bg-light-surface-container-low/90 border-b border-light-outline-variant text-xs font-semibold text-light-on-surface-variant">
                <tr>
                  <th scope="col" className="px-4 py-3">Timestamp</th>
                  <th scope="col" className="px-4 py-3">Tool Name</th>
                  <th scope="col" className="px-4 py-3">Trigger Source</th>
                  <th scope="col" className="px-4 py-3">Human Approver</th>
                  <th scope="col" className="px-4 py-3">Dampak Finansial</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant/60 text-sm">
                {data.logs.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-xs text-light-outline">
                      Belum ada riwayat audit eksekusi.
                    </td>
                  </tr>
                )}
                {data.logs.map((row) => {
                  const isOpen = expandedId === row.id;
                  return (
                    <React.Fragment key={row.id}>
                      <tr
                        onClick={() => setExpandedId(isOpen ? null : row.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setExpandedId(isOpen ? null : row.id);
                          }
                        }}
                        tabIndex={0}
                        className="hover:bg-sky-ambient/35 transition-colors cursor-pointer"
                      >
                        <td className="px-4 py-3.5 font-mono text-xs text-light-on-surface-variant tabular-nums whitespace-nowrap align-middle">
                          {formatDateTimeID(row.created_at)}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs font-semibold text-royal-blue whitespace-nowrap align-middle">
                          {row.tool_name}
                        </td>
                        <td className="px-4 py-3.5 text-midnight-navy align-middle">
                          {row.trigger_source}
                        </td>
                        <td className="px-4 py-3.5 text-light-on-surface-variant whitespace-nowrap align-middle">
                          {row.approver_name}
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-emerald-text tabular-nums whitespace-nowrap align-middle">
                          {row.financial_impact_idr > 0
                            ? `+${formatIDR(row.financial_impact_idr)}`
                            : 'Webhook Aktif'}
                        </td>
                        <td className="px-4 py-3.5 align-middle">
                          <div className="flex items-center justify-end gap-2">
                            <span
                              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-semibold whitespace-nowrap ${
                                row.status === 'EXECUTED'
                                  ? 'bg-emerald-bg text-emerald-text border-emerald-safe/35'
                                  : 'bg-coral-bg text-coral-text border-coral-danger/35'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  row.status === 'EXECUTED' ? 'bg-emerald-safe' : 'bg-coral-danger'
                                }`}
                                aria-hidden="true"
                              />
                              {row.status}
                            </span>
                            {isOpen ? (
                              <ChevronUp className="w-4 h-4 text-light-outline shrink-0" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-light-outline shrink-0" aria-hidden="true" />
                            )}
                          </div>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-light-surface-container-low/50">
                          <td colSpan={6} className="px-4 py-3">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-xs font-semibold text-midnight-navy">
                                Webhook / Execution JSON Payload
                              </span>
                              <button
                                type="button"
                                onClick={(e) => copyWebhookJson(e, row.webhook_response)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-light-outline-variant text-xs font-semibold text-midnight-navy hover:bg-light-surface-container-low cursor-pointer"
                              >
                                <Copy className="w-3 h-3" aria-hidden="true" />
                                <span>Copy JSON</span>
                              </button>
                            </div>
                            <pre className="babari-obsidian-code rounded-[12px] p-3 font-mono text-[11px] text-white/95 overflow-x-auto">
                              <code>
                                {(() => {
                                  try {
                                    return JSON.stringify(
                                      JSON.parse(row.webhook_response || '{}'),
                                      null,
                                      2
                                    );
                                  } catch {
                                    return row.webhook_response || '{}';
                                  }
                                })()}
                              </code>
                            </pre>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </BentoCard>
      </div>
    </AppShell>
  );
}
