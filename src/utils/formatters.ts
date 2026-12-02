export function formatRupiah(amount: number): string {
  const formatted = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(amount);
  return `Rp${formatted}`;
}

/**
 * Formats seconds into MM:SS (e.g. 03:05). Clamps negative values to 00:00.
 */
export function formatCountdownMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Formats seconds into human-readable Indonesian duration (e.g. "3 mnt", "1 mnt 39 dtk", "45 dtk").
 */
export function formatDurationHuman(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) {
    return `${secs} dtk`;
  }
  if (secs === 0) {
    return `${mins} mnt`;
  }
  return `${mins} mnt ${secs} dtk`;
}

export function formatCeilingMinutes(totalSeconds: number): number {
  if (totalSeconds <= 0) return 0;
  return Math.ceil(totalSeconds / 60);
}

/**
 * Formats timestamp in Asia/Jakarta (WIB) as "HH:MM WIB".
 */
export function formatTimeWIB(timestampMs: number): string {
  try {
    const formatter = new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Jakarta',
    });
    return `${formatter.format(new Date(timestampMs)).replace('.', ':')} WIB`;
  } catch {
    const d = new Date(timestampMs);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} WIB`;
  }
}

export function generateEsbOrderId(nowMs: number, sequenceSeed?: number): string {
  const d = new Date(nowMs);
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).formatToParts(d);

  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '12';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  const suffix =
    sequenceSeed !== undefined
      ? String(sequenceSeed).padStart(4, '0')
      : String(Math.floor(1000 + Math.random() * 9000));

  return `#ESB-${y}${m}${day}-${suffix}`;
}
