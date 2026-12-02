import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateItemPrepSeconds,
  calculateQueueWaitSeconds,
  calculateStationBreakdown,
  estimateCartWaitTime,
  getKitchenLoadStatus,
  getStationForCategory,
  sortOrdersChronological,
} from './waitTimeEngine';
import {
  buildEsbOrderFromPayload,
  findMatchingCustomerOrders,
  formatTablePad,
  getTvDisplayOrders,
  parseCustomerLookupParams,
  parsePortalRoute,
} from './portalRouting';
import { formatCountdownMMSS, formatDurationHuman, formatRupiah } from './formatters';
import {
  AMBIENCE_BANNERS,
  INITIAL_MENU_ITEMS,
  PEOPLE_LOVE_IDS,
  createInitialSeedOrders,
} from '../data/initialMenuData';
import type { KitchenOrder } from '../types';

test('L.I.B menu book contains all 9 categories, Japanese subtitles, variants, and structured image paths', () => {
  const categories = new Set(INITIAL_MENU_ITEMS.map((m) => m.category));
  assert.deepEqual(
    Array.from(categories).sort(),
    [
      'BROTH NOODLE',
      'DON SERIES',
      'DRINKS',
      'DRY NOODLE',
      'JAPANESE PLATES',
      'SMALL PLATES',
      'SUSHI',
      'SWEET THINGS',
      'YAKITORI',
    ]
  );

  const ids = new Set(INITIAL_MENU_ITEMS.map((m) => m.id));
  assert.equal(ids.size, INITIAL_MENU_ITEMS.length);

  for (const item of INITIAL_MENU_ITEMS) {
    assert.equal(item.image, `/images/menu/${item.slug}.jpg`);
  }

  assert.equal(AMBIENCE_BANNERS.HERO_BAR.image, '/images/ambience/hero-bar.jpg');
  assert.equal(AMBIENCE_BANNERS.DINING_ROOM.image, '/images/ambience/dining-room.jpg');
  assert.equal(AMBIENCE_BANNERS.CHOPSTICKS_COBALT.image, '/images/ambience/chopsticks-cobalt.jpg');
  assert.equal(AMBIENCE_BANNERS.RAMEN_FLATLAY.image, '/images/ambience/ramen-flatlay.jpg');
  assert.equal(AMBIENCE_BANNERS.YAKITORI_GRILL.image, '/images/ambience/yakitori-grill.jpg');
  assert.equal(AMBIENCE_BANNERS.SMALL_PLATES_BENCH.image, '/images/ambience/small-plates-bench.jpg');
  assert.equal(AMBIENCE_BANNERS.SUSHI_TABLE.image, '/images/ambience/sushi-table.jpg');
  assert.equal(AMBIENCE_BANNERS.DESSERT_COBALT.image, '/images/ambience/dessert-cobalt.jpg');
  assert.equal(AMBIENCE_BANNERS.DRINKS_TABLE.image, '/images/ambience/drinks-table.jpg');

  const curry = INITIAL_MENU_ITEMS.find((m) => m.name === 'LIB Curry Noodle');
  const roumian = INITIAL_MENU_ITEMS.find((m) => m.name === 'LIB Rou Mian');
  const hikarunara = INITIAL_MENU_ITEMS.find((m) => m.name === 'Hikarunara Don');
  const skin = INITIAL_MENU_ITEMS.find((m) => m.name === 'Skin');
  const salmonMayo = INITIAL_MENU_ITEMS.find((m) => m.name === 'Salmon Mayo Roll');

  assert.equal(curry?.price, 26000);
  assert.equal(curry?.japaneseName, 'カレーラーメン');
  assert.equal(roumian?.price, 26712);
  assert.equal(hikarunara?.price, 30888);
  assert.deepEqual(skin?.variants, [
    { label: '2 PCS', price: 12000 },
    { label: '6 PCS', price: 28000 },
  ]);
  assert.deepEqual(salmonMayo?.variants, [
    { label: '4 PCS', price: 28000 },
    { label: '6 PCS', price: 32000 },
  ]);

  const loveNames = PEOPLE_LOVE_IDS.map((id) => INITIAL_MENU_ITEMS.find((m) => m.id === id)?.name);
  assert.deepEqual(loveNames, ['Ocha Tea', 'LIB Spicy Tang Mian', 'LIB Curry Noodle']);

  assert.equal(getStationForCategory('BROTH NOODLE'), 'MAIN_STATION');
  assert.equal(getStationForCategory('DRY NOODLE'), 'MAIN_STATION');
  assert.equal(getStationForCategory('DON SERIES'), 'MAIN_STATION');
  assert.equal(getStationForCategory('YAKITORI'), 'SIDE_STATION');
  assert.equal(getStationForCategory('SMALL PLATES'), 'SIDE_STATION');
  assert.equal(getStationForCategory('JAPANESE PLATES'), 'SIDE_STATION');
  assert.equal(getStationForCategory('SUSHI'), 'COLD_STATION');
  assert.equal(getStationForCategory('SWEET THINGS'), 'COLD_STATION');
  assert.equal(getStationForCategory('DRINKS'), 'COLD_STATION');
});

test('batch efficiency alpha = 0.65 calculates exact PRD example', () => {
  assert.equal(calculateItemPrepSeconds(180, 1), 180);
  assert.equal(calculateItemPrepSeconds(180, 2), 297);
  assert.equal(calculateItemPrepSeconds(99, 3), 229);
  assert.equal(calculateItemPrepSeconds(180, 0), 0);
});

test('parallel station calculation uses critical path MAX across stations', () => {
  const { stationSeconds, tOrderSeconds } = calculateStationBreakdown([
    { station: 'MAIN_STATION', unitSeconds: 180, quantity: 2 },
    { station: 'SIDE_STATION', unitSeconds: 373, quantity: 1 },
    { station: 'COLD_STATION', unitSeconds: 60, quantity: 2 },
  ]);

  assert.equal(stationSeconds.MAIN_STATION, 297);
  assert.equal(stationSeconds.SIDE_STATION, 373);
  assert.equal(stationSeconds.COLD_STATION, 99);
  assert.equal(tOrderSeconds, 373);
});

test('queue wait time sums remaining seconds of active orders divided by 2', () => {
  const now = 1_700_000_000_000;
  const mockOrders: KitchenOrder[] = [
    {
      id: '#ESB-20261201-0001',
      table_number: 1,
      status: 'PREPARING',
      items: [],
      notes: '',
      subtotal: 26000,
      ordered_at: now - 60_000,
      estimated_ready_at: now + 120_000,
      t_order_seconds: 180,
      t_queue_seconds: 0,
      t_total_seconds: 180,
      timestamps: { received_at: now - 60_000 },
      source: 'ESB_WEBHOOK',
    },
    {
      id: '#ESB-20261201-0002',
      table_number: 2,
      status: 'RECEIVED',
      items: [],
      notes: '',
      subtotal: 26000,
      ordered_at: now - 10_000,
      estimated_ready_at: now + 240_000,
      t_order_seconds: 250,
      t_queue_seconds: 0,
      t_total_seconds: 250,
      timestamps: { received_at: now - 10_000 },
      source: 'ESB_WEBHOOK',
    },
    {
      id: '#ESB-20261201-0003',
      table_number: 3,
      status: 'READY_TO_SERVE',
      items: [],
      notes: '',
      subtotal: 16000,
      ordered_at: now - 300_000,
      estimated_ready_at: now + 60_000,
      t_order_seconds: 180,
      t_queue_seconds: 0,
      t_total_seconds: 180,
      timestamps: { received_at: now - 300_000 },
      source: 'ESB_WEBHOOK',
    },
  ];

  const queue = calculateQueueWaitSeconds(mockOrders, now);
  assert.equal(queue.activeOrderCount, 2);
  assert.equal(queue.tQueueSeconds, 180);

  const curry = INITIAL_MENU_ITEMS[2];
  const estimate = estimateCartWaitTime(
    [{ cartKey: curry.id, menuItem: curry, unitPrice: curry.price, quantity: 1 }],
    mockOrders,
    now
  );
  assert.equal(estimate.tOrderSeconds, 180);
  assert.equal(estimate.tQueueSeconds, 180);
  assert.equal(estimate.tTotalSeconds, 360);
  assert.equal(estimate.estimatedReadyAt, now + 360_000);
});

test('kitchen load status thresholds and formatters work accurately', () => {
  assert.equal(getKitchenLoadStatus(120).level, 'RENDAH');
  assert.equal(getKitchenLoadStatus(180).level, 'SEDANG');
  assert.equal(getKitchenLoadStatus(480).level, 'PADAT');

  assert.equal(formatCountdownMMSS(297), '04:57');
  assert.equal(formatCountdownMMSS(-5), '00:00');
  assert.equal(formatDurationHuman(180), '3 mnt');
  assert.equal(formatDurationHuman(99), '1 mnt 39 dtk');
  assert.equal(formatRupiah(26712), 'Rp26.712');
  assert.equal(formatTablePad(5), '05');
  assert.equal(formatTablePad(12), '12');
});

test('orders sort chronologically ascending by ordered_at', () => {
  const base: KitchenOrder = {
    id: 'a',
    table_number: 1,
    status: 'RECEIVED',
    items: [],
    notes: '',
    subtotal: 0,
    ordered_at: 200,
    estimated_ready_at: 300,
    t_order_seconds: 100,
    t_queue_seconds: 0,
    t_total_seconds: 100,
    timestamps: { received_at: 200 },
    source: 'ESB_CASHIER',
  };
  const sorted = sortOrdersChronological([
    { ...base, id: 'late', ordered_at: 500 },
    { ...base, id: 'early', ordered_at: 100 },
    { ...base, id: 'mid', ordered_at: 300 },
  ]);
  assert.deepEqual(
    sorted.map((o) => o.id),
    ['early', 'mid', 'late']
  );
});

test('portal routing resolves all 4 isolated routes including aliases', () => {
  assert.equal(parsePortalRoute('/'), 'CUSTOMER');
  assert.equal(parsePortalRoute(''), 'CUSTOMER');
  assert.equal(parsePortalRoute('/tv'), 'TV');
  assert.equal(parsePortalRoute('/layar/'), 'TV');
  assert.equal(parsePortalRoute('/dapur'), 'KDS');
  assert.equal(parsePortalRoute('/kds'), 'KDS');
  assert.equal(parsePortalRoute('/admin'), 'ADMIN');
  assert.equal(parsePortalRoute('/ADMIN/'), 'ADMIN');
});

test('customer URL query params and ESB order lookup work for ?meja=05 and ?order=ESB-102', () => {
  assert.deepEqual(parseCustomerLookupParams('?meja=05'), { meja: 5, order: null });
  assert.deepEqual(parseCustomerLookupParams('?order=ESB-102'), { meja: null, order: 'ESB-102' });
  assert.deepEqual(parseCustomerLookupParams('?meja=12&order=ESB-205'), {
    meja: 12,
    order: 'ESB-205',
  });
  assert.deepEqual(parseCustomerLookupParams(''), { meja: null, order: null });

  const now = 1_700_000_000_000;
  const seed = createInitialSeedOrders(now);

  const byTable = findMatchingCustomerOrders(seed, '05');
  assert.equal(byTable.length, 1);
  assert.equal(byTable[0].id, 'ESB-101');

  const byTableLabel = findMatchingCustomerOrders(seed, 'Meja 8');
  assert.equal(byTableLabel.length, 1);
  assert.equal(byTableLabel[0].id, 'ESB-102');

  const byOrderCode = findMatchingCustomerOrders(seed, 'esb-102');
  assert.equal(byOrderCode.length, 1);
  assert.equal(byOrderCode[0].table_number, 8);
});

test('TV queue display splits cooking vs ready orders and auto-hides expired ready tickets', () => {
  const now = 1_700_000_000_000;
  const seed = createInitialSeedOrders(now);

  const freshTv = getTvDisplayOrders(seed, now, 4 * 60 * 1000);
  assert.deepEqual(
    freshTv.cookingOrders.map((o) => o.id),
    ['ESB-101', 'ESB-102']
  );
  assert.deepEqual(
    freshTv.readyOrders.map((o) => o.id),
    ['ESB-103']
  );

  // Simulate 5 minutes later -> ESB-103 (ready at now - 30s) exceeds 4m TTL and hides
  const laterTv = getTvDisplayOrders(seed, now + 5 * 60 * 1000, 4 * 60 * 1000);
  assert.equal(laterTv.readyOrders.length, 0);
});

test('buildEsbOrderFromPayload computes parallel prep and queue wait accurately', () => {
  const now = 1_700_000_000_000;
  const seed = createInitialSeedOrders(now);
  const built = buildEsbOrderFromPayload(
    {
      orderId: 'ESB-200',
      tableNumber: 11,
      notes: 'Pedas sedang',
      items: [
        { menuId: 'lib-broth-curry', quantity: 2 },
        { menuId: 'lib-drinks-ocha', quantity: 1 },
      ],
      source: 'ESB_CASHIER',
    },
    INITIAL_MENU_ITEMS,
    seed,
    now,
    200
  );

  assert.ok(built);
  assert.equal(built.id, 'ESB-200');
  assert.equal(built.table_number, 11);
  assert.equal(built.t_order_seconds, 297);
  assert.equal(built.status, 'RECEIVED');
  assert.equal(built.estimated_ready_at, now + (built.t_queue_seconds + built.t_order_seconds) * 1000);
});
