import { useState, type FormEvent } from 'react';
import { Bell, BookOpen, CheckCircle2, ChefHat, Clock, ReceiptText, Search } from 'lucide-react';
import { useOrderContext } from '../context/OrderContext';
import {
  formatCeilingMinutes,
  formatCountdownMMSS,
  formatDurationHuman,
  formatRupiah,
  formatTimeWIB,
} from '../utils/formatters';
import { formatTablePad } from '../utils/portalRouting';
import { STATION_LABELS } from '../utils/waitTimeEngine';
import type { OrderStatus } from '../types';

const STATUS_STAGE_INDEX: Record<OrderStatus, number> = {
  RECEIVED: 0,
  PREPARING: 1,
  READY_TO_SERVE: 2,
  COMPLETED: 3,
};

export function OrderTracker() {
  const {
    orders,
    customerLookupQuery,
    matchedCustomerOrders,
    activeCustomerOrder,
    setActiveCustomerOrderId,
    searchCustomerOrder,
    setCustomerSection,
    nowMs,
    notifyWaiter,
  } = useOrderContext();

  const [inputQuery, setInputQuery] = useState(customerLookupQuery);

  const activeTableOrders = [...orders]
    .filter((o) => o.status !== 'COMPLETED')
    .sort((a, b) => b.ordered_at - a.ordered_at);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    searchCustomerOrder(inputQuery);
  };

  const handleQuickSelect = (query: string, orderId: string) => {
    setInputQuery(query);
    searchCustomerOrder(query);
    setActiveCustomerOrderId(orderId);
  };

  const order = activeCustomerOrder;
  const hasSearched = customerLookupQuery.trim() !== '';

  return (
    <section className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Search Card */}
      <div className="rounded-2xl border-2 border-[#0B2E78] bg-[#FAF7F0] p-5 sm:p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#A84A28]">
              Real-Time ESB Order Tracker · L.I.B Purwokerto
            </p>
            <h1 className="font-condensed mt-0.5 text-2xl sm:text-3xl font-extrabold uppercase text-[#0B2E78]">
              Lacak Pesanan Dapur.
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setCustomerSection('MENU')}
            className="inline-flex h-9 items-center gap-1.5 self-start rounded-lg border border-[#0B2E78]/30 bg-[#F5F2EA] px-3 text-xs font-semibold text-[#0B2E78] hover:border-[#0B2E78] sm:self-center cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Lihat Buku Menu</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <label htmlFor="tracker-search-input" className="sr-only">
              Masukkan Nomor Meja atau Nomor Order ESB
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0B2E78]/60"
              aria-hidden="true"
            />
            <input
              id="tracker-search-input"
              type="text"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              placeholder="Ketik Nomor Meja (mis. 05) atau No. Order ESB (mis. ESB-102)"
              className="h-11 w-full rounded-lg border-2 border-[#0B2E78]/30 bg-[#F5F2EA] pl-10 pr-3 text-sm font-semibold text-[#0B2E78] placeholder:font-normal placeholder:text-[#3A2618]/50 focus:border-[#0B2E78] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#C8232C] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#A61B23] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Cari Pesanan</span>
          </button>
        </form>

        {/* Active Tables Quick Select */}
        {activeTableOrders.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#3A2618]/75">Antrean aktif saat ini:</span>
            {activeTableOrders.slice(0, 6).map((item) => {
              const selected = order?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleQuickSelect(item.id, item.id)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    selected
                      ? 'border-[#0B2E78] bg-[#0B2E78] text-[#FAF7F0]'
                      : 'border-[#0B2E78]/25 bg-[#F5F2EA] text-[#0B2E78] hover:border-[#0B2E78]'
                  }`}
                >
                  Meja {formatTablePad(item.table_number)} · {item.id}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Multiple matches switcher for the same table/query */}
      {matchedCustomerOrders.length > 1 && order && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <label htmlFor="tracker-order-select" className="text-xs font-bold uppercase tracking-wider text-[#0B2E78]">
            Ditemukan {matchedCustomerOrders.length} pesanan cocok
          </label>
          <select
            id="tracker-order-select"
            value={order.id}
            onChange={(e) => setActiveCustomerOrderId(e.target.value)}
            className="h-9 rounded-lg border border-[#0B2E78]/30 bg-[#FAF7F0] px-3 text-xs font-semibold text-[#0B2E78] focus:border-[#0B2E78] focus:outline-none"
          >
            {matchedCustomerOrders.map((o) => (
              <option key={o.id} value={o.id}>
                {o.id} — Meja {formatTablePad(o.table_number)} ({o.status})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Empty or Not Found State */}
      {!order ? (
        <div className="mt-6 rounded-2xl border-2 border-[#0B2E78]/25 bg-[#FAF7F0] p-8 text-center sm:p-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#0B2E78]/30 bg-[#F5F2EA] text-[#0B2E78]">
            <ReceiptText className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="font-condensed mt-4 text-2xl sm:text-3xl font-extrabold uppercase text-[#0B2E78]">
            {hasSearched
              ? `Pesanan "${customerLookupQuery}" Tidak Ditemukan.`
              : 'Masukkan Nomor Meja atau Order ESB.'}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#3A2618]/85">
            {hasSearched
              ? 'Pastikan nomor meja (contoh: 05) atau nomor order dari struk ESB POS (contoh: ESB-102) sudah sesuai, atau pilih salah satu meja aktif di atas.'
              : 'Setelah memesan dan membayar di kasir/QR ESB, masukkan nomor meja atau kode order ESB Anda untuk melihat status dapur dan estimasi waktu tunggu.'}
          </p>
        </div>
      ) : (
        <OrderStatusDetailCard
          order={order}
          nowMs={nowMs}
          onNotifyWaiter={() => notifyWaiter(order.id, order.table_number)}
          onBackToMenu={() => setCustomerSection('MENU')}
        />
      )}
    </section>
  );
}

function OrderStatusDetailCard({
  order,
  nowMs,
  onNotifyWaiter,
  onBackToMenu,
}: {
  order: NonNullable<ReturnType<typeof useOrderContext>['activeCustomerOrder']>;
  nowMs: number;
  onNotifyWaiter: () => void;
  onBackToMenu: () => void;
}) {
  const stageIndex = STATUS_STAGE_INDEX[order.status];
  const remainingSeconds = Math.max(0, Math.ceil((order.estimated_ready_at - nowMs) / 1000));
  const remainingMinutes = formatCeilingMinutes(remainingSeconds);
  const isFinished = order.status === 'READY_TO_SERVE' || order.status === 'COMPLETED';
  const isFinishing = !isFinished && remainingSeconds <= 0;

  const stages = [
    {
      key: 'RECEIVED',
      label: '1. Menunggu Antrean',
      desc: 'Order ESB masuk antrean dapur',
      time: order.timestamps.received_at ? formatTimeWIB(order.timestamps.received_at) : undefined,
    },
    {
      key: 'PREPARING',
      label: '2. Sedang Dimasak',
      desc: 'Diproses di stasiun dapur',
      time: order.timestamps.preparing_at ? formatTimeWIB(order.timestamps.preparing_at) : undefined,
    },
    {
      key: 'READY_TO_SERVE',
      label: '3. Siap Saji',
      desc: 'Siap diantar ke meja Anda',
      time: order.timestamps.ready_at ? formatTimeWIB(order.timestamps.ready_at) : undefined,
    },
  ];

  return (
    <div className="mt-6 overflow-hidden rounded-2xl border-2 border-[#0B2E78] bg-[#FAF7F0]">
      {/* Header Transaksi */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#0B2E78]/20 bg-[#F5F2EA] px-6 py-4">
        <div>
          <p className="font-mono text-base font-bold text-[#0B2E78]">{order.id}</p>
          <p className="mt-0.5 text-xs text-[#3A2618]/80">
            Meja {formatTablePad(order.table_number)} · Dipesan pukul {formatTimeWIB(order.ordered_at)}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
            order.status === 'COMPLETED'
              ? 'bg-[#3A2618] text-[#FAF7F0]'
              : order.status === 'READY_TO_SERVE'
              ? 'bg-emerald-700 text-white'
              : order.status === 'PREPARING'
              ? 'bg-[#C8232C] text-white'
              : 'bg-[#0B2E78] text-[#FAF7F0]'
          }`}
        >
          {order.status === 'READY_TO_SERVE' && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
          {order.status === 'PREPARING' && <ChefHat className="h-3.5 w-3.5" aria-hidden="true" />}
          {order.status === 'RECEIVED' && <Clock className="h-3.5 w-3.5" aria-hidden="true" />}
          <span>
            {order.status === 'RECEIVED'
              ? 'Menunggu Antrean'
              : order.status === 'PREPARING'
              ? 'Sedang Dimasak'
              : order.status === 'READY_TO_SERVE'
              ? 'Siap Saji'
              : 'Selesai Diantar'}
          </span>
        </span>
      </div>

      {/* Hero Countdown Box */}
      <div className="border-b border-[#0B2E78]/20 px-6 py-8 text-center">
        {order.status === 'COMPLETED' ? (
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#A84A28]">
              Status Penyajian · A BOWL, A GOOD MOOD
            </p>
            <p className="mt-2 font-condensed text-4xl font-extrabold uppercase text-[#0B2E78]">
              Pesanan Selesai Diantar.
            </p>
            <p className="mt-2 text-sm text-[#3A2618]">
              Selamat menikmati hidangan Anda di Meja {formatTablePad(order.table_number)}.
            </p>
          </div>
        ) : order.status === 'READY_TO_SERVE' ? (
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Siap di Counter Dapur
            </p>
            <p className="mt-2 font-condensed text-4xl font-extrabold uppercase text-[#0B2E78]">
              Pesanan Anda Siap Saji!
            </p>
            <p className="mt-2 text-sm text-[#3A2618]">
              Tim kami sedang mengantar hidangan ke Meja {formatTablePad(order.table_number)}.
            </p>
          </div>
        ) : isFinishing ? (
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#C8232C]">
              Tahap Akhir di Dapur
            </p>
            <p
              data-testid="tracker-countdown"
              className="mt-2 font-mono text-4xl font-bold tabular-nums text-[#0B2E78] sm:text-5xl"
            >
              ~1 Menit (00 : 00)
            </p>
            <p className="mt-3 text-sm font-semibold text-[#A84A28]">
              Sedang finishing &amp; plating untuk Meja {formatTablePad(order.table_number)}...
            </p>
          </div>
        ) : (
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#A84A28]">
              Estimasi Sisa Waktu Tunggu
            </p>
            <p className="mt-2 font-condensed text-5xl font-extrabold uppercase tracking-tight text-[#0B2E78] sm:text-6xl tabular-nums">
              {remainingMinutes} Menit
            </p>
            <p
              data-testid="tracker-countdown"
              className="mt-1 font-mono text-xl font-bold tracking-tight tabular-nums text-[#C8232C]"
            >
              {formatCountdownMMSS(remainingSeconds).replace(':', ' : ')}
            </p>
            <p className="mt-3 text-sm font-medium text-[#3A2618]">
              Perkiraan tiba di meja:{' '}
              <strong className="font-mono font-bold tabular-nums text-[#0B2E78]">
                ~{formatTimeWIB(order.estimated_ready_at)}
              </strong>
            </p>
          </div>
        )}
      </div>

      {/* 3-Stage Progress Stepper */}
      <div className="border-b border-[#0B2E78]/20 px-6 py-6">
        <ol className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {stages.map((stage, idx) => {
            const completedOrActive = stageIndex >= idx;
            const isCurrent = stageIndex === idx;
            return (
              <li
                key={stage.key}
                className={`rounded-xl border p-4 transition-colors ${
                  isCurrent
                    ? 'border-[#0B2E78] bg-[#0B2E78] text-[#FAF7F0]'
                    : completedOrActive
                    ? 'border-[#0B2E78]/40 bg-[#F5F2EA] text-[#0B2E78]'
                    : 'border-[#0B2E78]/15 bg-[#FAF7F0] text-[#3A2618]/45'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold">{stage.label}</span>
                  {stage.time && (
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        isCurrent ? 'text-[#FAF7F0]/80' : 'text-[#3A2618]/70'
                      }`}
                    >
                      {stage.time}
                    </span>
                  )}
                </div>
                <p
                  className={`mt-1 text-xs ${
                    isCurrent
                      ? 'text-[#FAF7F0]/85'
                      : completedOrActive
                      ? 'text-[#3A2618]/80'
                      : 'text-[#3A2618]/45'
                  }`}
                >
                  {stage.desc}
                </p>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Itemized Summary */}
      <div className="px-6 py-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-condensed text-lg font-extrabold uppercase text-[#0B2E78]">
            Rincian Pesanan ({order.items.reduce((s, i) => s + i.quantity, 0)} item)
          </h2>
          <span className="font-mono text-xs text-[#3A2618]/75 tabular-nums">
            Masak {formatDurationHuman(order.t_order_seconds)} · Antrean{' '}
            {formatDurationHuman(order.t_queue_seconds)}
          </span>
        </div>

        <ul className="mt-4 divide-y divide-[#0B2E78]/15">
          {order.items.map((item, idx) => (
            <li key={`${item.menuId}-${idx}`} className="flex items-center justify-between py-3">
              <div>
                <p className="text-sm font-bold text-[#0B2E78]">
                  <span className="font-mono font-bold text-[#C8232C] tabular-nums">
                    {item.quantity}×
                  </span>{' '}
                  {item.name}
                  {item.variantLabel && (
                    <span className="ml-1.5 font-mono text-xs text-[#A84A28]">
                      ({item.variantLabel})
                    </span>
                  )}
                </p>
                <p className="text-xs text-[#3A2618]/75">
                  {STATION_LABELS[item.station]} · est.{' '}
                  <span className="font-mono tabular-nums">
                    {formatDurationHuman(item.batch_prep_seconds)}
                  </span>
                </p>
              </div>
              <span className="font-mono text-sm font-semibold tabular-nums text-[#0B2E78]">
                {formatRupiah(item.price * item.quantity)}
              </span>
            </li>
          ))}
        </ul>

        {order.notes && (
          <div className="mt-4 rounded-lg border border-[#0B2E78]/20 bg-[#F5F2EA] px-4 py-3 text-xs text-[#3A2618]">
            <span className="font-bold text-[#0B2E78]">Catatan Dapur:</span> {order.notes}
          </div>
        )}

        <div className="mt-4 flex items-center justify-between border-t border-[#0B2E78]/20 pt-4">
          <span className="text-sm font-medium text-[#3A2618]">Total Order ESB</span>
          <span className="font-mono text-base font-bold tabular-nums text-[#0B2E78]">
            {formatRupiah(order.subtotal)}
          </span>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onNotifyWaiter}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border-2 border-[#0B2E78] bg-[#FAF7F0] px-4 text-sm font-semibold text-[#0B2E78] hover:bg-[#0B2E78] hover:text-[#FAF7F0] cursor-pointer"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            <span>Panggil Pelayan</span>
          </button>
          <button
            type="button"
            onClick={onBackToMenu}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-[#0B2E78] px-4 text-sm font-semibold text-white hover:bg-[#082259] cursor-pointer"
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span>Kembali ke Buku Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
}
