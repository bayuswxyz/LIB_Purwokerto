import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStaffAuthRedirectUrl,
  getFriendlyAuthErrorMessage,
  hasRequiredStaffRole,
  isValidStaffEmail,
  normalizeStaffEmail,
  parseAuthUrlError,
} from './staffAuth';

test('normalizeStaffEmail and isValidStaffEmail validate emails properly', () => {
  assert.equal(normalizeStaffEmail('  Admin@Lib.ID '), 'admin@lib.id');
  assert.equal(isValidStaffEmail('dapur@lib-purwokerto.id'), true);
  assert.equal(isValidStaffEmail('not-an-email'), false);
  assert.equal(isValidStaffEmail(''), false);
});

test('hasRequiredStaffRole enforces ADMIN and KDS permissions', () => {
  assert.equal(hasRequiredStaffRole(null, ['KDS', 'ADMIN']), false);
  assert.equal(hasRequiredStaffRole('KDS', ['KDS', 'ADMIN']), true);
  assert.equal(hasRequiredStaffRole('KDS', ['ADMIN']), false);
  assert.equal(hasRequiredStaffRole('ADMIN', ['ADMIN']), true);
  assert.equal(hasRequiredStaffRole('ADMIN', ['KDS', 'ADMIN']), true);
});

test('getFriendlyAuthErrorMessage maps Supabase errors to clear Indonesian messages', () => {
  assert.match(getFriendlyAuthErrorMessage('Invalid login credentials'), /Email atau password salah/i);
  assert.match(getFriendlyAuthErrorMessage('Email not confirmed'), /belum dikonfirmasi/i);
  assert.match(getFriendlyAuthErrorMessage('User already registered'), /sudah terdaftar/i);
  assert.match(getFriendlyAuthErrorMessage('otp_expired'), /kedaluwarsa atau sudah terpakai/i);
});

test('parseAuthUrlError parses Supabase hash error redirects and buildStaffAuthRedirectUrl normalizes portal path', () => {
  const err = parseAuthUrlError(
    '',
    '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired&sb='
  );
  assert.ok(err);
  assert.match(err, /kedaluwarsa atau sudah terpakai/i);
  assert.equal(parseAuthUrlError('', ''), null);

  assert.equal(
    buildStaffAuthRedirectUrl('https://lib-resto.vercel.app/', '/admin'),
    'https://lib-resto.vercel.app/admin'
  );
  assert.equal(
    buildStaffAuthRedirectUrl('https://lib-resto.vercel.app', '/kds'),
    'https://lib-resto.vercel.app/kds'
  );
});
