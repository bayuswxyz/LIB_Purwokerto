import { useState, type FormEvent, type ReactNode } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useStaffAuth } from '../context/StaffAuthContext';
import { isSupabaseConfigured } from '../lib/supabase';
import { hasRequiredStaffRole, isValidStaffEmail } from '../lib/staffAuth';
import type { StaffRole } from '../types';

interface StaffAuthGateProps {
  allowedRoles: StaffRole[];
  portalTitle: string;
  portalSubtitle: string;
  children: ReactNode;
}

export function StaffAuthGate({
  allowedRoles,
  portalTitle,
  portalSubtitle,
  children,
}: StaffAuthGateProps) {
  const {
    loading,
    user,
    staffMember,
    anyStaffExists,
    schemaMissingError,
    authRedirectError,
    clearAuthRedirectError,
    signIn,
    signUp,
    resendConfirmation,
    signOut,
    claimInitialAdmin,
    refreshStaffProfile,
  } = useStaffAuth();

  const [mode, setMode] = useState<'LOGIN' | 'SIGNUP'>('LOGIN');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [canResendConfirmation, setCanResendConfirmation] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  if (!isSupabaseConfigured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F2EA] px-4 py-12 text-[#1C1B1A]">
        <div className="w-full max-w-md rounded-2xl border-2 border-[#0B2E78] bg-[#FAF7F0] p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#C8232C]/30 bg-[#F5F2EA] text-[#C8232C]">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="mt-4 text-xs font-bold uppercase tracking-widest text-[#A84A28]">
            {portalSubtitle}
          </p>
          <h1 className="font-condensed mt-1 text-3xl font-extrabold uppercase text-[#0B2E78]">
            Konfigurasi Supabase Diperlukan
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#3A2618]/80">
            Portal internal ini dilindungi login staf Supabase. Atur{' '}
            <code className="font-mono font-semibold text-[#0B2E78]">VITE_SUPABASE_URL</code> dan{' '}
            <code className="font-mono font-semibold text-[#0B2E78]">
              VITE_SUPABASE_PUBLISHABLE_KEY
            </code>{' '}
            pada environment untuk mengaktifkan autentikasi staf.
          </p>
          <a
            href="/"
            className="mt-6 inline-flex h-10 items-center justify-center rounded-lg border border-[#0B2E78]/30 bg-[#F5F2EA] px-4 text-xs font-semibold text-[#0B2E78] hover:border-[#0B2E78]"
          >
            Kembali ke Menu Pelanggan
          </a>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F2EA] px-4 py-12 text-[#1C1B1A]">
        <div className="w-full max-w-sm rounded-2xl border-2 border-[#0B2E78]/30 bg-[#FAF7F0] p-8 text-center">
          <RefreshCw
            className="mx-auto h-7 w-7 animate-spin text-[#0B2E78]"
            aria-hidden="true"
          />
          <p className="font-condensed mt-3 text-xl font-extrabold uppercase text-[#0B2E78]">
            Memeriksa Sesi Staf...
          </p>
          <p className="mt-1 text-xs text-[#3A2618]/75">
            Memverifikasi otorisasi portal L.I.B Purwokerto.
          </p>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    clearAuthRedirectError();

    if (!isValidStaffEmail(email)) {
      setErrorMsg('Masukkan alamat email staf yang valid.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password minimal 6 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      const res =
        mode === 'LOGIN' ? await signIn(email, password) : await signUp(email, password);
      if (!res.ok) {
        const msg = res.error ?? 'Gagal masuk. Silakan coba lagi.';
        setErrorMsg(msg);
        if (msg.toLowerCase().includes('konfirmasi')) {
          setCanResendConfirmation(true);
        }
      } else if (res.needsEmailConfirmation) {
        setInfoMsg(
          'Akun staf berhasil dibuat! Cek inbox email Anda untuk konfirmasi link, lalu masuk kembali.'
        );
        setCanResendConfirmation(true);
        setMode('LOGIN');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (!isValidStaffEmail(email)) {
      setErrorMsg('Isi kolom Email Staf terlebih dahulu untuk mengirim ulang link konfirmasi.');
      return;
    }
    setResending(true);
    setErrorMsg('');
    setInfoMsg('');
    clearAuthRedirectError();
    try {
      const res = await resendConfirmation(email);
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Gagal mengirim ulang email konfirmasi.');
      } else {
        setInfoMsg('Email konfirmasi baru telah dikirim! Cek inbox atau folder Spam Anda.');
      }
    } finally {
      setResending(false);
    }
  };

  const handleClaimAdmin = async () => {
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await claimInitialAdmin();
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Gagal mengaktifkan akun Admin pertama.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // 1. Not signed in
  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F2EA] px-4 py-12 text-[#1C1B1A]">
        <div className="w-full max-w-md rounded-2xl border-2 border-[#0B2E78] bg-[#FAF7F0] p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#0B2E78]/30 bg-[#F5F2EA] text-[#0B2E78]">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="mt-4 text-center text-xs font-bold uppercase tracking-widest text-[#A84A28]">
            {portalSubtitle}
          </p>
          <h1 className="font-condensed mt-1 text-center text-3xl font-extrabold uppercase text-[#0B2E78]">
            {portalTitle}
          </h1>
          <p className="mt-2 text-center text-xs text-[#3A2618]/80">
            {mode === 'LOGIN'
              ? 'Masuk menggunakan akun email & password staf L.I.B yang terdaftar.'
              : 'Daftarkan akun staf baru untuk aktivasi awal Admin atau akun undangan staf.'}
          </p>

          <div
            role="tablist"
            aria-label="Mode Autentikasi Staf"
            className="mt-5 grid grid-cols-2 gap-1.5 rounded-lg border border-[#0B2E78]/25 bg-[#F5F2EA] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'LOGIN'}
              onClick={() => {
                setMode('LOGIN');
                setErrorMsg('');
                setInfoMsg('');
              }}
              className={`h-9 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'LOGIN'
                  ? 'bg-[#0B2E78] text-[#FAF7F0]'
                  : 'text-[#3A2618]/80 hover:text-[#0B2E78]'
              }`}
            >
              Masuk Staf
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'SIGNUP'}
              onClick={() => {
                setMode('SIGNUP');
                setErrorMsg('');
                setInfoMsg('');
              }}
              className={`h-9 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'SIGNUP'
                  ? 'bg-[#0B2E78] text-[#FAF7F0]'
                  : 'text-[#3A2618]/80 hover:text-[#0B2E78]'
              }`}
            >
              Daftar Akun Baru
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="staff-email-input"
                className="block text-xs font-bold uppercase tracking-wider text-[#0B2E78]"
              >
                Email Staf
              </label>
              <div className="relative mt-1.5">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0B2E78]/60"
                  aria-hidden="true"
                />
                <input
                  id="staff-email-input"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@lib-purwokerto.com"
                  className="h-11 w-full rounded-lg border border-[#0B2E78]/30 bg-[#F5F2EA] pl-10 pr-4 text-sm text-[#1C1B1A] focus:border-[#0B2E78] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="staff-password-input"
                className="block text-xs font-bold uppercase tracking-wider text-[#0B2E78]"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <KeyRound
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0B2E78]/60"
                  aria-hidden="true"
                />
                <input
                  id="staff-password-input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'LOGIN' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="h-11 w-full rounded-lg border border-[#0B2E78]/30 bg-[#F5F2EA] pl-10 pr-10 text-sm text-[#1C1B1A] focus:border-[#0B2E78] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#0B2E78]/70 hover:text-[#0B2E78] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {(errorMsg || authRedirectError) && (
              <p
                role="alert"
                className="rounded-lg border border-[#C8232C]/30 bg-[#C8232C]/10 px-3 py-2 text-xs font-semibold text-[#C8232C]"
              >
                {errorMsg || authRedirectError}
              </p>
            )}

            {infoMsg && (
              <p className="rounded-lg border border-emerald-700/30 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                {infoMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0B2E78] text-sm font-semibold text-[#FAF7F0] transition-colors hover:bg-[#082259] disabled:opacity-60 cursor-pointer"
            >
              {mode === 'LOGIN' ? (
                <Lock className="h-4 w-4" aria-hidden="true" />
              ) : (
                <UserPlus className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {submitting
                  ? 'Memproses...'
                  : mode === 'LOGIN'
                  ? 'Masuk ke Portal Staf'
                  : 'Buat Akun Staf'}
              </span>
            </button>

            {(canResendConfirmation || Boolean(authRedirectError)) && (
              <button
                type="button"
                disabled={resending}
                onClick={() => void handleResendConfirmation()}
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-[#0B2E78]/30 bg-[#F5F2EA] text-xs font-semibold text-[#0B2E78] hover:border-[#0B2E78] disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{resending ? 'Mengirim Ulang...' : 'Kirim Ulang Email Konfirmasi'}</span>
              </button>
            )}
          </form>
        </div>
      </div>
    );
  }

  // 2. Schema migration hasn't been run yet
  if (schemaMissingError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F2EA] px-4 py-12 text-[#1C1B1A]">
        <div className="w-full max-w-lg rounded-2xl border-2 border-[#C8232C] bg-[#FAF7F0] p-8">
          <h1 className="font-condensed text-2xl font-extrabold uppercase text-[#C8232C]">
            Skema Keamanan Supabase Belum Diperbarui
          </h1>
          <p className="mt-2 text-sm text-[#3A2618]/85">{schemaMissingError}</p>
          <p className="mt-2 text-xs text-[#3A2618]/75">
            Masuk sebagai: <span className="font-mono font-semibold text-[#0B2E78]">{user.email}</span>
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => void refreshStaffProfile()}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#0B2E78] px-4 text-xs font-semibold text-[#FAF7F0] hover:bg-[#082259] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Coba Lagi</span>
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#C8232C]/40 bg-[#F5F2EA] px-4 text-xs font-semibold text-[#C8232C] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. Signed in, but not yet in lib_staff
  if (!staffMember) {
    if (!anyStaffExists) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F5F2EA] px-4 py-12 text-[#1C1B1A]">
          <div className="w-full max-w-md rounded-2xl border-2 border-[#0B2E78] bg-[#FAF7F0] p-8">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border-2 border-emerald-700/30 bg-emerald-50 text-emerald-700">
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="mt-4 text-center text-xs font-bold uppercase tracking-widest text-[#A84A28]">
              Setup Awal Outlet
            </p>
            <h1 className="font-condensed mt-1 text-center text-3xl font-extrabold uppercase text-[#0B2E78]">
              Aktivasi Admin Pertama
            </h1>
            <p className="mt-2 text-center text-xs leading-relaxed text-[#3A2618]/80">
              Belum ada akun Admin terdaftar di database. Jadikan{' '}
              <span className="font-mono font-semibold text-[#0B2E78]">{user.email}</span> sebagai
              Admin utama untuk mengelola order ESB, menu, dan akses staf dapur.
            </p>

            {errorMsg && (
              <p role="alert" className="mt-4 rounded-lg border border-[#C8232C]/30 bg-[#C8232C]/10 px-3 py-2 text-xs font-semibold text-[#C8232C]">
                {errorMsg}
              </p>
            )}

            <div className="mt-6 space-y-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleClaimAdmin()}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#C8232C] text-sm font-semibold text-white hover:bg-[#A61B23] disabled:opacity-60 cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>{submitting ? 'Mengaktifkan...' : 'Jadikan Akun Ini Admin Utama'}</span>
              </button>
              <button
                type="button"
                onClick={() => void signOut()}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#0B2E78]/30 bg-[#F5F2EA] text-xs font-semibold text-[#0B2E78] hover:border-[#0B2E78] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ganti Akun / Keluar</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F2EA] px-4 py-12 text-[#1C1B1A]">
        <div className="w-full max-w-md rounded-2xl border-2 border-[#C8232C] bg-[#FAF7F0] p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#C8232C]/30 bg-[#C8232C]/10 text-[#C8232C]">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-condensed mt-4 text-3xl font-extrabold uppercase text-[#0B2E78]">
            Menunggu Otorisasi Admin
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#3A2618]/80">
            Akun <span className="font-mono font-semibold text-[#0B2E78]">{user.email}</span> belum
            terdaftar sebagai staf resmi L.I.B. Minta Admin utama untuk menambahkan email ini di{' '}
            <span className="font-semibold">/admin → Akses Staf</span>.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => void refreshStaffProfile()}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#0B2E78] px-4 text-xs font-semibold text-[#FAF7F0] hover:bg-[#082259] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Periksa Ulang Akses</span>
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#C8232C]/40 bg-[#F5F2EA] px-4 text-xs font-semibold text-[#C8232C] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 4. Signed in as KDS trying to open Admin-only route
  if (!hasRequiredStaffRole(staffMember.role, allowedRoles)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F2EA] px-4 py-12 text-[#1C1B1A]">
        <div className="w-full max-w-md rounded-2xl border-2 border-[#C8232C] bg-[#FAF7F0] p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#C8232C]/30 bg-[#C8232C]/10 text-[#C8232C]">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-condensed mt-4 text-3xl font-extrabold uppercase text-[#0B2E78]">
            Akses Khusus Admin
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#3A2618]/80">
            Akun <span className="font-mono font-semibold text-[#0B2E78]">{staffMember.email}</span>{' '}
            memiliki peran <span className="font-bold text-[#C8232C]">{staffMember.role}</span> dan
            hanya diizinkan membuka portal dapur (KDS).
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            <a
              href="/kds"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#0B2E78] px-4 text-xs font-semibold text-[#FAF7F0] hover:bg-[#082259]"
            >
              Buka KDS Dapur
            </a>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#C8232C]/40 bg-[#F5F2EA] px-4 text-xs font-semibold text-[#C8232C] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
