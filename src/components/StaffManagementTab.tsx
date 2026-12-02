import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useStaffAuth } from '../context/StaffAuthContext';
import { useOrderContext } from '../context/OrderContext';
import { isValidStaffEmail, normalizeStaffEmail } from '../lib/staffAuth';
import type { StaffInvite, StaffMember, StaffRole } from '../types';

export function StaffManagementTab() {
  const { staffMember } = useStaffAuth();
  const { pushToast } = useOrderContext();

  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [invites, setInvites] = useState<StaffInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [emailInput, setEmailInput] = useState('');
  const [roleInput, setRoleInput] = useState<StaffRole>('KDS');
  const [submitting, setSubmitting] = useState(false);

  const loadStaffDirectory = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    try {
      const [staffRes, invitesRes] = await Promise.all([
        supabase.from('lib_staff').select('*').order('created_at', { ascending: true }),
        supabase.from('lib_staff_invites').select('*').order('created_at', { ascending: false }),
      ]);
      if (!staffRes.error && Array.isArray(staffRes.data)) {
        setStaffList(staffRes.data as StaffMember[]);
      }
      if (!invitesRes.error && Array.isArray(invitesRes.data)) {
        setInvites(invitesRes.data as StaffInvite[]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStaffDirectory();
  }, [loadStaffDirectory]);

  const handleAddInvite = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;

    const normalized = normalizeStaffEmail(emailInput);
    if (!isValidStaffEmail(normalized)) {
      pushToast('Masukkan alamat email staf yang valid.', 'warning');
      return;
    }

    if (staffList.some((s) => normalizeStaffEmail(s.email) === normalized)) {
      pushToast('Email tersebut sudah terdaftar sebagai staf aktif.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.from('lib_staff_invites').upsert(
        {
          email: normalized,
          role: roleInput,
          invited_by: staffMember?.user_id ?? null,
        },
        { onConflict: 'email' }
      );
      if (error) {
        pushToast(`Gagal menambahkan otorisasi staf: ${error.message}`, 'warning');
        return;
      }

      setEmailInput('');
      pushToast(`Akses ${roleInput} disiapkan untuk ${normalized}.`, 'success');
      await loadStaffDirectory();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteInvite = async (email: string) => {
    if (!supabase) return;
    const { error } = await supabase.from('lib_staff_invites').delete().eq('email', email);
    if (error) {
      pushToast(`Gagal membatalkan undangan: ${error.message}`, 'warning');
      return;
    }
    pushToast(`Undangan ${email} dibatalkan.`, 'neutral');
    await loadStaffDirectory();
  };

  const handleRevokeStaff = async (member: StaffMember) => {
    if (!supabase || member.user_id === staffMember?.user_id) return;
    const { error } = await supabase.from('lib_staff').delete().eq('user_id', member.user_id);
    if (error) {
      pushToast(`Gagal mencabut akses: ${error.message}`, 'warning');
      return;
    }
    pushToast(`Akses ${member.email} dicabut.`, 'neutral');
    await loadStaffDirectory();
  };

  return (
    <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Add Staff Form */}
      <form
        onSubmit={handleAddInvite}
        className="lg:col-span-5 rounded-xl border border-[#0B2E78]/25 bg-[#FAF7F0] p-5 sm:p-6 self-start"
      >
        <div className="flex items-center gap-2 border-b border-[#0B2E78]/15 pb-3">
          <UserPlus className="h-5 w-5 text-[#0B2E78]" aria-hidden="true" />
          <h2 className="font-condensed text-2xl font-extrabold uppercase text-[#0B2E78]">
            Otorisasi Akun Staf Baru
          </h2>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[#3A2618]/80">
          Daftarkan email staf kasir atau dapur di sini. Setelah didaftarkan, staf cukup{' '}
          <span className="font-semibold text-[#0B2E78]">Daftar Akun Baru</span> atau{' '}
          <span className="font-semibold text-[#0B2E78]">Masuk</span> dengan email tersebut di{' '}
          <span className="font-mono">/kds</span> atau <span className="font-mono">/admin</span>.
        </p>

        <div className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="staff-invite-email"
              className="block text-xs font-bold uppercase tracking-wider text-[#0B2E78]"
            >
              Email Staf
            </label>
            <input
              id="staff-invite-email"
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="dapur@lib-purwokerto.com"
              className="mt-1.5 h-10 w-full rounded-lg border border-[#0B2E78]/30 bg-[#F5F2EA] px-3 text-sm text-[#1C1B1A] focus:border-[#0B2E78] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="staff-invite-role"
              className="block text-xs font-bold uppercase tracking-wider text-[#0B2E78]"
            >
              Peran Akses
            </label>
            <select
              id="staff-invite-role"
              value={roleInput}
              onChange={(e) => setRoleInput(e.target.value as StaffRole)}
              className="mt-1.5 h-10 w-full rounded-lg border border-[#0B2E78]/30 bg-[#F5F2EA] px-3 text-sm font-semibold text-[#0B2E78] focus:border-[#0B2E78] focus:outline-none"
            >
              <option value="KDS">KDS — Staf Dapur (Hanya /kds &amp; update status masak)</option>
              <option value="ADMIN">ADMIN — Kasir &amp; Manajer (Akses penuh /admin &amp; /kds)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0B2E78] text-sm font-semibold text-[#FAF7F0] hover:bg-[#082259] disabled:opacity-60 cursor-pointer"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>{submitting ? 'Menyimpan...' : 'Simpan Otorisasi Staf'}</span>
          </button>
        </div>
      </form>

      {/* Staff & Pending Invites Directory */}
      <div className="lg:col-span-7 space-y-5">
        <div className="rounded-xl border border-[#0B2E78]/25 bg-[#FAF7F0] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 border-b border-[#0B2E78]/15 pb-3">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-[#0B2E78]" aria-hidden="true" />
              <h3 className="font-condensed text-xl font-extrabold uppercase text-[#0B2E78]">
                Daftar Staf Aktif ({staffList.length})
              </h3>
            </div>
          </div>

          {loading ? (
            <p className="mt-4 text-xs text-[#3A2618]/75">Memuat daftar staf...</p>
          ) : (
            <ul className="mt-3 divide-y divide-[#0B2E78]/15">
              {staffList.map((member) => {
                const isSelf = member.user_id === staffMember?.user_id;
                return (
                  <li key={member.user_id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs sm:text-sm font-semibold text-[#0B2E78]">
                        {member.email}
                        {isSelf && (
                          <span className="ml-2 text-[11px] font-sans font-bold text-[#A84A28]">
                            (Anda)
                          </span>
                        )}
                      </p>
                      <span
                        className={`mt-1 inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          member.role === 'ADMIN'
                            ? 'bg-[#0B2E78] text-[#FAF7F0]'
                            : 'bg-[#A84A28]/15 text-[#A84A28]'
                        }`}
                      >
                        {member.role}
                      </span>
                    </div>

                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() => void handleRevokeStaff(member)}
                        aria-label={`Cabut akses ${member.email}`}
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-[#C8232C]/35 bg-[#F5F2EA] px-2.5 text-xs font-semibold text-[#C8232C] hover:bg-[#C8232C]/10 cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cabut</span>
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-[#0B2E78]/25 bg-[#FAF7F0] p-5 sm:p-6">
          <h3 className="font-condensed text-xl font-extrabold uppercase text-[#0B2E78]">
            Undangan Menunggu Aktivasi ({invites.length})
          </h3>
          {invites.length === 0 ? (
            <p className="mt-2 text-xs text-[#3A2618]/75">
              Belum ada undangan email yang menunggu aktivasi.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[#0B2E78]/15">
              {invites.map((inv) => (
                <li key={inv.email} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-mono text-xs font-semibold text-[#0B2E78]">
                      {inv.email}
                    </p>
                    <span className="text-[11px] font-bold uppercase text-[#A84A28]">
                      Peran: {inv.role}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteInvite(inv.email)}
                    aria-label={`Batalkan undangan ${inv.email}`}
                    className="inline-flex h-8 items-center gap-1 rounded-md border border-[#C8232C]/35 bg-[#F5F2EA] px-2.5 text-xs font-semibold text-[#C8232C] hover:bg-[#C8232C]/10 cursor-pointer shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Batalkan</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
