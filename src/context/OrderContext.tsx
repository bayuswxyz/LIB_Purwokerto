import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CustomerSection,
  EsbOrderInput,
  EsbWebhookConfig,
  KitchenOrder,
  MenuItem,
  OrderStatus,
  PortalRoute,
} from '../types';
import { INITIAL_MENU_ITEMS, createInitialSeedOrders } from '../data/initialMenuData';
import {
  calculateQueueWaitSeconds,
  getKitchenLoadStatus,
} from '../utils/waitTimeEngine';
import {
  buildEsbOrderFromPayload,
  findMatchingCustomerOrders,
  parseCustomerLookupParams,
  parsePortalRoute,
} from '../utils/portalRouting';
import { APP_SETTINGS_ROW_ID, isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  mapMenuItemToRow,
  mapOrderToRow,
  mapRowToMenuItem,
  mapRowToOrder,
  removeById,
  upsertById,
} from '../lib/supabaseMappers';
import { useStaffAuth } from './StaffAuthContext';

const STORAGE_KEY = 'lib_ramen_purwokerto_state_v4';
const BROADCAST_CHANNEL_NAME = 'lib_ramen_purwokerto_sync_v4';

const DEFAULT_ESB_CONFIG: EsbWebhookConfig = {
  endpointUrl: 'https://pos.esb.co.id/api/v1/webhooks/lib-purwokerto',
  webhookSecret: 'esb_live_lib_pwt_98a2f',
  autoSyncEnabled: true,
  readyAutoHideMinutes: 4,
};

interface PersistedState {
  menuItems: MenuItem[];
  orders: KitchenOrder[];
  orderSequence: number;
  esbConfig: EsbWebhookConfig;
}

interface ToastMessage {
  id: string;
  message: string;
  tone: 'neutral' | 'success' | 'warning';
}

interface OrderContextValue {
  portalRoute: PortalRoute;
  customerSection: CustomerSection;
  setCustomerSection: (section: CustomerSection) => void;
  customerLookupQuery: string;
  setCustomerLookupQuery: (query: string) => void;
  customerTableParam: number | null;
  activeCustomerOrderId: string | null;
  setActiveCustomerOrderId: (id: string | null) => void;
  matchedCustomerOrders: KitchenOrder[];
  activeCustomerOrder: KitchenOrder | null;
  searchCustomerOrder: (query: string) => KitchenOrder[];
  menuItems: MenuItem[];
  orders: KitchenOrder[];
  esbConfig: EsbWebhookConfig;
  updateEsbConfig: (patch: Partial<EsbWebhookConfig>) => void;
  nowMs: number;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (message: string, tone?: ToastMessage['tone']) => void;
  updateOrderStatus: (orderId: string, nextStatus: OrderStatus) => void;
  updateMenuItem: (menuId: string, patch: Partial<Pick<MenuItem, 'prep_time_seconds' | 'available'>>) => void;
  createManualEsbOrder: (input: EsbOrderInput) => KitchenOrder | null;
  ingestEsbWebhookPayload: (jsonText: string) => { ok: boolean; order?: KitchenOrder; error?: string };
  simulateEsbWebhookOrder: () => KitchenOrder;
  resetDemoState: () => void;
  notifyWaiter: (orderId: string, tableNumber: number) => void;
  kitchenPulse: {
    activeOrderCount: number;
    tQueueSeconds: number;
    load: ReturnType<typeof getKitchenLoadStatus>;
  };
}

const OrderContext = createContext<OrderContextValue | null>(null);

function loadInitialPersistedState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(parsed.menuItems) && parsed.menuItems.length > 0 && Array.isArray(parsed.orders)) {
        return {
          menuItems: parsed.menuItems,
          orders: parsed.orders,
          orderSequence: typeof parsed.orderSequence === 'number' ? parsed.orderSequence : 104,
          esbConfig: parsed.esbConfig ? { ...DEFAULT_ESB_CONFIG, ...parsed.esbConfig } : DEFAULT_ESB_CONFIG,
        };
      }
    }
  } catch {
    // Fallback to seed state
  }
  return {
    menuItems: INITIAL_MENU_ITEMS,
    orders: createInitialSeedOrders(Date.now()),
    orderSequence: 104,
    esbConfig: DEFAULT_ESB_CONFIG,
  };
}

export function OrderProvider({ children }: { children: React.ReactNode }) {
  const [persisted, setPersisted] = useState<PersistedState>(() => loadInitialPersistedState());
  const [portalRoute, setPortalRoute] = useState<PortalRoute>(() =>
    typeof window !== 'undefined' ? parsePortalRoute(window.location.pathname) : 'CUSTOMER'
  );

  const initialLookup = useMemo(() => {
    if (typeof window === 'undefined') {
      return { meja: null, order: null };
    }
    return parseCustomerLookupParams(window.location.search);
  }, []);

  const [customerSection, setCustomerSection] = useState<CustomerSection>(() => {
    if (initialLookup.meja !== null || initialLookup.order !== null) {
      return 'TRACKER';
    }
    if (typeof window !== 'undefined' && window.location.hash === '#lokasi-ulasan') {
      return 'LOCATION';
    }
    return 'MENU';
  });
  const [customerTableParam, setCustomerTableParam] = useState<number | null>(initialLookup.meja);
  const [customerLookupQuery, setCustomerLookupQuery] = useState<string>(
    () => initialLookup.order ?? (initialLookup.meja !== null ? String(initialLookup.meja).padStart(2, '0') : '')
  );
  const [activeCustomerOrderId, setActiveCustomerOrderId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const { staffMember } = useStaffAuth();
  const staffRole = staffMember?.role ?? null;
  const staffRoleRef = useRef(staffRole);
  staffRoleRef.current = staffRole;

  const channelRef = useRef<BroadcastChannel | null>(null);
  const ignoreNextBroadcastRef = useRef(false);
  const persistedRef = useRef<PersistedState>(persisted);
  persistedRef.current = persisted;
  const warnedSupabaseRef = useRef(false);
  const pendingWritesRef = useRef(0);

  const reportSupabaseIssue = useCallback((contextLabel: string, error: unknown) => {
    if (!warnedSupabaseRef.current) {
      warnedSupabaseRef.current = true;
      console.warn(`[L.I.B Supabase] ${contextLabel}:`, error);
    }
  }, []);

  const syncFromSupabase = useCallback(async (): Promise<boolean> => {
    if (!isSupabaseConfigured || !supabase) return false;
    if (pendingWritesRef.current > 0) return true;

    const currentStaffRole = staffRoleRef.current;

    try {
      const [menuRes, ordersRes, settingsRes] = await Promise.all([
        supabase.from('lib_menu_items').select('*').order('sort_order', { ascending: true }),
        supabase.from('lib_orders').select('*').order('ordered_at', { ascending: true }),
        currentStaffRole
          ? supabase
              .from('lib_app_settings')
              .select('*')
              .eq('id', APP_SETTINGS_ROW_ID)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);

      if (menuRes.error) {
        reportSupabaseIssue('Gagal membaca lib_menu_items', menuRes.error);
        return false;
      }
      if (ordersRes.error) {
        reportSupabaseIssue('Gagal membaca lib_orders', ordersRes.error);
        return false;
      }
      if (settingsRes.error && currentStaffRole) {
        reportSupabaseIssue('Gagal membaca lib_app_settings', settingsRes.error);
        return false;
      }

      if (pendingWritesRef.current > 0) return true;

      const menuRows = menuRes.data ?? [];
      if (menuRows.length === 0) {
        if (currentStaffRole !== 'ADMIN') {
          return true;
        }

        const seedOrders = createInitialSeedOrders(Date.now());
        const seedMenuRows = INITIAL_MENU_ITEMS.map((item, idx) => mapMenuItemToRow(item, idx));
        const seedOrderRows = seedOrders.map(mapOrderToRow);

        const [menuSeedRes, orderSeedRes, settingsSeedRes] = await Promise.all([
          supabase.from('lib_menu_items').upsert(seedMenuRows, { onConflict: 'id', ignoreDuplicates: true }),
          supabase.from('lib_orders').upsert(seedOrderRows, { onConflict: 'id', ignoreDuplicates: true }),
          supabase.from('lib_app_settings').upsert(
            {
              id: APP_SETTINGS_ROW_ID,
              order_sequence: 104,
              esb_config: DEFAULT_ESB_CONFIG,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'id', ignoreDuplicates: true }
          ),
        ]);

        if (menuSeedRes.error || orderSeedRes.error || settingsSeedRes.error) {
          reportSupabaseIssue(
            'Gagal melakukan seed awal ke Supabase',
            menuSeedRes.error ?? orderSeedRes.error ?? settingsSeedRes.error
          );
          return false;
        }

        ignoreNextBroadcastRef.current = true;
        setPersisted({
          menuItems: INITIAL_MENU_ITEMS,
          orders: seedOrders,
          orderSequence: 104,
          esbConfig: DEFAULT_ESB_CONFIG,
        });
        return true;
      }

      const mappedMenu = menuRows
        .map(mapRowToMenuItem)
        .filter((item): item is MenuItem => item !== null);
      const mappedOrders = (ordersRes.data ?? [])
        .map(mapRowToOrder)
        .filter((order): order is KitchenOrder => order !== null);

      const settingsRow = settingsRes.data as {
        order_sequence?: number;
        esb_config?: Partial<EsbWebhookConfig>;
      } | null;

      setPersisted((prev) => {
        const next: PersistedState = {
          menuItems: mappedMenu.length > 0 ? mappedMenu : prev.menuItems,
          orders: mappedOrders,
          orderSequence:
            typeof settingsRow?.order_sequence === 'number'
              ? settingsRow.order_sequence
              : prev.orderSequence,
          esbConfig: settingsRow?.esb_config
            ? { ...DEFAULT_ESB_CONFIG, ...settingsRow.esb_config }
            : prev.esbConfig,
        };
        if (JSON.stringify(prev) === JSON.stringify(next)) {
          return prev;
        }
        ignoreNextBroadcastRef.current = true;
        return next;
      });
      return true;
    } catch (err) {
      reportSupabaseIssue('Sinkronisasi awal gagal', err);
      return false;
    }
  }, [reportSupabaseIssue]);

  useEffect(() => {
    const handlePopState = () => {
      setPortalRoute(parsePortalRoute(window.location.pathname));
      const params = parseCustomerLookupParams(window.location.search);
      setCustomerTableParam(params.meja);
      if (params.order) {
        setCustomerLookupQuery(params.order);
        setCustomerSection('TRACKER');
      } else if (params.meja !== null) {
        setCustomerLookupQuery(String(params.meja).padStart(2, '0'));
        setCustomerSection('TRACKER');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      channelRef.current = ch;
      ch.onmessage = (event) => {
        const incoming = event.data as PersistedState | undefined;
        if (incoming && Array.isArray(incoming.menuItems) && Array.isArray(incoming.orders)) {
          ignoreNextBroadcastRef.current = true;
          setPersisted(incoming);
        }
      };
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as PersistedState;
          if (Array.isArray(parsed.menuItems) && Array.isArray(parsed.orders)) {
            ignoreNextBroadcastRef.current = true;
            setPersisted(parsed);
          }
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      channelRef.current?.close();
    };
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    const client = supabase;
    let cancelled = false;
    let realtimeChannel: ReturnType<typeof client.channel> | null = null;

    const attachRealtimeChannel = () => {
      if (cancelled || realtimeChannel) return;

      const channel = client
        .channel(`lib-purwokerto-realtime-${staffRole ?? 'public'}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'lib_orders' },
          (payload) => {
            if (payload.eventType === 'DELETE') {
              const deletedId = (payload.old as { id?: string } | null)?.id;
              if (deletedId) {
                ignoreNextBroadcastRef.current = true;
                setPersisted((prev) => ({
                  ...prev,
                  orders: removeById(prev.orders, deletedId),
                }));
              }
              return;
            }

            const mapped = mapRowToOrder(payload.new);
            if (mapped) {
              ignoreNextBroadcastRef.current = true;
              setPersisted((prev) => ({
                ...prev,
                orders: upsertById(prev.orders, mapped),
              }));
            }
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'lib_menu_items' },
          (payload) => {
            if (payload.eventType === 'DELETE') {
              const deletedId = (payload.old as { id?: string } | null)?.id;
              if (deletedId) {
                ignoreNextBroadcastRef.current = true;
                setPersisted((prev) => ({
                  ...prev,
                  menuItems: removeById(prev.menuItems, deletedId),
                }));
              }
              return;
            }

            const mapped = mapRowToMenuItem(payload.new);
            if (mapped) {
              ignoreNextBroadcastRef.current = true;
              setPersisted((prev) => ({
                ...prev,
                menuItems: upsertById(prev.menuItems, mapped),
              }));
            }
          }
        );

      if (staffRole) {
        channel.on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'lib_app_settings' },
          (payload) => {
            const rec = payload.new as {
              order_sequence?: number;
              esb_config?: Partial<EsbWebhookConfig>;
            } | null;
            if (!rec) return;
            ignoreNextBroadcastRef.current = true;
            setPersisted((prev) => ({
              ...prev,
              orderSequence:
                typeof rec.order_sequence === 'number' ? rec.order_sequence : prev.orderSequence,
              esbConfig: rec.esb_config
                ? { ...DEFAULT_ESB_CONFIG, ...rec.esb_config }
                : prev.esbConfig,
            }));
          }
        );
      }

      realtimeChannel = channel.subscribe();
    };

    const syncAndEnsureRealtime = async () => {
      const ok = await syncFromSupabase();
      if (!cancelled && ok) {
        attachRealtimeChannel();
      }
    };

    void syncAndEnsureRealtime();

    const pollTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncAndEnsureRealtime();
      }
    }, 3000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncAndEnsureRealtime();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(pollTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (realtimeChannel) {
        void client.removeChannel(realtimeChannel);
      }
    };
  }, [syncFromSupabase, staffRole]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
    } catch {
      // ignore
    }
    if (ignoreNextBroadcastRef.current) {
      ignoreNextBroadcastRef.current = false;
      return;
    }
    channelRef.current?.postMessage(persisted);
  }, [persisted]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((message: string, tone: ToastMessage['tone'] = 'neutral') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const updateOrderStatus = useCallback(
    (orderId: string, nextStatus: OrderStatus) => {
      const now = Date.now();
      const targetOrder = persistedRef.current.orders.find((o) => o.id === orderId);
      const nextTimestamps = { ...(targetOrder?.timestamps ?? { received_at: now }) };
      if (nextStatus === 'PREPARING' && !nextTimestamps.preparing_at) {
        nextTimestamps.preparing_at = now;
      }
      if (nextStatus === 'READY_TO_SERVE' && !nextTimestamps.ready_at) {
        if (!nextTimestamps.preparing_at) nextTimestamps.preparing_at = now;
        nextTimestamps.ready_at = now;
      }
      if (nextStatus === 'COMPLETED' && !nextTimestamps.completed_at) {
        if (!nextTimestamps.ready_at) nextTimestamps.ready_at = now;
        nextTimestamps.completed_at = now;
      }

      setPersisted((prev) => ({
        ...prev,
        orders: prev.orders.map((order) => {
          if (order.id !== orderId) return order;
          return {
            ...order,
            status: nextStatus,
            timestamps: nextTimestamps,
          };
        }),
      }));

      if (isSupabaseConfigured && supabase) {
        const client = supabase;
        void (async () => {
          pendingWritesRef.current += 1;
          try {
            const { error } = await client
              .from('lib_orders')
              .update({
                status: nextStatus,
                timestamps: nextTimestamps,
                updated_at: new Date().toISOString(),
              })
              .eq('id', orderId);
            if (error) reportSupabaseIssue('Gagal memperbarui status order', error);
          } finally {
            pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
          }
        })();
      }
    },
    [reportSupabaseIssue]
  );

  const updateMenuItem = useCallback(
    (menuId: string, patch: Partial<Pick<MenuItem, 'prep_time_seconds' | 'available'>>) => {
      setPersisted((prev) => ({
        ...prev,
        menuItems: prev.menuItems.map((item) =>
          item.id === menuId ? { ...item, ...patch } : item
        ),
      }));

      if (isSupabaseConfigured && supabase) {
        const client = supabase;
        void (async () => {
          pendingWritesRef.current += 1;
          try {
            const { error } = await client
              .from('lib_menu_items')
              .update({
                ...patch,
                updated_at: new Date().toISOString(),
              })
              .eq('id', menuId);
            if (error) reportSupabaseIssue('Gagal memperbarui menu', error);
          } finally {
            pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
          }
        })();
      }
    },
    [reportSupabaseIssue]
  );

  const updateEsbConfig = useCallback(
    (patch: Partial<EsbWebhookConfig>) => {
      const nextConfig = { ...persistedRef.current.esbConfig, ...patch };
      const currentSeq = persistedRef.current.orderSequence;

      setPersisted((prev) => ({
        ...prev,
        esbConfig: nextConfig,
      }));

      if (isSupabaseConfigured && supabase) {
        const client = supabase;
        void (async () => {
          pendingWritesRef.current += 1;
          try {
            const { error } = await client.from('lib_app_settings').upsert(
              {
                id: APP_SETTINGS_ROW_ID,
                order_sequence: currentSeq,
                esb_config: nextConfig,
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'id' }
            );
            if (error) reportSupabaseIssue('Gagal memperbarui pengaturan ESB', error);
          } finally {
            pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
          }
        })();
      }
    },
    [reportSupabaseIssue]
  );

  const persistNewOrderToSupabase = useCallback(
    (order: KitchenOrder, nextSequence: number, esbConfig: EsbWebhookConfig) => {
      if (!isSupabaseConfigured || !supabase) return;
      const client = supabase;
      void (async () => {
        pendingWritesRef.current += 1;
        try {
          const [orderRes, settingsRes] = await Promise.all([
            client.from('lib_orders').upsert(
              {
                ...mapOrderToRow(order),
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'id' }
            ),
            client.from('lib_app_settings').upsert(
              {
                id: APP_SETTINGS_ROW_ID,
                order_sequence: nextSequence,
                esb_config: esbConfig,
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'id' }
            ),
          ]);
          if (orderRes.error) reportSupabaseIssue('Gagal menyimpan order baru', orderRes.error);
          if (settingsRes.error) reportSupabaseIssue('Gagal memperbarui urutan order', settingsRes.error);
        } finally {
          pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
        }
      })();
    },
    [reportSupabaseIssue]
  );

  const createManualEsbOrder = useCallback(
    (input: EsbOrderInput): KitchenOrder | null => {
      const now = Date.now();
      const snapshot = persistedRef.current;
      const suggestedId =
        input.orderId && input.orderId.trim() !== ''
          ? input.orderId.trim()
          : `ESB-${snapshot.orderSequence}`;

      const built = buildEsbOrderFromPayload(
        { ...input, orderId: suggestedId },
        snapshot.menuItems,
        snapshot.orders,
        now,
        snapshot.orderSequence
      );

      if (!built) {
        pushToast('Pilih minimal 1 menu untuk membuat pesanan ESB.', 'warning');
        return null;
      }

      const nextSequence = snapshot.orderSequence + 1;
      setPersisted((prev) => ({
        ...prev,
        orders: [...prev.orders, built],
        orderSequence: prev.orderSequence + 1,
      }));
      persistNewOrderToSupabase(built, nextSequence, snapshot.esbConfig);
      pushToast(
        `Pesanan ${built.id} (Meja ${String(built.table_number).padStart(2, '0')}) masuk ke antrean dapur.`,
        'success'
      );
      return built;
    },
    [persistNewOrderToSupabase, pushToast]
  );

  const ingestEsbWebhookPayload = useCallback(
    (jsonText: string): { ok: boolean; order?: KitchenOrder; error?: string } => {
      try {
        const snapshot = persistedRef.current;
        const parsed = JSON.parse(jsonText) as Record<string, unknown>;
        const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
        const tableNumber = Number(parsed.table_number ?? parsed.tableNumber ?? 1);
        const orderId =
          typeof parsed.order_id === 'string'
            ? parsed.order_id
            : typeof parsed.orderId === 'string'
            ? parsed.orderId
            : `ESB-${snapshot.orderSequence}`;
        const notes = typeof parsed.notes === 'string' ? parsed.notes : '';

        const mappedItems = rawItems
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const rec = item as Record<string, unknown>;
            const menuId = String(rec.menuId ?? rec.menu_id ?? rec.slug ?? rec.name ?? '');
            const quantity = Number(rec.quantity ?? rec.qty ?? 1);
            const variantLabel =
              typeof rec.variantLabel === 'string'
                ? rec.variantLabel
                : typeof rec.variant === 'string'
                ? rec.variant
                : undefined;
            return { menuId, quantity, variantLabel };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x && x.menuId));

        const now = Date.now();
        const built = buildEsbOrderFromPayload(
          {
            orderId,
            tableNumber: Number.isNaN(tableNumber) ? 1 : tableNumber,
            notes,
            items: mappedItems,
            source: 'ESB_WEBHOOK',
          },
          snapshot.menuItems,
          snapshot.orders,
          now,
          snapshot.orderSequence
        );

        if (!built) {
          return { ok: false, error: 'Item menu pada payload JSON tidak dikenali atau kosong.' };
        }

        const nextSequence = snapshot.orderSequence + 1;
        setPersisted((prev) => ({
          ...prev,
          orders: [...prev.orders, built],
          orderSequence: prev.orderSequence + 1,
        }));
        persistNewOrderToSupabase(built, nextSequence, snapshot.esbConfig);
        pushToast(`Webhook ESB: ${built.id} (Meja ${built.table_number}) disinkronkan.`, 'success');
        return { ok: true, order: built };
      } catch {
        return { ok: false, error: 'Format JSON payload ESB tidak valid.' };
      }
    },
    [persistNewOrderToSupabase, pushToast]
  );

  const simulateEsbWebhookOrder = useCallback((): KitchenOrder => {
    const now = Date.now();
    const snapshot = persistedRef.current;
    const availableItems = snapshot.menuItems.filter((m) => m.available && !m.isAddon);
    const pool = availableItems.length > 0 ? availableItems : snapshot.menuItems;

    const mainPool = pool.filter((m) => m.station === 'MAIN_STATION');
    const sidePool = pool.filter((m) => m.station === 'SIDE_STATION');
    const coldPool = pool.filter((m) => m.station === 'COLD_STATION');

    const itemsInput: EsbOrderInput['items'] = [];
    if (mainPool.length > 0) {
      const pick = mainPool[Math.floor(Math.random() * mainPool.length)];
      itemsInput.push({ menuId: pick.id, quantity: Math.random() > 0.5 ? 2 : 1, variantLabel: pick.variants?.[0]?.label });
    }
    if (sidePool.length > 0 && Math.random() > 0.3) {
      const pick = sidePool[Math.floor(Math.random() * sidePool.length)];
      itemsInput.push({ menuId: pick.id, quantity: 1, variantLabel: pick.variants?.[0]?.label });
    }
    if (coldPool.length > 0) {
      const pick = coldPool[Math.floor(Math.random() * coldPool.length)];
      itemsInput.push({ menuId: pick.id, quantity: 1, variantLabel: pick.variants?.[0]?.label });
    }
    if (itemsInput.length === 0 && pool[0]) {
      itemsInput.push({ menuId: pool[0].id, quantity: 1 });
    }

    const tableNum = Math.floor(1 + Math.random() * 15);
    const sampleNotes = ['', 'Pedas level 2', 'Tanpa daun bawang', 'Kuah dipisah', 'Ekstra wijen'];
    const note = sampleNotes[Math.floor(Math.random() * sampleNotes.length)];
    const orderId = `ESB-${snapshot.orderSequence}`;

    const built = buildEsbOrderFromPayload(
      {
        orderId,
        tableNumber: tableNum,
        notes: note,
        items: itemsInput,
        source: 'ESB_WEBHOOK',
      },
      snapshot.menuItems,
      snapshot.orders,
      now,
      snapshot.orderSequence
    )!;

    const nextSequence = snapshot.orderSequence + 1;
    setPersisted((prev) => ({
      ...prev,
      orders: [...prev.orders, built],
      orderSequence: prev.orderSequence + 1,
    }));
    persistNewOrderToSupabase(built, nextSequence, snapshot.esbConfig);
    pushToast(`Webhook ESB: ${built.id} (Meja ${String(tableNum).padStart(2, '0')}) masuk antrean.`, 'success');
    return built;
  }, [persistNewOrderToSupabase, pushToast]);

  const resetDemoState = useCallback(() => {
    const seedOrders = createInitialSeedOrders(Date.now());
    const fresh: PersistedState = {
      menuItems: INITIAL_MENU_ITEMS,
      orders: seedOrders,
      orderSequence: 104,
      esbConfig: DEFAULT_ESB_CONFIG,
    };
    setPersisted(fresh);

    if (isSupabaseConfigured && supabase) {
      const client = supabase;
      void (async () => {
        pendingWritesRef.current += 1;
        try {
          await client.from('lib_orders').delete().neq('id', '');
          await Promise.all([
            client.from('lib_menu_items').upsert(
              INITIAL_MENU_ITEMS.map((item, idx) => mapMenuItemToRow(item, idx)),
              { onConflict: 'id' }
            ),
            client.from('lib_orders').upsert(
              seedOrders.map((order) => ({
                ...mapOrderToRow(order),
                updated_at: new Date().toISOString(),
              })),
              { onConflict: 'id' }
            ),
            client.from('lib_app_settings').upsert(
              {
                id: APP_SETTINGS_ROW_ID,
                order_sequence: 104,
                esb_config: DEFAULT_ESB_CONFIG,
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'id' }
            ),
          ]);
        } catch (err) {
          reportSupabaseIssue('Gagal mereset data demo di Supabase', err);
        } finally {
          pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
        }
      })();
    }

    pushToast('Data demo ESB & status menu dikembalikan ke kondisi awal.', 'neutral');
  }, [pushToast, reportSupabaseIssue]);

  const notifyWaiter = useCallback(
    (orderId: string, tableNumber: number) => {
      pushToast(
        `Notifikasi dikirim: Pelayan menuju Meja ${String(tableNumber).padStart(2, '0')} (${orderId}).`,
        'success'
      );
    },
    [pushToast]
  );

  const matchedCustomerOrders = useMemo(() => {
    if (customerLookupQuery.trim() === '' && customerTableParam === null) {
      return [];
    }
    return findMatchingCustomerOrders(persisted.orders, customerLookupQuery, customerTableParam);
  }, [persisted.orders, customerLookupQuery, customerTableParam]);

  const activeCustomerOrder = useMemo(() => {
    if (activeCustomerOrderId) {
      const direct = persisted.orders.find((o) => o.id === activeCustomerOrderId);
      if (direct) return direct;
    }
    if (matchedCustomerOrders.length > 0) {
      return matchedCustomerOrders[0];
    }
    return null;
  }, [activeCustomerOrderId, matchedCustomerOrders, persisted.orders]);

  const searchCustomerOrder = useCallback(
    (query: string): KitchenOrder[] => {
      const cleaned = query.trim();
      setCustomerLookupQuery(cleaned);
      setCustomerTableParam(null);
      const found = findMatchingCustomerOrders(persisted.orders, cleaned, null);
      if (found.length > 0) {
        setActiveCustomerOrderId(found[0].id);
      } else {
        setActiveCustomerOrderId(null);
      }
      setCustomerSection('TRACKER');
      return found;
    },
    [persisted.orders]
  );

  const kitchenPulse = useMemo(() => {
    const queue = calculateQueueWaitSeconds(persisted.orders, nowMs);
    return {
      activeOrderCount: queue.activeOrderCount,
      tQueueSeconds: queue.tQueueSeconds,
      load: getKitchenLoadStatus(queue.tQueueSeconds),
    };
  }, [persisted.orders, nowMs]);

  const value: OrderContextValue = {
    portalRoute,
    customerSection,
    setCustomerSection,
    customerLookupQuery,
    setCustomerLookupQuery,
    customerTableParam,
    activeCustomerOrderId,
    setActiveCustomerOrderId,
    matchedCustomerOrders,
    activeCustomerOrder,
    searchCustomerOrder,
    menuItems: persisted.menuItems,
    orders: persisted.orders,
    esbConfig: persisted.esbConfig,
    updateEsbConfig,
    nowMs,
    toasts,
    dismissToast,
    pushToast,
    updateOrderStatus,
    updateMenuItem,
    createManualEsbOrder,
    ingestEsbWebhookPayload,
    simulateEsbWebhookOrder,
    resetDemoState,
    notifyWaiter,
    kitchenPulse,
  };

  return <OrderContext.Provider value={value}>{children}</OrderContext.Provider>;
}

export function useOrderContext(): OrderContextValue {
  const ctx = useContext(OrderContext);
  if (!ctx) {
    throw new Error('useOrderContext must be used inside OrderProvider');
  }
  return ctx;
}
