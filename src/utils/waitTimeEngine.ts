import type {
  CartItem,
  KitchenLoadLevel,
  KitchenOrder,
  MenuCategory,
  OrderLineItem,
  StationId,
  WaitEstimateBreakdown,
} from '../types';

export const BATCH_EFFICIENCY_ALPHA = 0.65;
export const EFFECTIVE_QUEUE_CAPACITY = 2;

export const STATION_CONCURRENCY: Record<StationId, number> = {
  MAIN_STATION: 2,
  SIDE_STATION: 2,
  COLD_STATION: 1,
};

export const STATION_LABELS: Record<StationId, string> = {
  MAIN_STATION: 'Kompor Utama',
  SIDE_STATION: 'Fryer & Grill',
  COLD_STATION: 'Cold & Bar',
};

export function getStationForCategory(category: MenuCategory): StationId {
  switch (category) {
    case 'BROTH NOODLE':
    case 'DRY NOODLE':
    case 'DON SERIES':
      return 'MAIN_STATION';
    case 'YAKITORI':
    case 'SMALL PLATES':
    case 'JAPANESE PLATES':
      return 'SIDE_STATION';
    case 'SUSHI':
    case 'SWEET THINGS':
    case 'DRINKS':
      return 'COLD_STATION';
  }
}

/**
 * T_item(q) = t_unit + (q - 1) * ceil(0.65 * t_unit)
 */
export function calculateItemPrepSeconds(unitSeconds: number, quantity: number): number {
  if (quantity <= 0 || unitSeconds <= 0) {
    return 0;
  }
  const safeUnit = Math.max(1, Math.round(unitSeconds));
  const safeQty = Math.floor(quantity);
  if (safeQty === 1) {
    return safeUnit;
  }
  const marginal = Math.ceil(BATCH_EFFICIENCY_ALPHA * safeUnit);
  return safeUnit + (safeQty - 1) * marginal;
}

/**
 * Computes T_order = max(S_utama, S_side, S_cold) across parallel kitchen stations.
 */
export function calculateStationBreakdown(
  items: Array<{ station: StationId; unitSeconds: number; quantity: number }>
): {
  stationSeconds: Record<StationId, number>;
  tOrderSeconds: number;
} {
  const stationSeconds: Record<StationId, number> = {
    MAIN_STATION: 0,
    SIDE_STATION: 0,
    COLD_STATION: 0,
  };

  for (const item of items) {
    const prep = calculateItemPrepSeconds(item.unitSeconds, item.quantity);
    stationSeconds[item.station] += prep;
  }

  const tOrderSeconds = Math.max(
    stationSeconds.MAIN_STATION,
    stationSeconds.SIDE_STATION,
    stationSeconds.COLD_STATION
  );

  return { stationSeconds, tOrderSeconds };
}

/**
 * Active orders are RECEIVED or PREPARING.
 * T_queue = sum(max(0, estimated_ready_at_i - now)) / EFFECTIVE_QUEUE_CAPACITY
 */
export function calculateQueueWaitSeconds(orders: KitchenOrder[], nowMs: number): {
  tQueueSeconds: number;
  activeOrderCount: number;
  totalRemainingSeconds: number;
} {
  const activeOrders = orders.filter(
    (order) => order.status === 'RECEIVED' || order.status === 'PREPARING'
  );

  let totalRemainingSeconds = 0;
  for (const order of activeOrders) {
    const remaining = Math.max(0, (order.estimated_ready_at - nowMs) / 1000);
    totalRemainingSeconds += remaining;
  }

  const tQueueSeconds = Math.round(totalRemainingSeconds / EFFECTIVE_QUEUE_CAPACITY);

  return {
    tQueueSeconds,
    activeOrderCount: activeOrders.length,
    totalRemainingSeconds: Math.round(totalRemainingSeconds),
  };
}

/**
 * Full estimation for a shopping cart given current active kitchen orders.
 */
export function estimateCartWaitTime(
  cartItems: CartItem[],
  orders: KitchenOrder[],
  nowMs: number = Date.now()
): WaitEstimateBreakdown {
  const { stationSeconds, tOrderSeconds } = calculateStationBreakdown(
    cartItems.map((ci) => ({
      station: ci.menuItem.station,
      unitSeconds: ci.menuItem.prep_time_seconds,
      quantity: ci.quantity,
    }))
  );

  const { tQueueSeconds, activeOrderCount } = calculateQueueWaitSeconds(orders, nowMs);
  const tTotalSeconds = tOrderSeconds > 0 ? tQueueSeconds + tOrderSeconds : 0;
  const estimatedReadyAt = nowMs + tTotalSeconds * 1000;

  return {
    stationSeconds,
    tOrderSeconds,
    tQueueSeconds,
    tTotalSeconds,
    estimatedReadyAt,
    activeOrderCount,
  };
}

export function getKitchenLoadStatus(tQueueSeconds: number): {
  level: KitchenLoadLevel;
  headline: string;
  description: string;
} {
  if (tQueueSeconds < 180) {
    return {
      level: 'RENDAH',
      headline: 'Dapur Lancar',
      description: 'Antrean ringan, pesanan langsung diproses di kompor.',
    };
  }
  if (tQueueSeconds < 480) {
    return {
      level: 'SEDANG',
      headline: 'Sibuk Terkendali',
      description: 'Tiga stasiun dapur aktif memproses pesanan.',
    };
  }
  return {
    level: 'PADAT',
    headline: 'Antrean Padat',
    description: 'Jam ramai di outlet, estimasi sudah disesuaikan.',
  };
}

export function buildOrderLineItems(cartItems: CartItem[]): OrderLineItem[] {
  return cartItems.map((ci) => ({
    menuId: ci.menuItem.id,
    name: ci.menuItem.name,
    variantLabel: ci.variantLabel,
    category: ci.menuItem.category,
    station: ci.menuItem.station,
    price: ci.unitPrice,
    unit_prep_seconds: ci.menuItem.prep_time_seconds,
    batch_prep_seconds: calculateItemPrepSeconds(ci.menuItem.prep_time_seconds, ci.quantity),
    quantity: ci.quantity,
  }));
}

export function sortOrdersChronological(orders: KitchenOrder[]): KitchenOrder[] {
  return [...orders].sort((a, b) => a.ordered_at - b.ordered_at);
}
