import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  Lock,
  Minus,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Send,
  SlidersHorizontal,
  Webhook,
  Zap,
} from 'lucide-react';
import { useOrderContext } from '../context/OrderContext';
import { formatCeilingMinutes, formatDurationHuman, formatRupiah } from '../utils/formatters';
import { formatTablePad } from '../utils/portalRouting';
import {
  calculateQueueWaitSeconds,
  calculateStationBreakdown,
  STATION_LABELS,
} from '../utils/waitTimeEngine';
import { MENU_CATEGORIES } from '../data/initialMenuData';
import type { EsbOrderInputItem, MenuCategory } from '../types';
import { QrCodeSvg } from './QrCodeSvg';

const ADMIN_PIN = '1234';
const ADMIN_SESSION_KEY = 'lib_admin_unlocked_v1';
const TABLE_NUMBERS = Array.from({ length: 15 }, (_, i) => i + 1);

type AdminTab = 'ESB_POS' | 'MENU_MGMT' | 'QR_TABLES';

const SAMPLE_WEBHOOK_JSON = `{
  "order_id": "ESB-109",
  "table_number": 7,
  "notes": "Kuah dipisah, pedas level 2",
  "items": [
    { "menuId": "lib-broth-curry", "quantity": 2 },
    { "menuId": "lib-small-karaage", "quantity": 1 }
  ]
}`;

export function AdminPanel() {
  const {
    menuItems,
    orders,
    esbConfig,
    updateEsbConfig,
    updateMenuItem,
    createManualEsbOrder,
    ingestEsbWebhookPayload,
    simulateEsbWebhookOrder,
    resetDemoState,
    kitchenPulse,
    pushToast,
    nowMs,
  } = useOrderContext();

  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [activeTab, setActiveTab] = useState<AdminTab>('ESB_POS');

  // Manual ESB Order Form State
  const [manualOrderId, setManualOrderId] = useState('');
  const [manualTable, setManualTable] = useState(5);
  const [manualNotes, setManualNotes] = useState('');
  const [pickerSearch, setPickerSearch] = useState('');
  const [draftItems, setDraftItems] = useState<Record<string, EsbOrderInputItem>>({});

  // Webhook Tester State
  const [webhookJson, setWebhookJson] = useState(SAMPLE_WEBHOOK_JSON);
  const [webhookError, setWebhookError] = useState('');

  // Menu Management State
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'ALL' | MenuCategory>('ALL');

  // QR Generator State
  const [selectedQrTable, setSelectedQrTable] = useState(5);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const handleUnlock = (e: FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === ADMIN_PIN) {
      setIsUnlocked(true);
      setPinError('');
      setPinInput('');
      try {
        sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
      } catch {
        // ignore
      }
    } else {
      setPinError('PIN salah. Gunakan PIN kasir/admin standar (1234).');
    }
  };

  const handleLock = () => {
    setIsUnlocked(false);
    try {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // ignore
    }
  };

  const filteredPickerMenu = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return menuItems.filter((m) => {
      if (!m.available) return false;
      return (
        q === '' ||
        m.name.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
      );
    });
  }, [menuItems, pickerSearch]);

  const draftEntries = useMemo(() => Object.entries(draftItems), [draftItems]);

  const draftPreview = useMemo(() => {
    const mapped = draftEntries
      .map(([, entry]) => {
        const menu = menuItems.find((m) => m.id === entry.menuId);
        if (!menu) return null;
        return {
          station: menu.station,
          unitSeconds: menu.prep_time_seconds,
          quantity: entry.quantity,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const { tOrderSeconds } = calculateStationBreakdown(mapped);
    const { tQueueSeconds } = calculateQueueWaitSeconds(orders, nowMs);
    const totalSec = tOrderSeconds > 0 ? tOrderSeconds + tQueueSeconds : 0;
    return { tOrderSeconds, tQueueSeconds, totalSec };
  }, [draftEntries, menuItems, orders, nowMs]);

  const adjustDraftQty = (menuId: string, delta: number, variantLabel?: string) => {
    const key = variantLabel ? `${menuId}::${variantLabel}` : menuId;
    setDraftItems((prev) => {
      const current = prev[key]?.quantity ?? 0;
      const next = current + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      }
      return {
        ...prev,
        [key]: { menuId, quantity: next, variantLabel },
      };
    });
  };

  const handleCreateManualOrder = (e: FormEvent) => {
    e.preventDefault();
    const created = createManualEsbOrder({
      orderId: manualOrderId.trim() || undefined,
      tableNumber: manualTable,
      notes: manualNotes,
      items: Object.values(draftItems),
      source: 'ESB_CASHIER',
    });
    if (created) {
      setManualOrderId('');
      setManualNotes('');
      setDraftItems({});
    }
  };

  const handleTestWebhookJson = () => {
    const res = ingestEsbWebhookPayload(webhookJson);
    if (!res.ok) {
      setWebhookError(res.error ?? 'Gagal memproses JSON webhook.');
    } else {
      setWebhookError('');
    }
  };

  const filteredMenu = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menuItems.filter((m) => {
      const matchCat = catFilter === 'ALL' || m.category === catFilter;
      const matchQ =
        q === '' ||
        m.name.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q) ||
        (m.japaneseName?.toLowerCase().includes(q) ?? false);
      return matchCat && matchQ;
    });
  }, [menuItems, search, catFilter]);

  const availableCount = menuItems.filter((m) => m.available).length;

  const baseOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://lib-purwokerto.app';
  const selectedTableUrl = `${baseOrigin}/?meja=${formatTablePad(selectedQrTable)}`;

  const handleCopyTableUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      pushToast(`Link ${url} disalin ke clipboard.`, 'success');
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      pushToast(`Link meja: ${url}`, 'neutral');
    }
  };

  // PIN Lock Gate
  if (!isUnlocked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F2EA] px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border-2 border-[#0B2E78] bg-[#FAF7F0] p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#0B2E78]/30 bg-[#F5F2EA] text-[#0B2E78]">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="mt-4 text-center text-xs font-bold uppercase tracking-widest text-[#A84A28]">
            Portal Kasir &amp; Admin · L.I.B Purwokerto
          </p>
          <h1 className="font-condensed mt-1 text-center text-3xl font-extrabold uppercase text-[#0B2E78]">
            Masukkan PIN Admin.
          </h1>
          <p className="mt-2 text-center text-xs text-[#3A2618]/80">
            Area operasional internal untuk input order ESB, pengaturan stok menu, dan cetak QR meja
            (PIN default: <span className="font-mono font-bold text-[#0B2E78]">1234</span>).
          </p>

          <form onSubmit={handleUnlock} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-pin-input" className="sr-only">
                PIN Akses Admin
              </label>
              <div className="relative">
                <KeyRound
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0B2E78]/60"
                  aria-hidden="true"
                />
                <input
                  id="admin-pin-input"
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Masukkan 4 digit PIN..."
                  className="h-12 w-full rounded-lg border-2 border-[#0B2E78]/30 bg-[#F5F2EA] pl-10 pr-4 text-center font-mono text-lg font-bold tracking-[0.35em] text-[#0B2E78] placeholder:tracking-normal placeholder:text-sm placeholder:font-normal focus:border-[#0B2E78] focus:outline-none"
                />
              </div>
              {pinError && (
                <p role="alert" className="mt-2 text-xs font-semibold text-[#C8232C]">
                  {pinError}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="flex h-11 w-full items-center justify-center rounded-lg bg-[#0B2E78] text-sm font-semibold text-[#FAF7F0] transition-colors hover:bg-[#082259] cursor-pointer"
            >
              Buka Portal Admin
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F2EA] text-[#1C1B1A]">
      {/* Dedicated Admin Header */}
      <header className="sticky top-0 z-30 border-b-2 border-[#0B2E78] bg-[#FAF7F0] px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-baseline gap-3">
            <span className="font-condensed text-2xl font-extrabold tracking-tight text-[#0B2E78]">
              L.I.B.
            </span>
            <h1 className="font-condensed text-xl sm:text-2xl font-extrabold uppercase text-[#0B2E78]">
              Portal Admin &amp; Kasir ESB
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={resetDemoState}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#0B2E78]/30 bg-[#F5F2EA] px-3 text-xs font-semibold text-[#0B2E78] hover:border-[#0B2E78] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Demo</span>
            </button>

            <button
              type="button"
              onClick={handleLock}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#C8232C]/40 bg-[#FAF7F0] px-3 text-xs font-semibold text-[#C8232C] hover:bg-[#C8232C]/10 cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kunci Panel</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Summary Metrics */}
        <div className="grid grid-cols-2 divide-y divide-[#0B2E78]/15 rounded-xl border border-[#0B2E78]/25 bg-[#FAF7F0] sm:grid-cols-4 sm:divide-y-0 sm:divide-x">
          <div className="px-5 py-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#3A2618]/70">
              Antrean Aktif Dapur
            </p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#0B2E78]">
              {kitchenPulse.activeOrderCount} pesanan
            </p>
          </div>
          <div className="px-5 py-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#3A2618]/70">
              Estimasi Antrean
            </p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#C8232C]">
              {formatDurationHuman(kitchenPulse.tQueueSeconds)}
            </p>
          </div>
          <div className="px-5 py-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#3A2618]/70">
              Menu Tersedia
            </p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#0B2E78]">
              {availableCount} / {menuItems.length}
            </p>
          </div>
          <div className="px-5 py-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#3A2618]/70">
              Total Order Sesi
            </p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#0B2E78]">
              {orders.length} order
            </p>
          </div>
        </div>

        {/* Admin Section Tabs */}
        <div
          role="tablist"
          aria-label="Menu Admin"
          className="mt-6 flex flex-wrap items-center gap-2 rounded-xl border border-[#0B2E78]/25 bg-[#FAF7F0] p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ESB_POS'}
            onClick={() => setActiveTab('ESB_POS')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === 'ESB_POS'
                ? 'bg-[#0B2E78] text-[#FAF7F0]'
                : 'text-[#3A2618]/80 hover:bg-[#F5F2EA] hover:text-[#0B2E78]'
            }`}
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>Input &amp; Sync Order ESB</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'MENU_MGMT'}
            onClick={() => setActiveTab('MENU_MGMT')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === 'MENU_MGMT'
                ? 'bg-[#0B2E78] text-[#FAF7F0]'
                : 'text-[#3A2618]/80 hover:bg-[#F5F2EA] hover:text-[#0B2E78]'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>Stok Menu &amp; Prep Time</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'QR_TABLES'}
            onClick={() => setActiveTab('QR_TABLES')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === 'QR_TABLES'
                ? 'bg-[#0B2E78] text-[#FAF7F0]'
                : 'text-[#3A2618]/80 hover:bg-[#F5F2EA] hover:text-[#0B2E78]'
            }`}
          >
            <QrCode className="h-4 w-4" aria-hidden="true" />
            <span>Generator QR Meja (01–15)</span>
          </button>
        </div>

        {/* TAB 1: ESB Order Entry & Webhook Sync */}
        {activeTab === 'ESB_POS' && (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Manual ESB Cashier Form */}
            <form
              onSubmit={handleCreateManualOrder}
              className="lg:col-span-7 flex flex-col justify-between rounded-xl border border-[#0B2E78]/25 bg-[#FAF7F0] p-5 sm:p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-2 border-b border-[#0B2E78]/15 pb-3">
                  <div>
                    <h2 className="font-condensed text-2xl font-extrabold uppercase text-[#0B2E78]">
                      Input Order dari Kasir ESB
                    </h2>
                    <p className="text-xs text-[#3A2618]/80">
                      Masukkan pesanan manual untuk langsung tampil di KDS Dapur, Layar TV, &amp; Pelanggan.
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="esb-order-id-input"
                      className="block text-xs font-bold uppercase tracking-wider text-[#0B2E78]"
                    >
                      No. Order ESB (Opsional)
                    </label>
                    <input
                      id="esb-order-id-input"
                      type="text"
                      value={manualOrderId}
                      onChange={(e) => setManualOrderId(e.target.value)}
                      placeholder="Otomatis (mis. ESB-104)"
                      className="mt-1.5 h-10 w-full rounded-lg border border-[#0B2E78]/30 bg-[#F5F2EA] px-3 font-mono text-sm text-[#0B2E78] focus:border-[#0B2E78] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="esb-table-select"
                      className="block text-xs font-bold uppercase tracking-wider text-[#0B2E78]"
                    >
                      Nomor Meja
                    </label>
                    <select
                      id="esb-table-select"
                      value={manualTable}
                      onChange={(e) => setManualTable(Number(e.target.value))}
                      className="mt-1.5 h-10 w-full rounded-lg border border-[#0B2E78]/30 bg-[#F5F2EA] px-3 text-sm font-semibold text-[#0B2E78] focus:border-[#0B2E78] focus:outline-none"
                    >
                      {TABLE_NUMBERS.map((n) => (
                        <option key={n} value={n}>
                          Meja {formatTablePad(n)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="esb-notes-input"
                      className="block text-xs font-bold uppercase tracking-wider text-[#0B2E78]"
                    >
                      Catatan Dapur
                    </label>
                    <input
                      id="esb-notes-input"
                      type="text"
                      value={manualNotes}
                      onChange={(e) => setManualNotes(e.target.value)}
                      placeholder="Mis. Pedas level 2..."
                      className="mt-1.5 h-10 w-full rounded-lg border border-[#0B2E78]/30 bg-[#F5F2EA] px-3 text-sm text-[#1C1B1A] focus:border-[#0B2E78] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Menu Picker */}
                <div className="mt-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#0B2E78]">
                      Pilih Item Menu ({draftEntries.reduce((s, [, v]) => s + v.quantity, 0)} dipilih)
                    </span>
                    <div className="relative w-56">
                      <Search
                        className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#0B2E78]/60"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={pickerSearch}
                        onChange={(e) => setPickerSearch(e.target.value)}
                        placeholder="Cari menu..."
                        className="h-8 w-full rounded-md border border-[#0B2E78]/25 bg-[#F5F2EA] pl-8 pr-2 text-xs text-[#1C1B1A] focus:border-[#0B2E78] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="mt-2.5 max-h-64 divide-y divide-[#0B2E78]/10 overflow-y-auto rounded-lg border border-[#0B2E78]/20 bg-[#F5F2EA]">
                    {filteredPickerMenu.map((item) => {
                      const defaultVariant = item.variants?.[0]?.label;
                      const key = defaultVariant ? `${item.id}::${defaultVariant}` : item.id;
                      const qty = draftItems[key]?.quantity ?? 0;

                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#0B2E78]">
                              {item.name}
                              {defaultVariant && (
                                <span className="ml-1.5 text-xs font-normal text-[#A84A28]">
                                  ({defaultVariant})
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-[#3A2618]/75">
                              {item.category} ·{' '}
                              <span className="font-mono">{formatRupiah(item.price)}</span> ·{' '}
                              {formatDurationHuman(item.prep_time_seconds)}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => adjustDraftQty(item.id, -1, defaultVariant)}
                              aria-label={`Kurangi ${item.name}`}
                              className="flex h-7 w-7 items-center justify-center rounded border border-[#0B2E78]/25 bg-[#FAF7F0] text-[#0B2E78] hover:bg-[#0B2E78]/10 cursor-pointer"
                            >
                              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <span className="w-6 text-center font-mono text-xs font-bold tabular-nums text-[#0B2E78]">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => adjustDraftQty(item.id, 1, defaultVariant)}
                              aria-label={`Tambah ${item.name}`}
                              className="flex h-7 w-7 items-center justify-center rounded border border-[#0B2E78] bg-[#0B2E78] text-[#FAF7F0] hover:bg-[#C8232C] hover:border-[#C8232C] cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Submit + Live Wait Estimation Preview */}
              <div className="mt-5 flex flex-col gap-3 border-t border-[#0B2E78]/15 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-xs text-[#3A2618]/85">
                  <p className="font-semibold text-[#0B2E78]">
                    Estimasi Masak + Antrean:{' '}
                    <span className="font-mono text-[#C8232C]">
                      {draftPreview.totalSec > 0
                        ? `~${formatCeilingMinutes(draftPreview.totalSec)} menit (${formatDurationHuman(
                            draftPreview.totalSec
                          )})`
                        : 'Pilih menu terlebih dahulu'}
                    </span>
                  </p>
                </div>

                <button
                  type="submit"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#C8232C] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#A61B23] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>Kirim Order ke Dapur</span>
                </button>
              </div>
            </form>

            {/* Right Column: ESB Webhook Endpoint Configuration & Simulator */}
            <div className="lg:col-span-5 space-y-5">
              <div className="rounded-xl border border-[#0B2E78]/25 bg-[#FAF7F0] p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2 border-b border-[#0B2E78]/15 pb-3">
                  <div className="flex items-center gap-2">
                    <Webhook className="h-5 w-5 text-[#0B2E78]" aria-hidden="true" />
                    <h2 className="font-condensed text-xl font-extrabold uppercase text-[#0B2E78]">
                      Sinkronisasi Webhook ESB
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => simulateEsbWebhookOrder()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0B2E78] px-3.5 text-xs font-semibold text-[#FAF7F0] hover:bg-[#C8232C] cursor-pointer whitespace-nowrap"
                  >
                    <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Simulasi ESB Acak</span>
                  </button>
                </div>

                <div className="mt-4 space-y-3">
                  <div>
                    <label
                      htmlFor="webhook-url-input"
                      className="block text-xs font-bold uppercase tracking-wider text-[#0B2E78]"
                    >
                      Endpoint Webhook ESB POS
                    </label>
                    <input
                      id="webhook-url-input"
                      type="url"
                      value={esbConfig.endpointUrl}
                      onChange={(e) => updateEsbConfig({ endpointUrl: e.target.value })}
                      className="mt-1 h-9 w-full rounded-md border border-[#0B2E78]/30 bg-[#F5F2EA] px-3 font-mono text-xs text-[#0B2E78] focus:border-[#0B2E78] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="webhook-secret-input"
                        className="block text-xs font-bold uppercase tracking-wider text-[#0B2E78]"
                      >
                        Secret Token
                      </label>
                      <input
                        id="webhook-secret-input"
                        type="text"
                        value={esbConfig.webhookSecret}
                        onChange={(e) => updateEsbConfig({ webhookSecret: e.target.value })}
                        className="mt-1 h-9 w-full rounded-md border border-[#0B2E78]/30 bg-[#F5F2EA] px-3 font-mono text-xs text-[#0B2E78] focus:border-[#0B2E78] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="tv-hide-ttl-input"
                        className="block text-xs font-bold uppercase tracking-wider text-[#0B2E78]"
                      >
                        Auto-Hide TV Ready (Mnt)
                      </label>
                      <input
                        id="tv-hide-ttl-input"
                        type="number"
                        min={1}
                        max={30}
                        value={esbConfig.readyAutoHideMinutes}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (!Number.isNaN(v) && v >= 1) {
                            updateEsbConfig({ readyAutoHideMinutes: Math.round(v) });
                          }
                        }}
                        className="mt-1 h-9 w-full rounded-md border border-[#0B2E78]/30 bg-[#F5F2EA] px-3 font-mono text-xs font-bold text-[#0B2E78] focus:border-[#0B2E78] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="webhook-json-input"
                      className="block text-xs font-bold uppercase tracking-wider text-[#0B2E78]"
                    >
                      Uji Payload Webhook JSON
                    </label>
                    <textarea
                      id="webhook-json-input"
                      rows={6}
                      value={webhookJson}
                      onChange={(e) => setWebhookJson(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#0B2E78]/30 bg-[#F5F2EA] p-3 font-mono text-[11px] leading-relaxed text-[#1C1B1A] focus:border-[#0B2E78] focus:outline-none"
                    />
                    {webhookError && (
                      <p className="mt-1 text-xs font-semibold text-[#C8232C]">{webhookError}</p>
                    )}
                    <button
                      type="button"
                      onClick={handleTestWebhookJson}
                      className="mt-2.5 flex h-10 w-full items-center justify-center gap-2 rounded-lg border-2 border-[#0B2E78] bg-[#FAF7F0] text-xs font-bold uppercase tracking-wider text-[#0B2E78] hover:bg-[#0B2E78] hover:text-[#FAF7F0] cursor-pointer"
                    >
                      <span>Proses JSON Webhook ESB</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Menu Stock & Prep Time Configurator */}
        {activeTab === 'MENU_MGMT' && (
          <div className="mt-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:w-72">
                <label htmlFor="admin-menu-search" className="sr-only">
                  Cari item menu
                </label>
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0B2E78]/60"
                  aria-hidden="true"
                />
                <input
                  id="admin-menu-search"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter nama atau ID menu..."
                  className="h-10 w-full rounded-lg border border-[#0B2E78]/30 bg-[#FAF7F0] pl-9 pr-3 text-sm text-[#1C1B1A] placeholder:text-[#3A2618]/50 focus:border-[#0B2E78] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="admin-category-select"
                  className="text-xs font-semibold uppercase tracking-wider text-[#0B2E78]"
                >
                  Kategori:
                </label>
                <select
                  id="admin-category-select"
                  value={catFilter}
                  onChange={(e) => setCatFilter(e.target.value as 'ALL' | MenuCategory)}
                  className="h-10 rounded-lg border border-[#0B2E78]/30 bg-[#FAF7F0] px-3 text-sm font-semibold text-[#0B2E78] focus:border-[#0B2E78] focus:outline-none"
                >
                  {MENU_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border border-[#0B2E78]/25 bg-[#FAF7F0]">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#0B2E78]/20 bg-[#F5F2EA] text-xs font-bold uppercase tracking-wider text-[#0B2E78]">
                      <th className="px-4 py-3">ID</th>
                      <th className="px-4 py-3">Nama Menu</th>
                      <th className="px-4 py-3">Kategori &amp; Stasiun</th>
                      <th className="px-4 py-3 text-right">Harga</th>
                      <th className="px-4 py-3 text-right">Prep Time (Detik)</th>
                      <th className="px-4 py-3 text-right">Ketersediaan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#0B2E78]/15">
                    {filteredMenu.map((item) => (
                      <tr key={item.id} className="hover:bg-[#F5F2EA]/70">
                        <td className="px-4 py-3 font-mono text-xs text-[#3A2618]/70">{item.id}</td>
                        <td className="px-4 py-3 font-semibold text-[#0B2E78]">
                          <span>{item.name}</span>
                          {item.japaneseName && (
                            <span className="ml-2 text-xs font-normal text-[#A84A28]">
                              {item.japaneseName}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#3A2618]/80">
                          {item.category} · {STATION_LABELS[item.station]}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-[#0B2E78]">
                          {item.variants && item.variants.length > 1
                            ? `${formatRupiah(item.variants[0].price)} – ${formatRupiah(
                                item.variants[item.variants.length - 1].price
                              )}`
                            : formatRupiah(item.price)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-2">
                            <label htmlFor={`prep-${item.id}`} className="sr-only">
                              Durasi masak detik untuk {item.name}
                            </label>
                            <input
                              id={`prep-${item.id}`}
                              type="number"
                              min={15}
                              max={1800}
                              step={5}
                              value={item.prep_time_seconds}
                              onChange={(e) => {
                                const parsed = Number(e.target.value);
                                if (!Number.isNaN(parsed) && parsed >= 10) {
                                  updateMenuItem(item.id, { prep_time_seconds: Math.round(parsed) });
                                }
                              }}
                              className="h-9 w-24 rounded-md border border-[#0B2E78]/30 bg-[#F5F2EA] px-2.5 text-right font-mono text-sm font-bold tabular-nums text-[#0B2E78] focus:border-[#0B2E78] focus:outline-none"
                            />
                            <span className="w-24 text-right font-mono text-xs tabular-nums text-[#3A2618]/75 whitespace-nowrap">
                              {formatDurationHuman(item.prep_time_seconds)}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => updateMenuItem(item.id, { available: !item.available })}
                            aria-label={`Ubah status ketersediaan ${item.name}`}
                            className={`inline-flex h-8 min-w-[104px] items-center justify-center rounded-md border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                              item.available
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                : 'border-[#C8232C]/40 bg-[#C8232C]/10 text-[#C8232C] hover:bg-[#C8232C]/20'
                            }`}
                          >
                            {item.available ? 'Available' : 'Sold Out'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: Table QR Generator (/?meja=01 .. /?meja=15) */}
        {activeTab === 'QR_TABLES' && (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Table Selector List */}
            <div className="lg:col-span-7 rounded-xl border border-[#0B2E78]/25 bg-[#FAF7F0] p-5 sm:p-6">
              <h2 className="font-condensed text-2xl font-extrabold uppercase text-[#0B2E78]">
                Pilih Nomor Meja (Meja 01 – Meja 15)
              </h2>
              <p className="mt-1 text-xs text-[#3A2618]/80">
                Setiap QR meja mengarahkan pelanggan ke portal pelacakan langsung meja tersebut
                tanpa akses ke halaman dapur maupun admin.
              </p>

              <div className="mt-5 grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                {TABLE_NUMBERS.map((num) => {
                  const padded = formatTablePad(num);
                  const active = selectedQrTable === num;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setSelectedQrTable(num)}
                      className={`flex flex-col items-center justify-center rounded-xl border-2 py-3 transition-colors cursor-pointer ${
                        active
                          ? 'border-[#0B2E78] bg-[#0B2E78] text-[#FAF7F0]'
                          : 'border-[#0B2E78]/20 bg-[#F5F2EA] text-[#0B2E78] hover:border-[#0B2E78]'
                      }`}
                    >
                      <span className="font-condensed text-xl font-extrabold uppercase">
                        Meja {padded}
                      </span>
                      <span
                        className={`font-mono text-[10px] ${
                          active ? 'text-[#FAF7F0]/80' : 'text-[#3A2618]/65'
                        }`}
                      >
                        /?meja={padded}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Scannable QR Preview Card */}
            <div className="lg:col-span-5 rounded-xl border-2 border-[#0B2E78] bg-[#FAF7F0] p-6 text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-[#A84A28]">
                Preview Kartu QR Meja
              </p>
              <h3 className="font-condensed mt-1 text-3xl font-extrabold uppercase text-[#0B2E78]">
                L.I.B. — MEJA {formatTablePad(selectedQrTable)}
              </h3>

              <div className="my-5 flex justify-center">
                <div className="rounded-2xl border-2 border-[#0B2E78] bg-[#FAF7F0] p-4 shadow-sm">
                  <QrCodeSvg
                    value={selectedTableUrl}
                    size={196}
                    label={`QR Code Meja ${formatTablePad(selectedQrTable)}`}
                  />
                </div>
              </div>

              <p className="rounded-lg border border-[#0B2E78]/20 bg-[#F5F2EA] px-3 py-2 font-mono text-xs font-semibold text-[#0B2E78] break-all">
                {selectedTableUrl}
              </p>

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => handleCopyTableUrl(selectedTableUrl)}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border-2 border-[#0B2E78] bg-[#FAF7F0] px-4 text-xs font-semibold text-[#0B2E78] hover:bg-[#0B2E78] hover:text-[#FAF7F0] cursor-pointer"
                >
                  {copiedUrl ? (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{copiedUrl ? 'Tersalin!' : 'Salin Link Meja'}</span>
                </button>

                <a
                  href={`/?meja=${formatTablePad(selectedQrTable)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#C8232C] px-4 text-xs font-semibold text-white hover:bg-[#A61B23]"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  <span>Buka Preview</span>
                </a>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
