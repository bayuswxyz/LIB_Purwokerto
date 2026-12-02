import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidSupabaseUrl,
  mapMenuItemToRow,
  mapOrderToRow,
  mapRowToMenuItem,
  mapRowToOrder,
  removeById,
  resolveSupabaseEnv,
  upsertById,
} from './supabaseMappers';
import { INITIAL_MENU_ITEMS, createInitialSeedOrders } from '../data/initialMenuData';

test('resolveSupabaseEnv validates URL and key cleanly', () => {
  assert.equal(isValidSupabaseUrl('https://demo.supabase.co'), true);
  assert.equal(isValidSupabaseUrl('not-a-url'), false);
  assert.equal(isValidSupabaseUrl(''), false);

  const missing = resolveSupabaseEnv({ VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' });
  assert.equal(missing.configured, false);

  const valid = resolveSupabaseEnv({
    VITE_SUPABASE_URL: 'https://demo.supabase.co',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_demo',
  });
  assert.equal(valid.configured, true);
  assert.equal(valid.url, 'https://demo.supabase.co');
  assert.equal(valid.key, 'sb_publishable_demo');
});

test('mapMenuItemToRow and mapRowToMenuItem round-trip accurately', () => {
  const sample = INITIAL_MENU_ITEMS[0];
  const row = mapMenuItemToRow(sample, 3);
  assert.equal(row.sort_order, 3);
  assert.equal(row.japanese_name, sample.japaneseName ?? null);

  const restored = mapRowToMenuItem(row);
  assert.ok(restored);
  assert.equal(restored.id, sample.id);
  assert.equal(restored.name, sample.name);
  assert.equal(restored.prep_time_seconds, sample.prep_time_seconds);
  assert.equal(restored.available, sample.available);
});

test('mapOrderToRow and mapRowToOrder round-trip accurately and reject invalid rows', () => {
  const seed = createInitialSeedOrders(1_700_000_000_000)[0];
  const row = mapOrderToRow(seed);
  const restored = mapRowToOrder(row);

  assert.ok(restored);
  assert.equal(restored.id, seed.id);
  assert.equal(restored.table_number, seed.table_number);
  assert.equal(restored.status, seed.status);
  assert.equal(restored.items.length, seed.items.length);

  assert.equal(mapRowToOrder(null), null);
  assert.equal(mapRowToOrder({ id: 'ESB-1' }), null);
});

test('upsertById and removeById keep state deterministic for Realtime updates', () => {
  const initial = [{ id: 'a', val: 1 }, { id: 'b', val: 2 }];
  const updated = upsertById(initial, { id: 'b', val: 99 });
  assert.deepEqual(updated, [{ id: 'a', val: 1 }, { id: 'b', val: 99 }]);

  const inserted = upsertById(updated, { id: 'c', val: 3 });
  assert.equal(inserted.length, 3);

  const removed = removeById(inserted, 'a');
  assert.deepEqual(removed, [{ id: 'b', val: 99 }, { id: 'c', val: 3 }]);
});
