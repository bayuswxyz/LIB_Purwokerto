import { useMemo, useState } from 'react';
import { Check, ChefHat, Clock, Flame, LogOut, Utensils } from 'lucide-react';
import { useOrderContext } from '../context/OrderContext';
import { useStaffAuth } from '../context/StaffAuthContext';
import {
  formatCountdownMMSS,
  formatDurationHuman,
  formatTimeWIB,
} from '../utils/formatters';
import { formatTablePad } from '../utils/portalRouting';
import { sortOrdersChronological, STATION_LABELS } from '../utils/waitTimeEngine';
import type { KitchenOrder, OrderStatus } from '../types';

export function KitchenKDS() {
  const { orders, updateOrderStatus, nowMs, kitchenPulse } = useOrderContext();
  const { staffMember, signOut } = useStaffAuth();
  const [filterTab, setFilterTab] = useState<'ACTIVE' | 'COMPLETED'>('ACTIVE');

  const chronologicalOrders = useMemo(() => sortOrdersChronological(orders), [orders]);

  const activeOrders = useMemo(
    () => chronologicalOrders.filter((o) => o.status !== 'COMPLETED'),
    [chronologicalOrders]
  );

  const completedOrders = useMemo(
    () => chronologicalOrders.filter((o) => o.status === 'COMPLETED').reverse(),
    [chronologicalOrders]
  );

  const displayedOrders = filterTab === 'ACTIVE' ? activeOrders : completedOrders;

  const getNextAction = (
    status: OrderStatus
  ): { label: string; nextStatus: OrderStatus; btnClass: string } | null => {
    switch (status) {
      case 'RECEIVED':
        return {
          label: 'Mulai Masak',
          nextStatus: 'PREPARING',
          btnClass: 'bg-[#0B2E78] text-[#FAF7F0] hover:bg-[#082259]',
        };
      case 'PREPARING':
        return {
          label: 'Tandai Siap Antar',
          nextStatus: 'READY_TO_SERVE',
          btnClass: 'bg-[#C8232C] text-white hover:bg-[#A61B23]',
        };
      case 'READY_TO_SERVE':
        return {
          label: 'Selesai Diantar',
          nextStatus: 'COMPLETED',
          btnClass: 'bg-emerald-700 text-white hover:bg-emerald-800',
        };
      default:
        return null;
    }
  };

  const renderTicket = (order: KitchenOrder) => {
    const deltaSeconds = Math.floor((order.estimated_ready_at - nowMs) / 1000);
    const isOverdue =
      deltaSeconds < 0 && (order.status === 'RECEIVED' || order.status === 'PREPARING');
    const action = getNextAction(order.status);

    return (
      <article
        key={order.id}
        data-testid={`kds-ticket-${order.id}`}
        className="flex flex-col justify-between rounded-xl border-2 border-[#0B2E78]/25 bg-[#FAF7F0] overflow-hidden"
      >
        <div>
          {/* Ticket Top Bar */}
          <div className="flex items-start justify-between gap-3 border-b border-[#0B2E78]/20 bg-[#F5F2EA] px-4 py-3.5">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-condensed text-2xl font-extrabold uppercase text-[#0B2E78]">
                  Meja {formatTablePad(order.table_number)}
                </span>
                <span className="text-xs text-[#3A2618]/40">·</span>
                <span className="font-mono text-xs font-bold text-[#3A2618]/85">{order.id}</span>
              </div>
              <p className="mt-0.5 text-xs text-[#3A2618]/75">
                Masuk {formatTimeWIB(order.ordered_at)} ·{' '}
                {order.source === 'ESB_CASHIER' ? 'Kasir ESB' : 'ESB POS'}
              </p>
            </div>

            <div className="text-right">
              {order.status === 'COMPLETED' ? (
                <span className="font-mono text-xs font-semibold text-[#3A2618]/70">Selesai</span>
              ) : order.status === 'READY_TO_SERVE' ? (
                <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800 border border-emerald-200">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Siap Antar
                </span>
              ) : (
                <span
                  className={`font-mono text-base font-bold tabular-nums ${
                    isOverdue ? 'text-[#C8232C]' : 'text-[#0B2E78]'
                  }`}
                >
                  {isOverdue
                    ? `+${formatCountdownMMSS(Math.abs(deltaSeconds))} lewat`
                    : formatCountdownMMSS(deltaSeconds)}
                </span>
              )}
              <p className="mt-0.5 text-[11px] font-medium text-[#3A2618]/70">
                {order.status === 'RECEIVED'
                  ? 'Antre (RECEIVED)'
                  : order.status === 'PREPARING'
                  ? 'Dimasak (PREPARING)'
                  : order.status === 'READY_TO_SERVE'
                  ? 'Siap Saji'
                  : 'Completed'}
              </p>
            </div>
          </div>

          {/* Ticket Items */}
          <ul className="divide-y divide-[#0B2E78]/15 px-4 py-2">
            {order.items.map((item, idx) => (
              <li key={`${item.menuId}-${idx}`} className="flex items-start justify-between gap-3 py-2.5">
                <div>
                  <p className="text-sm font-bold text-[#0B2E78]">
                    <span className="font-mono text-[#C8232C] tabular-nums">{item.quantity}×</span>{' '}
                    {item.name}
                    {item.variantLabel && (
                      <span className="ml-1.5 font-mono text-xs font-semibold text-[#A84A28]">
                        ({item.variantLabel})
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-[#3A2618]/75">{STATION_LABELS[item.station]}</p>
                </div>
                <span className="font-mono text-xs tabular-nums text-[#3A2618]/80 shrink-0">
                  {formatDurationHuman(item.batch_prep_seconds)}
                </span>
              </li>
            ))}
          </ul>

          {order.notes && (
            <div className="mx-4 mb-3 rounded-lg border border-[#A84A28]/35 bg-[#F5F2EA] px-3 py-2 text-xs text-[#3A2618]">
              <span className="font-bold text-[#A84A28]">Catatan Meja:</span> {order.notes}
            </div>
          )}
        </div>

        {/* Single-touch KDS Action */}
        {action && (
          <div className="border-t border-[#0B2E78]/20 p-3 bg-[#FAF7F0]">
            <button
              type="button"
              onClick={() => updateOrderStatus(order.id, action.nextStatus)}
              className={`flex h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${action.btnClass}`}
            >
              {order.status === 'RECEIVED' && <Flame className="h-4 w-4" aria-hidden="true" />}
              {order.status === 'PREPARING' && <ChefHat className="h-4 w-4" aria-hidden="true" />}
              {order.status === 'READY_TO_SERVE' && <Check className="h-4 w-4" aria-hidden="true" />}
              <span>{action.label}</span>
            </button>
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="min-h-screen bg-[#F5F2EA] text-[#1C1B1A]">
      {/* Dedicated Fullscreen KDS Header */}
      <header className="sticky top-0 z-30 border-b-2 border-[#0B2E78] bg-[#FAF7F0] px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-baseline gap-3">
            <span className="font-condensed text-2xl font-extrabold tracking-tight text-[#0B2E78]">
              L.I.B.
            </span>
            <h1 className="font-condensed text-xl sm:text-2xl font-extrabold uppercase text-[#0B2E78]">
              Kitchen Display System (KDS)
            </h1>
            <span className="hidden md:inline text-xs font-bold uppercase tracking-wider text-[#A84A28]">
              · Purwokerto
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-xs font-bold tabular-nums text-[#0B2E78] rounded-md border border-[#0B2E78]/25 bg-[#F5F2EA] px-3 py-1.5">
              {formatTimeWIB(nowMs)}
            </span>

            <div
              className={`rounded-md border px-3 py-1.5 text-xs font-bold ${
                kitchenPulse.load.level === 'PADAT'
                  ? 'border-[#C8232C] bg-[#C8232C]/10 text-[#C8232C]'
                  : kitchenPulse.load.level === 'SEDANG'
                  ? 'border-[#A84A28] bg-[#A84A28]/10 text-[#3A2618]'
                  : 'border-[#0B2E78]/30 bg-[#F5F2EA] text-[#0B2E78]'
              }`}
            >
              Beban: {kitchenPulse.load.level} ({formatDurationHuman(kitchenPulse.tQueueSeconds)})
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-[#0B2E78]/20 bg-[#F5F2EA] p-1">
              <button
                type="button"
                onClick={() => setFilterTab('ACTIVE')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filterTab === 'ACTIVE'
                    ? 'bg-[#0B2E78] text-[#FAF7F0] shadow-sm'
                    : 'text-[#3A2618]/80 hover:text-[#0B2E78]'
                }`}
              >
                Aktif ({activeOrders.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('COMPLETED')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filterTab === 'COMPLETED'
                    ? 'bg-[#0B2E78] text-[#FAF7F0] shadow-sm'
                    : 'text-[#3A2618]/80 hover:text-[#0B2E78]'
                }`}
              >
                Selesai ({completedOrders.length})
              </button>
            </div>

            {staffMember && (
              <button
                type="button"
                onClick={() => void signOut()}
                title={`Keluar (${staffMember.email})`}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#C8232C]/40 bg-[#FAF7F0] px-3 text-xs font-semibold text-[#C8232C] hover:bg-[#C8232C]/10 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {displayedOrders.length === 0 ? (
          <div className="mt-6 rounded-xl border border-[#0B2E78]/25 bg-[#FAF7F0] p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#0B2E78]/25 bg-[#F5F2EA] text-[#0B2E78]">
              {filterTab === 'ACTIVE' ? (
                <Utensils className="h-6 w-6" aria-hidden="true" />
              ) : (
                <Clock className="h-6 w-6" aria-hidden="true" />
              )}
            </div>
            <p className="mt-4 font-condensed text-xl font-bold uppercase text-[#0B2E78]">
              {filterTab === 'ACTIVE' ? 'Semua pesanan sudah selesai' : 'Belum ada riwayat selesai'}
            </p>
            <p className="mt-1 text-sm text-[#3A2618]/80">
              {filterTab === 'ACTIVE'
                ? 'Pesanan baru dari kasir atau webhook ESB akan muncul otomatis di sini.'
                : 'Pesanan yang ditandai Selesai Diantar akan tercatat pada tab ini.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {displayedOrders.map(renderTicket)}
          </div>
        )}
      </main>
    </div>
  );
}
