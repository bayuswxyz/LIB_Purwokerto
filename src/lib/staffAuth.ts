import type { StaffRole } from '../types';

export function normalizeStaffEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidStaffEmail(email: string): boolean {
  const normalized = normalizeStaffEmail(email);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
}

export function hasRequiredStaffRole(
  currentRole: StaffRole | null | undefined,
  allowedRoles: StaffRole[]
): boolean {
  if (!currentRole) return false;
  return allowedRoles.includes(currentRole);
}

export function getFriendlyAuthErrorMessage(rawMessage: string | undefined): string {
  if (!rawMessage) return 'Terjadi kendala autentikasi. Silakan coba lagi.';
  const lower = rawMessage.toLowerCase();

  if (lower.includes('invalid login credentials')) {
    return 'Email atau password salah. Periksa kembali kredensial akun staf Anda.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Email belum dikonfirmasi. Cek inbox email Anda atau konfirmasi user di Supabase Dashboard.';
  }
  if (lower.includes('user already registered')) {
    return 'Email ini sudah terdaftar. Silakan pindah ke mode Masuk (Login).';
  }
  if (lower.includes('password should be at least')) {
    return 'Password minimal 6 karakter.';
  }
  if (lower.includes('otp_expired') || lower.includes('email link is invalid or has expired')) {
    return 'Link konfirmasi email sudah kedaluwarsa atau sudah terpakai (sering terjadi jika link dipindai otomatis oleh antivirus/email atau dibuka 2x). Silakan kirim ulang email konfirmasi atau langsung masuk jika akun sudah terverifikasi.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.';
  }
  if (lower.includes('network') || lower.includes('failed to fetch')) {
    return 'Gagal terhubung ke server autentikasi. Periksa koneksi internet Anda.';
  }
  return rawMessage;
}

export function buildStaffAuthRedirectUrl(origin: string, pathname: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const cleanPath = pathname.startsWith('/kds') ? '/kds' : '/admin';
  return `${cleanOrigin}${cleanPath}`;
}

export function parseAuthUrlError(search: string, hash: string): string | null {
  const rawHash = hash.startsWith('#') ? hash.slice(1) : hash;
  const rawSearch = search.startsWith('?') ? search.slice(1) : search;

  for (const segment of [rawHash, rawSearch]) {
    if (!segment) continue;
    const params = new URLSearchParams(segment);
    const errorCode = params.get('error_code');
    const errorDesc = params.get('error_description');
    const error = params.get('error');

    if (errorCode || errorDesc || error) {
      return getFriendlyAuthErrorMessage(errorCode || errorDesc || error || undefined);
    }
  }
  return null;
}
