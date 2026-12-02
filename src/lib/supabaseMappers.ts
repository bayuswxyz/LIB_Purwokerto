import type {
  EsbWebhookConfig,
  KitchenOrder,
  MenuCategory,
  MenuItem,
  MenuVariant,
  OrderLineItem,
  OrderStatus,
  OrderTimestamps,
  StationId,
} from '../types';

export interface MenuItemRow {
  id: string;
  slug: string;
  category: string;
  station: string;
  name: string;
  japanese_name: string | null;
  description: string;
  price: number;
  price_badge: string | null;
  variants: MenuVariant[] | null;
  prep_time_seconds: number;
  featured: boolean;
  available: boolean;
  is_addon: boolean;
  image: string;
  sort_order: number;
}

export interface OrderRow {
  id: string;
  table_number: number;
  status: string;
  items: OrderLineItem[];
  notes: string;
  subtotal: number;
  ordered_at: number;
  estimated_ready_at: number;
  t_order_seconds: number;
  t_queue_seconds: number;
  t_total_seconds: number;
  timestamps: OrderTimestamps;
  source: string;
}

export interface AppSettingsRow {
  id: string;
  order_sequence: number;
  esb_config: EsbWebhookConfig;
}

const VALID_STATIONS = new Set<StationId>(['MAIN_STATION', 'SIDE_STATION', 'COLD_STATION']);
const VALID_CATEGORIES = new Set<MenuCategory>([
  'BROTH NOODLE',
  'DRY NOODLE',
  'DON SERIES',
  'YAKITORI',
  'SMALL PLATES',
  'JAPANESE PLATES',
  'SUSHI',
  'SWEET THINGS',
  'DRINKS',
]);
const VALID_ORDER_STATUSES = new Set<OrderStatus>([
  'RECEIVED',
  'PREPARING',
  'READY_TO_SERVE',
  'COMPLETED',
]);
const VALID_ORDER_SOURCES = new Set<KitchenOrder['source']>([
  'SELF_ORDER',
  'ESB_WEBHOOK',
  'ESB_CASHIER',
]);

export function isValidSupabaseUrl(rawUrl: string | undefined): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function resolveSupabaseEnv(env: Record<string, string | undefined> | undefined): {
  url: string;
  key: string;
  configured: boolean;
} {
  if (!env) {
    return { url: '', key: '', configured: false };
  }
  const url = (env.VITE_SUPABASE_URL ?? '').trim();
  const key = (
    env.VITE_SUPABASE_PUBLISHABLE_KEY ??
    env.VITE_SUPABASE_ANON_KEY ??
    ''
  ).trim();
  return {
    url,
    key,
    configured: isValidSupabaseUrl(url) && key.length > 0,
  };
}

export function mapMenuItemToRow(item: MenuItem, sortOrder = 0): MenuItemRow {
  return {
    id: item.id,
    slug: item.slug,
    category: item.category,
    station: item.station,
    name: item.name,
    japanese_name: item.japaneseName ?? null,
    description: item.description,
    price: Math.round(item.price),
    price_badge: item.priceBadge ?? null,
    variants: item.variants ?? null,
    prep_time_seconds: Math.max(10, Math.round(item.prep_time_seconds)),
    featured: item.featured,
    available: item.available,
    is_addon: Boolean(item.isAddon),
    image: item.image,
    sort_order: Math.round(sortOrder),
  };
}

export function mapRowToMenuItem(raw: unknown): MenuItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  if (typeof row.id !== 'string' || typeof row.name !== 'string') return null;

  const category = VALID_CATEGORIES.has(row.category as MenuCategory)
    ? (row.category as MenuCategory)
    : 'BROTH NOODLE';
  const station = VALID_STATIONS.has(row.station as StationId)
    ? (row.station as StationId)
    : 'MAIN_STATION';

  const variants = Array.isArray(row.variants)
    ? row.variants.filter(
        (v): v is MenuVariant =>
          Boolean(v && typeof v === 'object' && typeof (v as MenuVariant).label === 'string' && typeof (v as MenuVariant).price === 'number')
      )
    : undefined;

  return {
    id: row.id,
    slug: typeof row.slug === 'string' ? row.slug : row.id,
    category,
    station,
    name: row.name,
    japaneseName: typeof row.japanese_name === 'string' ? row.japanese_name : undefined,
    description: typeof row.description === 'string' ? row.description : '',
    price: Number(row.price) || 0,
    priceBadge: typeof row.price_badge === 'string' ? row.price_badge : undefined,
    variants: variants && variants.length > 0 ? variants : undefined,
    prep_time_seconds: Math.max(10, Number(row.prep_time_seconds) || 60),
    featured: Boolean(row.featured),
    available: row.available !== false,
    isAddon: Boolean(row.is_addon),
    image: typeof row.image === 'string' ? row.image : '',
  };
}

export function mapOrderToRow(order: KitchenOrder): OrderRow {
  return {
    id: order.id,
    table_number: Math.round(order.table_number),
    status: order.status,
    items: order.items,
    notes: order.notes,
    subtotal: Math.round(order.subtotal),
    ordered_at: Math.round(order.ordered_at),
    estimated_ready_at: Math.round(order.estimated_ready_at),
    t_order_seconds: Math.round(order.t_order_seconds),
    t_queue_seconds: Math.round(order.t_queue_seconds),
    t_total_seconds: Math.round(order.t_total_seconds),
    timestamps: order.timestamps,
    source: order.source,
  };
}

export function mapRowToOrder(raw: unknown): KitchenOrder | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  if (typeof row.id !== 'string' || !Array.isArray(row.items)) return null;

  const status = VALID_ORDER_STATUSES.has(row.status as OrderStatus)
    ? (row.status as OrderStatus)
    : 'RECEIVED';
  const source = VALID_ORDER_SOURCES.has(row.source as KitchenOrder['source'])
    ? (row.source as KitchenOrder['source'])
    : 'ESB_WEBHOOK';

  const rawTs = (row.timestamps && typeof row.timestamps === 'object'
    ? row.timestamps
    : {}) as Record<string, unknown>;
  const orderedAt = Number(row.ordered_at) || Date.now();

  const timestamps: OrderTimestamps = {
    received_at: Number(rawTs.received_at) || orderedAt,
    preparing_at: typeof rawTs.preparing_at === 'number' ? rawTs.preparing_at : undefined,
    ready_at: typeof rawTs.ready_at === 'number' ? rawTs.ready_at : undefined,
    completed_at: typeof rawTs.completed_at === 'number' ? rawTs.completed_at : undefined,
  };

  return {
    id: row.id,
    table_number: Math.max(1, Number(row.table_number) || 1),
    status,
    items: row.items as OrderLineItem[],
    notes: typeof row.notes === 'string' ? row.notes : '',
    subtotal: Number(row.subtotal) || 0,
    ordered_at: orderedAt,
    estimated_ready_at: Number(row.estimated_ready_at) || orderedAt,
    t_order_seconds: Number(row.t_order_seconds) || 0,
    t_queue_seconds: Number(row.t_queue_seconds) || 0,
    t_total_seconds: Number(row.t_total_seconds) || 0,
    timestamps,
    source,
  };
}

export function upsertById<T extends { id: string }>(list: T[], incoming: T): T[] {
  const index = list.findIndex((item) => item.id === incoming.id);
  if (index === -1) {
    return [...list, incoming];
  }
  const next = list.slice();
  next[index] = incoming;
  return next;
}

export function removeById<T extends { id: string }>(list: T[], id: string): T[] {
  return list.filter((item) => item.id !== id);
}
