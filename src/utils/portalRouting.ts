import type {
  CartItem,
  EsbOrderInput,
  KitchenOrder,
  MenuItem,
  PortalRoute,
} from '../types';
import {
  buildOrderLineItems,
  calculateQueueWaitSeconds,
  calculateStationBreakdown,
  sortOrdersChronological,
} from './waitTimeEngine';
import { generateEsbOrderId } from './formatters';

export const DEFAULT_TV_READY_TTL_MS = 4 * 60 * 1000;

/**
 * Resolves URL pathname into one of the 4 isolated portals.
 * '/' -> 'CUSTOMER'
 * '/tv' | '/layar' -> 'TV'
 * '/dapur' | '/kds' -> 'KDS'
 * '/admin' -> 'ADMIN'
 */
export function parsePortalRoute(pathname: string): PortalRoute {
  const clean = pathname.trim().toLowerCase().replace(/\/+$/, '') || '/';
  if (clean === '/tv' || clean === '/layar') {
    return 'TV';
  }
  if (clean === '/dapur' || clean === '/kds') {
    return 'KDS';
  }
  if (clean === '/admin') {
    return 'ADMIN';
  }
  return 'CUSTOMER';
}

export interface CustomerLookupParams {
  meja: number | null;
  order: string | null;
}

/**
 * Parses URL search parameters like ?meja=05 or ?order=ESB-102.
 */
export function parseCustomerLookupParams(search: string): CustomerLookupParams {
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const rawMeja = params.get('meja');
  const rawOrder = params.get('order');

  let meja: number | null = null;
  if (rawMeja !== null && rawMeja.trim() !== '') {
    const numeric = Number.parseInt(rawMeja.replace(/[^\d]/g, ''), 10);
    if (!Number.isNaN(numeric) && numeric >= 1 && numeric <= 99) {
      meja = numeric;
    }
  }

  const order = rawOrder && rawOrder.trim() !== '' ? rawOrder.trim() : null;
  return { meja, order };
}

function normalizeLookupToken(value: string): string {
  return value.trim().toUpperCase().replace(/^#/, '');
}

/**
 * Finds orders matching either a table number or an ESB order ID / partial code.
 * Prioritizes non-completed orders first, then newest ordered_at.
 */
export function findMatchingCustomerOrders(
  orders: KitchenOrder[],
  rawQuery: string,
  tableFilter: number | null = null
): KitchenOrder[] {
  const trimmed = rawQuery.trim();

  const sortPriority = (list: KitchenOrder[]) =>
    [...list].sort((a, b) => {
      const aDone = a.status === 'COMPLETED' ? 1 : 0;
      const bDone = b.status === 'COMPLETED' ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      return b.ordered_at - a.ordered_at;
    });

  if (trimmed === '' && tableFilter !== null) {
    return sortPriority(orders.filter((o) => o.table_number === tableFilter));
  }

  if (trimmed === '') {
    return sortPriority(orders);
  }

  const token = normalizeLookupToken(trimmed);
  const mejaMatch = token.match(/^(?:MEJA|TABLE|NO\.?)?\s*0*(\d{1,2})$/);
  const parsedTableNum = mejaMatch ? Number.parseInt(mejaMatch[1], 10) : null;

  const matches = orders.filter((order) => {
    const normalizedId = normalizeLookupToken(order.id);
    if (normalizedId === token || normalizedId.includes(token)) {
      return true;
    }
    if (parsedTableNum !== null && order.table_number === parsedTableNum) {
      return true;
    }
    return false;
  });

  return sortPriority(matches);
}

export interface TvDisplayColumns {
  cookingOrders: KitchenOrder[];
  readyOrders: KitchenOrder[];
}

/**
 * Splits orders for the 2-column TV queue monitor:
 * - Left column: RECEIVED + PREPARING (chronological FIFO)
 * - Right column: READY_TO_SERVE within TTL (newest ready first; COMPLETED excluded)
 */
export function getTvDisplayOrders(
  orders: KitchenOrder[],
  nowMs: number,
  readyTtlMs: number = DEFAULT_TV_READY_TTL_MS
): TvDisplayColumns {
  const cookingOrders = sortOrdersChronological(
    orders.filter((o) => o.status === 'RECEIVED' || o.status === 'PREPARING')
  );

  const readyOrders = orders
    .filter((o) => {
      if (o.status !== 'READY_TO_SERVE') return false;
      const readyAt = o.timestamps.ready_at ?? o.ordered_at;
      return nowMs - readyAt <= readyTtlMs;
    })
    .sort((a, b) => {
      const aReady = a.timestamps.ready_at ?? a.ordered_at;
      const bReady = b.timestamps.ready_at ?? b.ordered_at;
      return bReady - aReady;
    });

  return { cookingOrders, readyOrders };
}

/**
 * Formats table numbers consistently for TV cards and QR links (e.g. 5 -> "05", 12 -> "12").
 */
export function formatTablePad(tableNumber: number): string {
  return String(Math.max(1, Math.floor(tableNumber))).padStart(2, '0');
}

/**
 * Builds a complete KitchenOrder from an ESB POS manual input or webhook JSON payload,
 * computing parallel station prep and queue wait times.
 */
export function buildEsbOrderFromPayload(
  input: EsbOrderInput,
  menuItems: MenuItem[],
  existingOrders: KitchenOrder[],
  nowMs: number,
  sequenceSeed: number
): KitchenOrder | null {
  const cartItems: CartItem[] = [];

  for (const req of input.items) {
    if (!req.quantity || req.quantity <= 0) continue;
    const menu =
      menuItems.find((m) => m.id === req.menuId) ??
      menuItems.find((m) => m.slug.toLowerCase() === req.menuId.toLowerCase()) ??
      menuItems.find((m) => m.name.toLowerCase() === req.menuId.toLowerCase());
    if (!menu) continue;

    const variant =
      req.variantLabel && menu.variants
        ? menu.variants.find((v) => v.label.toLowerCase() === req.variantLabel!.toLowerCase())
        : menu.variants?.[0];

    const unitPrice = variant ? variant.price : menu.price;
    const variantLabel = variant?.label;

    cartItems.push({
      cartKey: variantLabel ? `${menu.id}::${variantLabel}` : menu.id,
      menuItem: menu,
      variantLabel,
      unitPrice,
      quantity: Math.floor(req.quantity),
    });
  }

  if (cartItems.length === 0) {
    return null;
  }

  const { tOrderSeconds } = calculateStationBreakdown(
    cartItems.map((c) => ({
      station: c.menuItem.station,
      unitSeconds: c.menuItem.prep_time_seconds,
      quantity: c.quantity,
    }))
  );
  const { tQueueSeconds } = calculateQueueWaitSeconds(existingOrders, nowMs);
  const tTotalSeconds = tQueueSeconds + tOrderSeconds;
  const lineItems = buildOrderLineItems(cartItems);
  const subtotal = lineItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const normalizedOrderId =
    input.orderId && input.orderId.trim() !== ''
      ? input.orderId.trim()
      : generateEsbOrderId(nowMs, sequenceSeed);

  const safeTable = Math.max(1, Math.min(99, Math.floor(input.tableNumber || 1)));

  return {
    id: normalizedOrderId,
    table_number: safeTable,
    status: 'RECEIVED',
    items: lineItems,
    notes: (input.notes ?? '').trim(),
    subtotal,
    ordered_at: nowMs,
    estimated_ready_at: nowMs + tTotalSeconds * 1000,
    t_order_seconds: tOrderSeconds,
    t_queue_seconds: tQueueSeconds,
    t_total_seconds: tTotalSeconds,
    timestamps: {
      received_at: nowMs,
    },
    source: input.source ?? 'ESB_CASHIER',
  };
}
