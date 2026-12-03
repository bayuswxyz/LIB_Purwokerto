export type StationId = 'MAIN_STATION' | 'SIDE_STATION' | 'COLD_STATION';

export type MenuCategory =
  | 'BROTH NOODLE'
  | 'DRY NOODLE'
  | 'DON SERIES'
  | 'YAKITORI'
  | 'SMALL PLATES'
  | 'JAPANESE PLATES'
  | 'SUSHI'
  | 'SWEET THINGS'
  | 'DRINKS';

export type OrderStatus = 'RECEIVED' | 'PREPARING' | 'READY_TO_SERVE' | 'COMPLETED';

export type PortalRoute = 'CUSTOMER' | 'TV' | 'KDS' | 'ADMIN';

export type CustomerSection = 'MENU' | 'LOCATION' | 'TRACKER';

export type AppRole = 'CUSTOMER' | 'KDS' | 'ADMIN';

export type StaffRole = 'ADMIN' | 'KDS';

export interface StaffMember {
  user_id: string;
  email: string;
  role: StaffRole;
  created_at: string;
}

export interface StaffInvite {
  email: string;
  role: StaffRole;
  created_at: string;
}

export type KitchenLoadLevel = 'RENDAH' | 'SEDANG' | 'PADAT';

export interface MenuVariant {
  label: string;
  price: number;
}

export interface MenuItem {
  id: string;
  slug: string;
  category: MenuCategory;
  station: StationId;
  name: string;
  japaneseName?: string;
  description: string;
  price: number;
  priceBadge?: string;
  variants?: MenuVariant[];
  prep_time_seconds: number;
  featured: boolean;
  available: boolean;
  isAddon?: boolean;
  image: string;
}

export interface CartItem {
  cartKey: string;
  menuItem: MenuItem;
  variantLabel?: string;
  unitPrice: number;
  quantity: number;
}

export interface OrderLineItem {
  menuId: string;
  name: string;
  variantLabel?: string;
  category: MenuCategory;
  station: StationId;
  price: number;
  unit_prep_seconds: number;
  batch_prep_seconds: number;
  quantity: number;
}

export interface OrderTimestamps {
  received_at: number;
  preparing_at?: number;
  ready_at?: number;
  completed_at?: number;
}

export interface KitchenOrder {
  id: string;
  table_number: number;
  status: OrderStatus;
  items: OrderLineItem[];
  notes: string;
  subtotal: number;
  ordered_at: number;
  estimated_ready_at: number;
  t_order_seconds: number;
  t_queue_seconds: number;
  t_total_seconds: number;
  timestamps: OrderTimestamps;
  source: 'SELF_ORDER' | 'ESB_WEBHOOK' | 'ESB_CASHIER';
}

export interface WaitEstimateBreakdown {
  stationSeconds: Record<StationId, number>;
  tOrderSeconds: number;
  tQueueSeconds: number;
  tTotalSeconds: number;
  estimatedReadyAt: number;
  activeOrderCount: number;
}

export interface EsbWebhookConfig {
  endpointUrl: string;
  webhookSecret: string;
  autoSyncEnabled: boolean;
  readyAutoHideMinutes: number;
}

export interface EsbOrderInputItem {
  menuId: string;
  quantity: number;
  variantLabel?: string;
}

export interface EsbOrderInput {
  orderId?: string;
  tableNumber: number;
  notes?: string;
  items: EsbOrderInputItem[];
  source?: 'ESB_WEBHOOK' | 'ESB_CASHIER';
}
