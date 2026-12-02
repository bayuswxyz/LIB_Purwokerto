import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import type { StaffMember } from '../types';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  buildStaffAuthRedirectUrl,
  getFriendlyAuthErrorMessage,
  normalizeStaffEmail,
  parseAuthUrlError,
} from '../lib/staffAuth';

interface AuthActionResult {
  ok: boolean;
  needsEmailConfirmation?: boolean;
  error?: string;
}

interface StaffAuthContextValue {
  loading: boolean;
  user: User | null;
  staffMember: StaffMember | null;
  anyStaffExists: boolean;
  schemaMissingError: string | null;
  authRedirectError: string | null;
  clearAuthRedirectError: () => void;
  signIn: (email: string, password: string) => Promise<AuthActionResult>;
  signUp: (email: string, password: string) => Promise<AuthActionResult>;
  resendConfirmation: (email: string) => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
  claimInitialAdmin: () => Promise<AuthActionResult>;
  refreshStaffProfile: () => Promise<void>;
}

const StaffAuthContext = createContext<StaffAuthContextValue | null>(null);

export function StaffAuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState<boolean>(() => isSupabaseConfigured);
  const [user, setUser] = useState<User | null>(null);
  const [staffMember, setStaffMember] = useState<StaffMember | null>(null);
  const [anyStaffExists, setAnyStaffExists] = useState<boolean>(true);
  const [schemaMissingError, setSchemaMissingError] = useState<string | null>(null);
  const [authRedirectError, setAuthRedirectError] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return parseAuthUrlError(window.location.search, window.location.hash);
  });

  const clearAuthRedirectError = useCallback(() => {
    setAuthRedirectError(null);
  }, []);

  const loadStaffProfileForUser = useCallback(async (currentUser: User | null) => {
    if (!isSupabaseConfigured || !supabase || !currentUser) {
      setStaffMember(null);
      setSchemaMissingError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setSchemaMissingError(null);
    try {
      const syncRes = await supabase.rpc('sync_my_staff_role');
      if (syncRes.error) {
        const msg = syncRes.error.message || '';
        if (
          msg.toLowerCase().includes('sync_my_staff_role') ||
          msg.toLowerCase().includes('lib_staff')
        ) {
          setSchemaMissingError(
            'Skema tabel & fungsi keamanan staf belum dijalankan di Supabase SQL Editor. Jalankan ulang file supabase/schema.sql terbaru.'
          );
        }
        setStaffMember(null);
        setLoading(false);
        return;
      }

      const synced = syncRes.data as StaffMember | null;
      if (synced && synced.user_id) {
        setStaffMember(synced);
        setAnyStaffExists(true);
        setLoading(false);
        return;
      }

      setStaffMember(null);
      const existsRes = await supabase.rpc('has_any_staff');
      if (!existsRes.error) {
        setAnyStaffExists(Boolean(existsRes.data));
      }
    } catch {
      setStaffMember(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    if (typeof window !== 'undefined' && authRedirectError) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }

    const client = supabase;
    let active = true;

    void client.auth.getSession().then(({ data }) => {
      if (!active) return;
      const sessionUser = data.session?.user ?? null;
      setUser(sessionUser);
      void loadStaffProfileForUser(sessionUser);
    });

    const { data: subscription } = client.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const sessionUser = session?.user ?? null;
      setUser(sessionUser);
      void loadStaffProfileForUser(sessionUser);
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [loadStaffProfileForUser]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      if (!isSupabaseConfigured || !supabase) {
        return { ok: false, error: 'Konfigurasi Supabase belum tersedia.' };
      }
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizeStaffEmail(email),
        password,
      });
      if (error) {
        return { ok: false, error: getFriendlyAuthErrorMessage(error.message) };
      }
      const sessionUser = data.user ?? data.session?.user ?? null;
      setUser(sessionUser);
      await loadStaffProfileForUser(sessionUser);
      return { ok: true };
    },
    [loadStaffProfileForUser]
  );

  const signUp = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      if (!isSupabaseConfigured || !supabase) {
        return { ok: false, error: 'Konfigurasi Supabase belum tersedia.' };
      }
      const emailRedirectTo =
        typeof window !== 'undefined'
          ? buildStaffAuthRedirectUrl(window.location.origin, window.location.pathname)
          : undefined;
      const { data, error } = await supabase.auth.signUp({
        email: normalizeStaffEmail(email),
        password,
        options: emailRedirectTo ? { emailRedirectTo } : undefined,
      });
      if (error) {
        return { ok: false, error: getFriendlyAuthErrorMessage(error.message) };
      }
      if (data.user && !data.session) {
        return { ok: true, needsEmailConfirmation: true };
      }
      const sessionUser = data.user ?? data.session?.user ?? null;
      setUser(sessionUser);
      await loadStaffProfileForUser(sessionUser);
      return { ok: true };
    },
    [loadStaffProfileForUser]
  );

  const resendConfirmation = useCallback(async (email: string): Promise<AuthActionResult> => {
    if (!isSupabaseConfigured || !supabase) {
      return { ok: false, error: 'Konfigurasi Supabase belum tersedia.' };
    }
    const emailRedirectTo =
      typeof window !== 'undefined'
        ? buildStaffAuthRedirectUrl(window.location.origin, window.location.pathname)
        : undefined;
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: normalizeStaffEmail(email),
      options: emailRedirectTo ? { emailRedirectTo } : undefined,
    });
    if (error) {
      return { ok: false, error: getFriendlyAuthErrorMessage(error.message) };
    }
    return { ok: true };
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
    setStaffMember(null);
  }, []);

  const claimInitialAdmin = useCallback(async (): Promise<AuthActionResult> => {
    if (!isSupabaseConfigured || !supabase) {
      return { ok: false, error: 'Konfigurasi Supabase belum tersedia.' };
    }
    const { data, error } = await supabase.rpc('claim_initial_admin');
    if (error) {
      return { ok: false, error: error.message };
    }
    const claimed = data as StaffMember | null;
    if (claimed && claimed.user_id) {
      setStaffMember(claimed);
      setAnyStaffExists(true);
      return { ok: true };
    }
    return { ok: false, error: 'Gagal mengklaim akses Admin pertama.' };
  }, []);

  const refreshStaffProfile = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.auth.getUser();
    const currentUser = data.user ?? user;
    setUser(currentUser);
    await loadStaffProfileForUser(currentUser);
  }, [loadStaffProfileForUser, user]);

  return (
    <StaffAuthContext.Provider
      value={{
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
      }}
    >
      {children}
    </StaffAuthContext.Provider>
  );
}

export function useStaffAuth(): StaffAuthContextValue {
  const ctx = useContext(StaffAuthContext);
  if (!ctx) {
    throw new Error('useStaffAuth must be used inside StaffAuthProvider');
  }
  return ctx;
}
