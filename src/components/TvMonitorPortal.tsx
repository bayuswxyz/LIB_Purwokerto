import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, CheckCircle2, ChefHat, Clock, Volume2, VolumeX } from 'lucide-react';
import { useOrderContext } from '../context/OrderContext';
import { formatCeilingMinutes, formatCountdownMMSS, formatDurationHuman } from '../utils/formatters';
import { formatTablePad, getTvDisplayOrders } from '../utils/portalRouting';
import { QrCodeSvg } from './QrCodeSvg';

function playReadyChime() {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.22, now + startOffset + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    playTone(659.25, 0, 0.25); // E5
    playTone(880, 0.16, 0.45); // A5

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Ignore audio context restrictions before user interaction
  }
}

function formatClockWithSecondsWIB(timestampMs: number): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZone: 'Asia/Jakarta',
    })
      .format(new Date(timestampMs))
      .replace(/\./g, ':');
  } catch {
    const d = new Date(timestampMs);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(
      d.getSeconds()
    ).padStart(2, '0')}`;
  }
}

export function TvMonitorPortal() {
  const { orders, nowMs, esbConfig, kitchenPulse } = useOrderContext();
  const [soundEnabled, setSoundEnabled] = useState(true);

  const readyTtlMs = Math.max(1, esbConfig.readyAutoHideMinutes || 4) * 60 * 1000;
  const { cookingOrders, readyOrders } = useMemo(
    () => getTvDisplayOrders(orders, nowMs, readyTtlMs),
    [orders, nowMs, readyTtlMs]
  );

  const prevReadyIdsRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    const currentIds = new Set(readyOrders.map((o) => o.id));
    if (prevReadyIdsRef.current !== null) {
      const hasNewReady = readyOrders.some((o) => !prevReadyIdsRef.current!.has(o.id));
      if (hasNewReady && soundEnabled) {
        playReadyChime();
      }
    }
    prevReadyIdsRef.current = currentIds;
  }, [readyOrders, soundEnabled]);

  const customerPortalUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/` : 'https://lib-purwokerto.app/';

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (next) {
      playReadyChime();
    }
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#F5F2EA] text-[#1C1B1A] select-none">
      {/* TV Top Header */}
      <header className="flex shrink-0 items-center justify-between gap-6 border-b-4 border-[#0B2E78] bg-[#FAF7F0] px-6 py-3.5 lg:px-8">
        <div className="flex items-baseline gap-4 min-w-0">
          <span className="font-condensed text-3xl lg:text-4xl font-extrabold tracking-tight text-[#0B2E78] whitespace-nowrap">
            L.I.B.
          </span>
          <span className="font-condensed text-xl lg:text-2xl font-extrabold uppercase tracking-wide text-[#0B2E78] truncate">
            OUR JAPANESE TABLE
          </span>
          <span className="hidden md:inline-block text-sm font-bold text-[#C8232C] whitespace-nowrap">
            日本の食卓 · PURWOKERTO
          </span>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={soundEnabled}
            className={`inline-flex h-10 items-center gap-2 rounded-lg border-2 px-3.5 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
              soundEnabled
                ? 'border-[#0B2E78] bg-[#0B2E78] text-[#FAF7F0]'
                : 'border-[#3A2618]/30 bg-[#F5F2EA] text-[#3A2618]'
            }`}
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{soundEnabled ? 'Bel Notifikasi Aktif' : 'Bel Dibisukan'}</span>
          </button>

          <div className="rounded-lg border-2 border-[#0B2E78]/25 bg-[#F5F2EA] px-4 py-1.5 text-right">
            <p className="font-mono text-xl lg:text-2xl font-bold tabular-nums leading-none text-[#0B2E78]">
              {formatClockWithSecondsWIB(nowMs)} <span className="text-xs font-semibold">WIB</span>
            </p>
          </div>
        </div>
      </header>

      {/* Main 2-Column 16:9 Queue Board */}
      <main className="grid flex-1 min-h-0 grid-cols-12 gap-5 px-6 py-5 lg:px-8">
        {/* Left Column: SEDANG DIMASAK */}
        <section
          aria-label="Pesanan sedang dimasak"
          className="col-span-7 flex min-h-0 flex-col overflow-hidden rounded-2xl border-2 border-[#0B2E78] bg-[#FAF7F0]"
        >
          <div className="flex shrink-0 items-center justify-between bg-[#0B2E78] px-5 py-3 text-[#FAF7F0]">
            <div className="flex items-center gap-3">
              <ChefHat className="h-6 w-6" aria-hidden="true" />
              <h1 className="font-condensed text-2xl lg:text-3xl font-extrabold uppercase tracking-wide">
                SEDANG DIMASAK
              </h1>
            </div>
            <span className="font-mono text-lg font-bold tabular-nums">
              {cookingOrders.length} ORDER
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-hidden p-4">
            {cookingOrders.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <Clock className="h-12 w-12 text-[#0B2E78]/35" aria-hidden="true" />
                <p className="mt-3 font-condensed text-3xl font-extrabold uppercase text-[#0B2E78]/70">
                  Dapur Siap Menerima Pesanan
                </p>
                <p className="mt-1 text-sm text-[#3A2618]/70">
                  Pesanan baru dari kasir atau QR ESB akan tampil otomatis di sini.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                {cookingOrders.slice(0, 8).map((order) => {
                  const remainingSec = Math.max(0, Math.ceil((order.estimated_ready_at - nowMs) / 1000));
                  const remMins = Math.max(1, formatCeilingMinutes(remainingSec));
                  const totalItems = order.items.reduce((sum, i) => sum + i.quantity, 0);
                  const isCooking = order.status === 'PREPARING';

                  return (
                    <div
                      key={order.id}
                      data-testid={`tv-cooking-${order.id}`}
                      className="flex items-center justify-between gap-4 rounded-xl border-2 border-[#0B2E78]/25 bg-[#F5F2EA] px-5 py-5"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                          <span className="font-condensed text-3xl 2xl:text-4xl font-extrabold uppercase leading-none text-[#0B2E78] whitespace-nowrap">
                            MEJA {formatTablePad(order.table_number)}
                          </span>
                          <span className="font-mono text-xs lg:text-sm font-bold text-[#3A2618]/80 whitespace-nowrap">
                            {order.id}
                          </span>
                        </div>

                        <div className="mt-2.5 flex items-center gap-2.5 text-xs font-semibold">
                          <span
                            className={`rounded px-2.5 py-0.5 uppercase tracking-wider ${
                              isCooking
                                ? 'bg-[#C8232C] text-white'
                                : 'bg-[#0B2E78]/15 text-[#0B2E78]'
                            }`}
                          >
                            {isCooking ? 'Dimasak' : 'Antre'}
                          </span>
                          <span className="text-[#3A2618]/85 truncate">
                            {totalItems} item · {order.items[0]?.name}
                            {order.items.length > 1 ? ` +${order.items.length - 1}` : ''}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#A84A28]">
                          Est. Sisa
                        </p>
                        <p className="font-condensed text-4xl lg:text-5xl font-extrabold leading-none text-[#C8232C] tabular-nums">
                          {remainingSec <= 0 ? '< 1 MNT' : `${remMins} MNT`}
                        </p>
                        <p className="mt-1 font-mono text-xs font-semibold tabular-nums text-[#0B2E78]/75">
                          {formatCountdownMMSS(remainingSec)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Right Column: SIAP DIANTAR / READY */}
        <section
          aria-label="Pesanan siap diantar"
          className="col-span-5 flex min-h-0 flex-col overflow-hidden rounded-2xl border-2 border-[#C8232C] bg-[#FAF7F0]"
        >
          <div className="flex shrink-0 items-center justify-between bg-[#C8232C] px-5 py-3 text-white">
            <div className="flex items-center gap-3">
              <Bell className="h-6 w-6" aria-hidden="true" />
              <h2 className="font-condensed text-2xl lg:text-3xl font-extrabold uppercase tracking-wide">
                SIAP DIANTAR / READY
              </h2>
            </div>
            <span className="font-mono text-lg font-bold tabular-nums">
              {readyOrders.length} READY
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-hidden p-4">
            {readyOrders.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <CheckCircle2 className="h-12 w-12 text-[#C8232C]/35" aria-hidden="true" />
                <p className="mt-3 font-condensed text-3xl font-extrabold uppercase text-[#0B2E78]/70">
                  Belum Ada Pesanan Siap
                </p>
                <p className="mt-1 max-w-xs text-sm text-[#3A2618]/70">
                  Nomor meja yang baru selesai dimasak akan muncul &amp; berbunyi di kolom ini.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {readyOrders.slice(0, 5).map((order) => {
                  const totalItems = order.items.reduce((sum, i) => sum + i.quantity, 0);
                  return (
                    <div
                      key={order.id}
                      data-testid={`tv-ready-${order.id}`}
                      className="flex items-center justify-between gap-4 rounded-xl border-2 border-[#C8232C] bg-[#0B2E78] px-5 py-5 text-[#FAF7F0] shadow-sm"
                    >
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-3">
                          <span className="font-condensed text-4xl lg:text-5xl font-extrabold uppercase leading-none text-white">
                            MEJA {formatTablePad(order.table_number)}
                          </span>
                          <span className="font-mono text-sm font-bold text-[#FAF7F0]/85">
                            {order.id}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs font-medium text-[#FAF7F0]/85 truncate">
                          {totalItems} item siap disajikan ke meja Anda
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8232C] px-3.5 py-2 font-condensed text-lg font-extrabold uppercase tracking-wider text-white">
                          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                          <span>SIAP SAJI</span>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* TV Footer with Scannable QR Code to Customer Portal */}
      <footer className="flex shrink-0 items-center justify-between gap-6 border-t-2 border-[#0B2E78]/25 bg-[#FAF7F0] px-6 py-2.5 lg:px-8">
        <div className="space-y-0.5">
          <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-wider text-[#0B2E78]">
            <span>Beban Dapur: {kitchenPulse.load.headline}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#C8232C]">
              Rata-rata Antre {formatDurationHuman(kitchenPulse.tQueueSeconds)}
            </span>
          </div>
          <p className="font-condensed text-sm font-bold uppercase tracking-wider text-[#3A2618]/80">
            GOOD FOOD BRINGS PEOPLE TOGETHER · A BOWL, A GOOD MOOD
          </p>
        </div>

        <div className="flex items-center gap-3.5 rounded-xl border border-[#0B2E78]/30 bg-[#F5F2EA] px-3.5 py-1.5 shrink-0">
          <QrCodeSvg
            value={customerPortalUrl}
            size={58}
            label={`Scan QR untuk membuka Buku Menu & Lacak Pesanan (${customerPortalUrl})`}
          />
          <div className="text-left">
            <p className="font-condensed text-sm font-extrabold uppercase tracking-wide text-[#0B2E78]">
              SCAN BUKU MENU &amp; LACAK ORDER
            </p>
            <p className="font-mono text-[11px] font-medium text-[#3A2618]/80">
              {customerPortalUrl}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
