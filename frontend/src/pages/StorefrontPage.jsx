import React, { useCallback, useId, useState } from 'react';
import {
  CheckCircle2,
  ChefHat,
  Clock,
  CreditCard,
  Flame,
  Loader2,
  Minus,
  Package,
  Pencil,
  Plus,
  QrCode,
  ReceiptText,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import ModalDialog from '../components/ModalDialog';
import {
  BentoCard,
  NavPillIndicator,
  TactileButton,
  useToast,
} from '../components/MotionPrimitives';
import QrisPaymentModal from '../components/QrisPaymentModal';
import ReceiptModal from '../components/ReceiptModal';
import { useAuth } from '../context/AuthContext';
import { useAutoPolling } from '../hooks/useAutoPolling';
import {
  approvalsApi,
  dashboardApi,
  formatDateTimeID,
  formatIDR,
  ordersApi,
} from '../services/api';
import { getBusinessMeta } from '../utils/businessProfile';

const EMPTY_MENU_FORM = {
  id: null,
  sku_code: '',
  name: '',
  hpp: '',
  selling_price: '',
  admin_fee_pct: '6',
  stock: '20',
  days_unsold: '0',
  supplier_name: '',
};

const PAYMENT_METHODS = ['QRIS', 'TUNAI', 'TRANSFER'];

export default function StorefrontPage() {
  const { user, refreshMe } = useAuth();
  const { showToast } = useToast();
  const menuModalTitleId = useId();
  const bizMeta = getBusinessMeta(user?.business_type);
  const isRetail = bizMeta.isRetail;

  const [activeTab, setActiveTab] = useState('catalog'); // 'catalog' | 'pos' | 'kitchen'
  const [skus, setSkus] = useState([]);
  const [orders, setOrders] = useState([]);
  const [storeName, setStoreName] = useState('Toko F&B');
  const [bundlePromo, setBundlePromo] = useState(null);
  const [executedPriceMap, setExecutedPriceMap] = useState({});
  const [searchQuery, setSearchQuery] = useState('');

  // Admin Menu Modal
  const [menuModalOpen, setMenuModalOpen] = useState(false);
  const [menuForm, setMenuForm] = useState(EMPTY_MENU_FORM);
  const [savingMenu, setSavingMenu] = useState(false);

  // POS Cart State
  const [cart, setCart] = useState([]); // [{ sku, quantity }]
  const [customerName, setCustomerName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('QRIS');
  const [cashReceived, setCashReceived] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // Payment & Receipt Modals
  const [qrisOrder, setQrisOrder] = useState(null);
  const [receiptOrder, setReceiptOrder] = useState(null);
  const [merchantQrisUrl, setMerchantQrisUrl] = useState(null);

  // Kitchen Display
  const [updatingOrderId, setUpdatingOrderId] = useState(null);

  const effectiveQrisUrl = merchantQrisUrl ?? user?.qris_image_url ?? null;

  const loadStorefront = useCallback(async () => {
    try {
      const [skuRes, sumRes, appRes, orderRes] = await Promise.all([
        dashboardApi.getSkus(),
        dashboardApi.getSummary(),
        approvalsApi.list('EXECUTED'),
        ordersApi.list(),
      ]);
      setSkus(skuRes.skus || []);
      setStoreName(sumRes.store_name || 'Toko F&B');
      setOrders(orderRes || []);

      const latestExecuted = appRes?.[0];
      setBundlePromo(
        latestExecuted?.proposed_changes?.bundle_promotions?.[0] || null
      );

      const priceChanges = {};
      (latestExecuted?.proposed_changes?.price_updates || []).forEach((u) => {
        priceChanges[u.sku_code] = u.current_price;
      });
      setExecutedPriceMap(priceChanges);
    } catch {
      // Keep polling gracefully
    }
  }, []);

  useAutoPolling(loadStorefront, 3000, true);

  // --- Admin Menu Handlers ---
  const openCreateMenu = () => {
    setMenuForm(EMPTY_MENU_FORM);
    setMenuModalOpen(true);
  };

  const openEditMenu = (sku) => {
    setMenuForm({
      id: sku.id,
      sku_code: sku.sku_code,
      name: sku.name,
      hpp: String(sku.hpp),
      selling_price: String(sku.selling_price),
      admin_fee_pct: String(sku.admin_fee_pct),
      stock: String(sku.stock),
      days_unsold: String(sku.days_unsold),
      supplier_name: sku.supplier_name || '',
    });
    setMenuModalOpen(true);
  };

  const handleSaveMenu = async (e) => {
    e.preventDefault();
    if (!menuForm.name.trim() || !menuForm.sku_code.trim()) return;
    setSavingMenu(true);
    try {
      const payload = {
        sku_code: menuForm.sku_code.trim().toUpperCase(),
        name: menuForm.name.trim(),
        hpp: Number(menuForm.hpp),
        selling_price: Number(menuForm.selling_price),
        admin_fee_pct: Number(menuForm.admin_fee_pct || 6),
        stock: Math.max(0, parseInt(menuForm.stock || '0', 10)),
        days_unsold: Math.max(0, parseInt(menuForm.days_unsold || '0', 10)),
        supplier_name: menuForm.supplier_name.trim() || null,
      };
      if (menuForm.id) {
        await dashboardApi.updateSku(menuForm.id, payload);
        showToast(`Menu ${payload.name} diperbarui`, 'success');
      } else {
        await dashboardApi.createSku(payload);
        showToast(`Menu ${payload.name} ditambahkan`, 'success');
      }
      setMenuModalOpen(false);
      await loadStorefront();
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan menu', 'error');
    } finally {
      setSavingMenu(false);
    }
  };

  // --- POS Cart Handlers ---
  const addToCart = (sku) => {
    if (sku.stock <= 0) {
      showToast(`Stok ${sku.name} habis`, 'error');
      return;
    }
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.sku.id === sku.id);
      if (idx === -1) {
        return [...prev, { sku, quantity: 1 }];
      }
      const nextQty = prev[idx].quantity + 1;
      if (nextQty > sku.stock) {
        showToast(`Maksimal stok ${sku.name}: ${sku.stock} pcs`, 'info');
        return prev;
      }
      return prev.map((c, i) =>
        i === idx ? { ...c, sku, quantity: nextQty } : c
      );
    });
  };

  const adjustCartQty = (skuId, delta) => {
    setCart((prev) =>
      prev
        .map((entry) => {
          if (entry.sku.id !== skuId) return entry;
          const liveSku = skus.find((s) => s.id === skuId) || entry.sku;
          const nextQty = entry.quantity + delta;
          if (nextQty <= 0) return null;
          if (nextQty > liveSku.stock) {
            showToast(`Stok tersisa ${liveSku.stock} pcs`, 'info');
            return entry;
          }
          return { sku: liveSku, quantity: nextQty };
        })
        .filter(Boolean)
    );
  };

  const cartTotal = cart.reduce(
    (sum, entry) => sum + Number(entry.sku.selling_price) * entry.quantity,
    0
  );
  const cartItemCount = cart.reduce((sum, entry) => sum + entry.quantity, 0);

  const parsedCash = Number(cashReceived || 0);
  const cashChange =
    paymentMethod === 'TUNAI' && cashReceived !== ''
      ? parsedCash - cartTotal
      : null;

  const handleCheckout = async () => {
    if (cart.length === 0 || submittingOrder) return;
    if (paymentMethod === 'TUNAI' && cashReceived !== '' && parsedCash < cartTotal) {
      showToast('Uang diterima kurang dari total tagihan.', 'error');
      return;
    }
    setSubmittingOrder(true);
    try {
      const payload = {
        customer_name: customerName.trim() || 'Pelanggan Umum',
        payment_method: paymentMethod,
        notes: orderNotes.trim() || null,
        items: cart.map((c) => ({ sku_id: c.sku.id, quantity: c.quantity })),
      };
      if (paymentMethod === 'TUNAI' && cashReceived !== '') {
        payload.cash_received = parsedCash;
      }
      const order = await ordersApi.create(payload);
      setCart([]);
      setCustomerName('');
      setOrderNotes('');
      setCashReceived('');
      await loadStorefront();

      if (order.payment_status === 'MENUNGGU_BAYAR') {
        setQrisOrder(order);
        showToast(
          `Tagihan ${order.order_code} (${paymentMethod}) siap dibayar.`,
          'info'
        );
      } else {
        setReceiptOrder(order);
        showToast(
          `Pesanan ${order.order_code} LUNAS (${paymentMethod}) — stok otomatis terpotong!`,
          'success'
        );
      }
    } catch (err) {
      showToast(err.message || 'Gagal memproses pembayaran', 'error');
      await loadStorefront();
    } finally {
      setSubmittingOrder(false);
    }
  };

  // --- Kitchen Display Handlers ---
  const handleOrderStatus = async (orderId, nextStatus) => {
    setUpdatingOrderId(orderId);
    try {
      await ordersApi.updateStatus(orderId, nextStatus);
      showToast(`Status pesanan diubah ke ${nextStatus}`, 'success');
      await loadStorefront();
    } catch (err) {
      showToast(err.message || 'Gagal mengubah status pesanan', 'error');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const filteredSkus = skus.filter((s) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.sku_code.toLowerCase().includes(q)
    );
  });

  const bundleSkuItem =
    skus.find((s) => String(s.sku_code || '').toUpperCase().startsWith('BND-')) || null;
  const bundledSku = bundleSkuItem || skus.find((s) => s.is_bundled);
  const posSortedSkus = [...filteredSkus].sort((a, b) => {
    const aIsBundle = String(a.sku_code || '').toUpperCase().startsWith('BND-') ? 1 : 0;
    const bIsBundle = String(b.sku_code || '').toUpperCase().startsWith('BND-') ? 1 : 0;
    return bIsBundle - aIsBundle;
  });
  const activeKitchenCount = isRetail
    ? orders.filter((o) => (o.payment_status || 'LUNAS') !== 'LUNAS').length
    : orders.filter((o) => o.status !== 'SIAP').length;

  const subTabs = [
    { id: 'catalog', label: bizMeta.catalogTabLabel, icon: Store },
    { id: 'pos', label: 'Kasir & Pembayaran', icon: CreditCard, badge: cartItemCount },
    {
      id: 'kitchen',
      label: bizMeta.thirdTabLabel,
      icon: isRetail ? ReceiptText : ChefHat,
      badge: activeKitchenCount,
    },
  ];

  return (
    <AppShell onDataUpdated={loadStorefront}>
      <div className="flex flex-col gap-5">
        {/* Header + Sub-tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-midnight-navy">
                POS &amp; Storefront — {storeName}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-[#ECEFF3] border border-[#DCE1E8] text-[11px] font-semibold text-[#374151]">
                {user?.business_type || 'Kopi & Minuman'}
              </span>
            </div>
            <p className="text-xs text-light-on-surface-variant mt-0.5">
              {bizMeta.headerSubtitle}
            </p>
          </div>

          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-bg text-emerald-text border border-emerald-safe/35 text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-safe babari-live-dot" />
            Live Sync (3s)
          </span>
        </div>

        {/* 3 Sub-Tabs Pill Bar */}
        <div
          role="tablist"
          aria-label="Sub-menu POS & Storefront"
          className="self-start p-1 rounded-full bg-white/85 border border-light-outline-variant flex flex-wrap items-center gap-1 shadow-xs"
        >
          {subTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`relative inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'text-white'
                    : 'text-light-on-surface-variant hover:text-midnight-navy'
                }`}
              >
                {active && (
                  <NavPillIndicator
                    layoutId="storefront-subtab-pill"
                    className="bg-slate-ink rounded-full shadow-sm"
                  />
                )}
                <Icon
                  className={`relative z-10 w-3.5 h-3.5 ${active ? 'text-cyan-glow' : ''}`}
                  aria-hidden="true"
                />
                <span className="relative z-10">{tab.label}</span>
                {tab.badge > 0 && (
                  <span
                    className={`relative z-10 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold tabular-nums ${
                      active ? 'bg-cyan-glow text-midnight-navy' : 'bg-sky-ambient text-royal-blue'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Search + Primary Action Bar for Catalog/POS */}
        {(activeTab === 'catalog' || activeTab === 'pos') && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search
                className="w-4 h-4 text-light-outline absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label={bizMeta.searchPlaceholder}
                placeholder={bizMeta.searchPlaceholder}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-full border border-light-outline-variant bg-white text-xs text-midnight-navy placeholder:text-light-outline"
              />
            </div>

            {activeTab === 'catalog' && (
              <TactileButton onClick={openCreateMenu} className="px-5 py-2 text-xs">
                <Plus className="w-4 h-4 text-cyan-glow" aria-hidden="true" />
                <span>Tambah {bizMeta.itemNoun}</span>
              </TactileButton>
            )}
          </div>
        )}

        {/* TAB 1: Katalog & Admin Menu */}
        {activeTab === 'catalog' && (
          <div className="flex flex-col gap-5">
            {/* Auto-Bundle Hero Banner */}
            {(bundledSku || bundlePromo) && (
              <BentoCard
                variant="hero"
                className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="relative z-10 flex flex-col gap-2">
                  <span className="self-start inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-[11px] font-semibold text-white">
                    <Sparkles className="w-3.5 h-3.5 text-cyan-glow" aria-hidden="true" />
                    AUTO-BUNDLE BY BABARI • {bundledSku ? 'AKTIF' : 'PREVIEW'}
                  </span>
                  <h2 className="text-xl sm:text-2xl font-bold text-white">
                    {bundlePromo?.bundle_title || `Paket Hemat + ${bundledSku?.name}`}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2.5 text-sm">
                    <span className="font-bold text-white tabular-nums">
                      {formatIDR(bundlePromo?.bundle_price || bundledSku?.bundle_price || 0)}
                    </span>
                    {bundlePromo?.normal_total_price && (
                      <span className="text-white/60 line-through tabular-nums">
                        {formatIDR(bundlePromo.normal_total_price)}
                      </span>
                    )}
                    {bundlePromo?.discount_pct && (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-bg text-emerald-text text-xs font-bold">
                        Hemat {bundlePromo.discount_pct}%
                      </span>
                    )}
                  </div>
                </div>
                <TactileButton
                  variant="secondary"
                  onClick={() => {
                    if (bundleSkuItem && bundleSkuItem.stock > 0) {
                      addToCart(bundleSkuItem);
                      showToast(`${bundleSkuItem.name} masuk keranjang kasir`, 'success');
                    }
                    setActiveTab('pos');
                  }}
                  className="relative z-10 bg-white text-midnight-navy px-5 py-2.5 text-xs shrink-0"
                >
                  <span>{bundleSkuItem ? '+ Tambah ke Kasir' : 'Buka Kasir'}</span>
                </TactileButton>
              </BentoCard>
            )}

            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSkus.map((sku) => {
                const previousPrice = executedPriceMap[sku.sku_code];
                const wasRepriced =
                  previousPrice && Number(previousPrice) !== Number(sku.selling_price);
                return (
                  <BentoCard
                    key={sku.id}
                    className="p-5 flex flex-col justify-between gap-4 group"
                  >
                    <div className="flex flex-col gap-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-11 h-11 rounded-[12px] bg-light-surface-container-low flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
                            {sku.is_deadstock ? (
                              <Package className="w-5 h-5 text-amber-warn" aria-hidden="true" />
                            ) : isRetail ? (
                              <ShoppingBag className="w-5 h-5 text-royal-blue" aria-hidden="true" />
                            ) : (
                              <UtensilsCrossed className="w-5 h-5 text-royal-blue" aria-hidden="true" />
                            )}
                          </div>
                          <div>
                            <span className="font-mono text-[11px] text-light-outline block">
                              {sku.sku_code}
                            </span>
                            <h3 className="text-sm font-bold text-midnight-navy">
                              {sku.name}
                            </h3>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => openEditMenu(sku)}
                          aria-label={`Edit menu ${sku.name}`}
                          className="w-8 h-8 rounded-full bg-light-surface-container-low hover:bg-sky-ambient text-light-on-surface-variant hover:text-royal-blue flex items-center justify-center transition-colors cursor-pointer shrink-0"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {(sku.is_bundled || wasRepriced) && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-bg text-emerald-text text-[10.5px] font-semibold">
                            {sku.is_bundled ? 'Auto-Bundle' : 'Updated by babari'}
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold tabular-nums ${
                            sku.stock === 0
                              ? 'bg-coral-bg text-coral-text'
                              : sku.stock <= 5
                                ? 'bg-amber-bg text-amber-text'
                                : 'bg-light-surface-container-low text-light-on-surface-variant'
                          }`}
                        >
                          Stok: {sku.stock} pcs
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold tabular-nums ${
                            sku.is_low_margin
                              ? 'bg-coral-bg text-coral-text'
                              : 'bg-sky-ambient/60 text-royal-blue'
                          }`}
                        >
                          Margin {sku.margin_pct.toFixed(1)}%
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-light-outline-variant/60 flex items-center justify-between gap-2">
                      <div>
                        <div className="flex items-baseline gap-2">
                          <span className="text-base font-bold text-midnight-navy tabular-nums">
                            {formatIDR(sku.selling_price)}
                          </span>
                          {wasRepriced && (
                            <span className="text-[11px] text-light-outline line-through tabular-nums">
                              {formatIDR(previousPrice)}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-light-outline tabular-nums">
                          HPP: {formatIDR(sku.hpp)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openEditMenu(sku)}
                        className="px-3 py-1.5 rounded-full bg-light-surface-container-low hover:bg-light-surface-container text-xs font-semibold text-midnight-navy cursor-pointer"
                      >
                        Edit {bizMeta.itemNoun}
                      </button>
                    </div>
                  </BentoCard>
                );
              })}
            </section>
          </div>
        )}

        {/* TAB 2: Kasir & Pembayaran (POS) */}
        {activeTab === 'pos' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Quick Menu Grid (7 cols) — Approved Bundles pinned at top */}
            <div className="lg:col-span-7 flex flex-col gap-3">
              {posSortedSkus.some((s) =>
                String(s.sku_code || '').toUpperCase().startsWith('BND-')
              ) && (
                <div className="rounded-[16px] bg-[#12151C] text-white px-4 py-3 flex items-center justify-between gap-2 text-xs shadow-sm">
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                    Paket Bundling dari Saran AI aktif &amp; siap ditransaksikan di kasir
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-[10px] font-bold text-emerald-200 shrink-0">
                    AUTO-SYNC
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {posSortedSkus.map((sku) => {
                  const inCart = cart.find((c) => c.sku.id === sku.id);
                  const outOfStock = sku.stock <= 0;
                  const isBundleSku = String(sku.sku_code || '')
                    .toUpperCase()
                    .startsWith('BND-');
                  return (
                    <button
                      key={sku.id}
                      type="button"
                      disabled={outOfStock}
                      onClick={() => addToCart(sku)}
                      className={`text-left rounded-[18px] p-4 flex flex-col justify-between gap-2.5 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        isBundleSku
                          ? 'sm:col-span-2 bg-gradient-to-br from-[#141925] to-[#1E2638] text-white border border-[#D4AF37]/45 shadow-md hover:border-[#E5C158]'
                          : 'babari-bento'
                      } ${
                        inCart
                          ? isBundleSku
                            ? 'ring-2 ring-[#E5C158]/70'
                            : 'ring-2 ring-royal-blue/40 border-royal-blue/50'
                          : isBundleSku
                            ? ''
                            : 'hover:border-royal-blue/35'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 mb-0.5">
                            <span
                              className={`font-mono text-[10.5px] ${
                                isBundleSku ? 'text-white/60' : 'text-light-outline'
                              }`}
                            >
                              {sku.sku_code}
                            </span>
                            {isBundleSku && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E5C158] text-[#0A0C10] text-[9.5px] font-bold">
                                <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                                PAKET BUNDLING AI
                              </span>
                            )}
                          </div>
                          <span
                            className={`text-sm font-bold block ${
                              isBundleSku ? 'text-white' : 'text-midnight-navy'
                            }`}
                          >
                            {sku.name}
                          </span>
                        </div>
                        {inCart && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums shrink-0 ${
                              isBundleSku
                                ? 'bg-white text-[#12151C]'
                                : 'bg-royal-blue text-white'
                            }`}
                          >
                            {inCart.quantity}x
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span
                          className={`font-bold tabular-nums ${
                            isBundleSku ? 'text-white text-sm' : 'text-midnight-navy'
                          }`}
                        >
                          {formatIDR(sku.selling_price)}
                        </span>
                        <span
                          className={`font-medium tabular-nums ${
                            outOfStock
                              ? 'text-coral-text'
                              : isBundleSku
                                ? 'text-white/75'
                                : 'text-light-on-surface-variant'
                          }`}
                        >
                          {outOfStock
                            ? 'Stok Habis'
                            : isBundleSku
                              ? `Tersedia ${sku.stock} paket`
                              : `Sisa ${sku.stock}`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sticky Checkout Cart Panel (5 cols) */}
            <BentoCard
              interactive={false}
              className="lg:col-span-5 lg:sticky lg:top-5 p-5 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-3">
                <h2 className="text-base font-bold text-midnight-navy flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-royal-blue" aria-hidden="true" />
                  <span>Keranjang Kasir</span>
                </h2>
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCart([])}
                    className="text-xs font-semibold text-coral-text hover:underline cursor-pointer"
                  >
                    Kosongkan
                  </button>
                )}
              </div>

              {cart.length === 0 ? (
                <div className="py-8 text-center text-xs text-light-outline">
                  Klik menu di sebelah kiri untuk menambahkan ke pesanan.
                </div>
              ) : (
                <div className="flex flex-col gap-2.5 max-h-60 overflow-y-auto pr-1">
                  {cart.map((entry) => (
                    <div
                      key={entry.sku.id}
                      className="flex items-center justify-between gap-2 rounded-[12px] bg-light-surface-container-low p-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-midnight-navy truncate">
                          {entry.sku.name}
                        </div>
                        <div className="text-[11px] text-light-outline tabular-nums">
                          {formatIDR(entry.sku.selling_price)} × {entry.quantity} ={' '}
                          <strong className="text-midnight-navy">
                            {formatIDR(entry.sku.selling_price * entry.quantity)}
                          </strong>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => adjustCartQty(entry.sku.id, -1)}
                          aria-label={`Kurangi ${entry.sku.name}`}
                          className="w-7 h-7 rounded-full bg-white border border-light-outline-variant flex items-center justify-center cursor-pointer"
                        >
                          {entry.quantity === 1 ? (
                            <Trash2 className="w-3 h-3 text-coral-text" aria-hidden="true" />
                          ) : (
                            <Minus className="w-3 h-3" aria-hidden="true" />
                          )}
                        </button>
                        <span className="w-6 text-center text-xs font-bold tabular-nums">
                          {entry.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustCartQty(entry.sku.id, 1)}
                          aria-label={`Tambah ${entry.sku.name}`}
                          className="w-7 h-7 rounded-full bg-white border border-light-outline-variant flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Checkout Details */}
              <div className="flex flex-col gap-3 pt-2 border-t border-light-outline-variant">
                <input
                  type="text"
                  placeholder="Nama pelanggan (opsional)"
                  aria-label="Nama pelanggan"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="rounded-[10px] border border-light-outline-variant bg-white px-3.5 py-2 text-xs"
                />

                <div>
                  <span className="block text-[11px] font-semibold text-light-on-surface-variant mb-1.5">
                    Metode Pembayaran
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {PAYMENT_METHODS.map((pm) => (
                      <button
                        key={pm}
                        type="button"
                        onClick={() => setPaymentMethod(pm)}
                        className={`py-2 rounded-[10px] text-xs font-semibold border transition-colors cursor-pointer ${
                          paymentMethod === pm
                            ? 'bg-slate-ink text-white border-slate-ink'
                            : 'bg-white border-light-outline-variant text-midnight-navy hover:border-royal-blue'
                        }`}
                      >
                        {pm}
                      </button>
                    ))}
                  </div>
                </div>

                {paymentMethod === 'TUNAI' && (
                  <div className="rounded-[12px] bg-[#F3F4F6] border border-[#E6E8EC] p-3 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="pos-cash-in" className="text-[11px] font-semibold text-[#12151C]">
                        Uang Diterima
                      </label>
                      {cartTotal > 0 && (
                        <div className="flex items-center gap-1">
                          {[cartTotal, 50000, 100000].map((preset, i) => (
                            <button
                              key={`${preset}-${i}`}
                              type="button"
                              onClick={() => setCashReceived(String(preset))}
                              className="px-2 py-0.5 rounded-full bg-white border border-[#D8DCE2] text-[10px] font-semibold text-[#374151] hover:bg-[#ECEFF3] cursor-pointer tabular-nums"
                            >
                              {i === 0 ? 'Pas' : `${preset / 1000}rb`}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <input
                      id="pos-cash-in"
                      type="number"
                      min="0"
                      placeholder="Masukkan nominal tunai (opsional)"
                      value={cashReceived}
                      onChange={(e) => setCashReceived(e.target.value)}
                      className="rounded-[10px] border border-[#D8DCE2] bg-white px-3 py-1.5 text-xs tabular-nums"
                    />
                    {cashChange !== null && (
                      <div className="flex items-center justify-between text-xs pt-0.5">
                        <span className="text-[#525866]">Kembalian</span>
                        <span
                          className={`font-bold tabular-nums ${
                            cashChange < 0 ? 'text-coral-text' : 'text-emerald-text'
                          }`}
                        >
                          {cashChange < 0
                            ? `Kurang ${formatIDR(Math.abs(cashChange))}`
                            : formatIDR(cashChange)}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {paymentMethod === 'QRIS' && (
                  <div className="rounded-[12px] bg-[#F3F4F6] border border-[#E6E8EC] px-3 py-2 flex items-center gap-2 text-[11px] text-[#374151]">
                    <QrCode className="w-4 h-4 shrink-0 text-[#12151C]" aria-hidden="true" />
                    <span>
                      Kode {effectiveQrisUrl ? 'QRIS toko' : 'QRIS preview'} muncul setelah klik tombol bayar.
                    </span>
                  </div>
                )}

                <input
                  type="text"
                  placeholder={bizMeta.notesPlaceholder}
                  aria-label="Catatan transaksi"
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  className="rounded-[10px] border border-light-outline-variant bg-white px-3.5 py-2 text-xs"
                />

                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs font-semibold text-light-on-surface-variant">
                    Total Bayar ({cartItemCount} item)
                  </span>
                  <span className="text-xl font-bold text-midnight-navy tabular-nums">
                    {formatIDR(cartTotal)}
                  </span>
                </div>

                <TactileButton
                  variant={paymentMethod === 'TUNAI' ? 'approve' : 'primary'}
                  onClick={handleCheckout}
                  disabled={cart.length === 0 || submittingOrder}
                  className="w-full py-3 text-sm"
                >
                  {submittingOrder ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : paymentMethod === 'QRIS' ? (
                    <QrCode className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {submittingOrder
                      ? 'Memproses...'
                      : paymentMethod === 'QRIS'
                        ? 'Tampilkan QRIS & Bayar'
                        : 'Bayar Sekarang'}
                  </span>
                </TactileButton>
              </div>
            </BentoCard>
          </div>
        )}

        {/* TAB 3: Riwayat Transaksi (Retail) OR Antrean Dapur (F&B) */}
        {activeTab === 'kitchen' && (
          <div className="flex flex-col gap-4">
            {orders.length === 0 ? (
              <BentoCard
                interactive={false}
                className="p-10 text-center flex flex-col items-center gap-3"
              >
                {isRetail ? (
                  <ReceiptText className="w-10 h-10 text-royal-blue" aria-hidden="true" />
                ) : (
                  <ChefHat className="w-10 h-10 text-royal-blue" aria-hidden="true" />
                )}
                <h2 className="text-base font-bold text-midnight-navy">
                  {isRetail ? 'Belum Ada Transaksi Hari Ini' : 'Antrean Dapur Kosong'}
                </h2>
                <p className="text-xs text-light-on-surface-variant">
                  {isRetail
                    ? 'Transaksi dari tab Kasir & Pembayaran akan otomatis tercatat di sini lengkap dengan struk digital.'
                    : 'Pesanan yang dibayar melalui tab Kasir & Pembayaran akan otomatis muncul di sini.'}
                </p>
                <TactileButton
                  onClick={() => setActiveTab('pos')}
                  className="px-5 py-2 text-xs"
                >
                  Buka Kasir
                </TactileButton>
              </BentoCard>
            ) : (
              <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {orders.map((order) => {
                  const isPaid = (order.payment_status || 'LUNAS') === 'LUNAS';
                  const isWaiting = order.status === 'MENUNGGU';
                  const isCooking = order.status === 'DIMASAK';
                  const isReady = order.status === 'SIAP';
                  const busy = updatingOrderId === order.id;

                  return (
                    <BentoCard
                      key={order.id}
                      interactive={false}
                      className={`p-5 flex flex-col justify-between gap-4 border-2 ${
                        isRetail
                          ? isPaid
                            ? 'border-emerald-safe/45'
                            : 'border-amber-warn/50'
                          : isWaiting
                            ? 'border-amber-warn/50'
                            : isCooking
                              ? 'border-royal-blue/50'
                              : 'border-emerald-safe/45'
                      }`}
                    >
                      <div className="flex flex-col gap-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-mono text-xs font-bold text-midnight-navy block">
                              {order.order_code}
                            </span>
                            <span className="text-sm font-semibold text-midnight-navy">
                              {order.customer_name}
                            </span>
                            <span className="block text-[11px] text-light-outline">
                              {formatDateTimeID(order.created_at)} • {order.payment_method}
                            </span>
                            <span
                              className={`mt-1 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                isPaid
                                  ? 'bg-emerald-bg text-emerald-text'
                                  : 'bg-amber-bg text-amber-text border border-amber-warn/30'
                              }`}
                            >
                              {isPaid ? 'LUNAS' : 'MENUNGGU BAYAR'}
                            </span>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                              isRetail
                                ? isPaid
                                  ? 'bg-emerald-bg text-emerald-text'
                                  : 'bg-amber-bg text-amber-text'
                                : isWaiting
                                  ? 'bg-amber-bg text-amber-text'
                                  : isCooking
                                    ? 'bg-sky-ambient text-royal-blue'
                                    : 'bg-emerald-bg text-emerald-text'
                            }`}
                          >
                            {isRetail ? (
                              isPaid ? (
                                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                              ) : (
                                <Clock className="w-3 h-3" aria-hidden="true" />
                              )
                            ) : isWaiting ? (
                              <Clock className="w-3 h-3" aria-hidden="true" />
                            ) : isCooking ? (
                              <Flame className="w-3 h-3" aria-hidden="true" />
                            ) : (
                              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            )}
                            {isRetail ? (isPaid ? 'SELESAI' : 'MENUNGGU') : order.status}
                          </span>
                        </div>

                        <ul className="divide-y divide-light-outline-variant/60 rounded-[12px] bg-light-surface-container-low/80 px-3 py-1 text-xs">
                          {(order.items || []).map((item) => (
                            <li
                              key={item.id}
                              className="py-2 flex items-center justify-between gap-2"
                            >
                              <span className="font-medium text-midnight-navy">
                                {item.quantity}x {item.sku_name}
                              </span>
                              <span className="text-light-on-surface-variant tabular-nums">
                                {formatIDR(item.subtotal)}
                              </span>
                            </li>
                          ))}
                        </ul>

                        {order.notes && (
                          <p className="text-[11px] italic text-amber-text bg-amber-bg/50 rounded-[8px] px-3 py-1.5">
                            Catatan: {order.notes}
                          </p>
                        )}
                      </div>

                      <div className="pt-2 border-t border-light-outline-variant/70 flex flex-col gap-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-light-outline">Total</span>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-midnight-navy tabular-nums">
                              {formatIDR(order.total_amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() => setReceiptOrder(order)}
                              title="Lihat struk digital"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F3F4F6] hover:bg-[#E5E8EC] border border-[#DDE1E7] text-[10.5px] font-semibold text-[#12151C] cursor-pointer"
                            >
                              <ReceiptText className="w-3 h-3" aria-hidden="true" />
                              Struk
                            </button>
                          </div>
                        </div>

                        {!isPaid && (
                          <button
                            type="button"
                            onClick={() => setQrisOrder(order)}
                            className="w-full py-2 rounded-full bg-amber-bg hover:bg-amber-bg/80 border border-amber-warn/40 text-amber-text text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Buka {order.payment_method} / Konfirmasi Bayar</span>
                          </button>
                        )}

                        {isRetail ? (
                          <button
                            type="button"
                            onClick={() => setReceiptOrder(order)}
                            className="w-full py-2.5 rounded-full bg-[#12151C] hover:bg-[#1F2937] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <ReceiptText className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Lihat / Cetak Struk</span>
                          </button>
                        ) : (
                          <>
                            {isWaiting && (
                              <TactileButton
                                variant="primary"
                                disabled={busy}
                                onClick={() => handleOrderStatus(order.id, 'DIMASAK')}
                                className="w-full py-2.5 text-xs"
                              >
                                <Flame className="w-3.5 h-3.5 text-cyan-glow" aria-hidden="true" />
                                <span>{busy ? 'Memperbarui...' : 'Mulai Masak'}</span>
                              </TactileButton>
                            )}
                            {isCooking && (
                              <TactileButton
                                variant="approve"
                                disabled={busy}
                                onClick={() => handleOrderStatus(order.id, 'SIAP')}
                                className="w-full py-2.5 text-xs"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{busy ? 'Memperbarui...' : 'Tandai Siap'}</span>
                              </TactileButton>
                            )}
                            {isReady && (
                              <div className="w-full py-2 rounded-full bg-emerald-bg text-emerald-text text-center text-xs font-semibold">
                                Siap Disajikan ✓
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </BentoCard>
                  );
                })}
              </section>
            )}
          </div>
        )}
      </div>

      {/* Add / Edit Item Modal */}
      <ModalDialog
        open={menuModalOpen}
        onClose={() => setMenuModalOpen(false)}
        titleId={menuModalTitleId}
        title={
          menuForm.id
            ? `Edit ${bizMeta.itemNoun} & Stok`
            : `Tambah ${bizMeta.itemNoun} Baru`
        }
        subtitle="Perubahan langsung tersimpan ke database SQLite dan tersinkron ke Kasir & Audit Margin."
      >
        <form onSubmit={handleSaveMenu} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="flex flex-col gap-1">
            <label htmlFor="m-code" className="text-xs font-semibold text-midnight-navy">
              Kode SKU *
            </label>
            <input
              id="m-code"
              type="text"
              required
              placeholder="RSL-01"
              value={menuForm.sku_code}
              onChange={(e) => setMenuForm((p) => ({ ...p, sku_code: e.target.value }))}
              className="rounded-[10px] border border-light-outline-variant bg-white px-3 py-2 text-sm font-mono uppercase"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="m-name" className="text-xs font-semibold text-midnight-navy">
              Nama Menu *
            </label>
            <input
              id="m-name"
              type="text"
              required
              placeholder="Risoles Mayo (Pack 4 pcs)"
              value={menuForm.name}
              onChange={(e) => setMenuForm((p) => ({ ...p, name: e.target.value }))}
              className="rounded-[10px] border border-light-outline-variant bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="m-hpp" className="text-xs font-semibold text-midnight-navy">
              HPP Modal (Rp) *
            </label>
            <input
              id="m-hpp"
              type="number"
              min="1"
              required
              value={menuForm.hpp}
              onChange={(e) => setMenuForm((p) => ({ ...p, hpp: e.target.value }))}
              className="rounded-[10px] border border-light-outline-variant bg-white px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="m-price" className="text-xs font-semibold text-midnight-navy">
              Harga Jual (Rp) *
            </label>
            <input
              id="m-price"
              type="number"
              min="1"
              required
              value={menuForm.selling_price}
              onChange={(e) => setMenuForm((p) => ({ ...p, selling_price: e.target.value }))}
              className="rounded-[10px] border border-light-outline-variant bg-white px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="m-admin" className="text-xs font-semibold text-midnight-navy">
              Biaya Admin (%)
            </label>
            <input
              id="m-admin"
              type="number"
              min="0"
              max="95"
              step="0.5"
              value={menuForm.admin_fee_pct}
              onChange={(e) => setMenuForm((p) => ({ ...p, admin_fee_pct: e.target.value }))}
              className="rounded-[10px] border border-light-outline-variant bg-white px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="m-stock" className="text-xs font-semibold text-midnight-navy">
              Stok (pcs) *
            </label>
            <input
              id="m-stock"
              type="number"
              min="0"
              required
              value={menuForm.stock}
              onChange={(e) => setMenuForm((p) => ({ ...p, stock: e.target.value }))}
              className="rounded-[10px] border border-light-outline-variant bg-white px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="m-days" className="text-xs font-semibold text-midnight-navy">
              Hari Belum Terjual
            </label>
            <input
              id="m-days"
              type="number"
              min="0"
              value={menuForm.days_unsold}
              onChange={(e) => setMenuForm((p) => ({ ...p, days_unsold: e.target.value }))}
              className="rounded-[10px] border border-light-outline-variant bg-white px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="m-sup" className="text-xs font-semibold text-midnight-navy">
              Supplier
            </label>
            <input
              id="m-sup"
              type="text"
              placeholder="Nama supplier"
              value={menuForm.supplier_name}
              onChange={(e) => setMenuForm((p) => ({ ...p, supplier_name: e.target.value }))}
              className="rounded-[10px] border border-light-outline-variant bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <TactileButton
              variant="secondary"
              onClick={() => setMenuModalOpen(false)}
              className="px-5 py-2 text-xs"
            >
              Batal
            </TactileButton>
            <TactileButton
              type="submit"
              disabled={savingMenu}
              className="px-6 py-2 text-xs"
            >
              {savingMenu && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              <span>{menuForm.id ? 'Simpan Perubahan' : 'Simpan Menu'}</span>
            </TactileButton>
          </div>
        </form>
      </ModalDialog>

      <QrisPaymentModal
        open={Boolean(qrisOrder)}
        onClose={() => setQrisOrder(null)}
        order={qrisOrder}
        storeName={storeName}
        qrisImageUrl={effectiveQrisUrl}
        onQrisUpdated={async (url) => {
          setMerchantQrisUrl(url);
          await refreshMe();
        }}
        onPaymentConfirmed={async (paidOrder) => {
          setQrisOrder(null);
          setReceiptOrder(paidOrder);
          await loadStorefront();
          setActiveTab('kitchen');
        }}
      />

      <ReceiptModal
        open={Boolean(receiptOrder)}
        onClose={() => setReceiptOrder(null)}
        order={receiptOrder}
        storeName={storeName}
      />
    </AppShell>
  );
}
