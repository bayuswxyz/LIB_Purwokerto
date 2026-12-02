import { useState, type FormEvent } from 'react';
import { ArrowDown, Search } from 'lucide-react';
import { useOrderContext } from '../context/OrderContext';
import { AMBIENCE_BANNERS } from '../data/initialMenuData';
import { formatCeilingMinutes, formatDurationHuman, formatTimeWIB } from '../utils/formatters';

export function HeroSection() {
  const {
    kitchenPulse,
    nowMs,
    searchCustomerOrder,
    customerLookupQuery,
  } = useOrderContext();

  const [imgError, setImgError] = useState(false);
  const [quickQuery, setQuickQuery] = useState(customerLookupQuery);

  const heroBanner = AMBIENCE_BANNERS.HERO_BAR;
  const avgMinutes = Math.max(1, formatCeilingMinutes(kitchenPulse.tQueueSeconds + 180));
  const projectedBaseArrival = formatTimeWIB(nowMs + (kitchenPulse.tQueueSeconds + 180) * 1000);

  const scrollToMenu = () => {
    const el = document.getElementById('menu-catalog');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleQuickSearch = (e: FormEvent) => {
    e.preventDefault();
    searchCustomerOrder(quickQuery);
  };

  return (
    <section className="border-b-2 border-[#0B2E78]/20 bg-[#FAF7F0]">
      <div className="mx-auto max-w-7xl px-4 py-9 sm:px-6 lg:px-8 lg:py-11">
        {/* 2-Column Editorial L.I.B Hero Split */}
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="flex flex-col justify-center lg:col-span-6">
            <div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold tracking-wider uppercase text-[#A84A28]">
                <span className="whitespace-nowrap">L.I.B Purwokerto</span>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap text-[#0B2E78]">{heroBanner.japanese}</span>
                <span aria-hidden="true" className="hidden sm:inline">
                  ·
                </span>
                <span className="whitespace-nowrap">Pendamping Meja &amp; ESB POS</span>
              </div>

              <h1 className="font-condensed mt-3 text-[clamp(2.5rem,5vw,4.1rem)] font-extrabold uppercase leading-[0.98] tracking-tight text-[#0B2E78] [text-wrap:balance]">
                {heroBanner.title}
              </h1>

              <p className="mt-2 font-condensed text-lg font-bold uppercase tracking-wide text-[#C8232C]">
                {heroBanner.tagline} — A BOWL, A GOOD MOOD.
              </p>

              <p className="mt-4 max-w-xl text-sm sm:text-base leading-relaxed text-[#3A2618]">
                Jelajahi buku menu L.I.B sebelum memesan di kasir atau QR ESB meja, lalu lacak
                antrean dapur &amp; estimasi waktu penyajian pesanan Anda secara real-time.
              </p>
            </div>

            {/* Fast ESB Order / Table Lookup Form */}
            <form
              onSubmit={handleQuickSearch}
              className="mt-6 rounded-xl border-2 border-[#0B2E78]/25 bg-[#F5F2EA] p-4"
            >
              <label
                htmlFor="hero-order-lookup"
                className="block text-xs font-bold uppercase tracking-wider text-[#0B2E78]"
              >
                Lacak Pesanan ESB Anda (Nomor Meja atau Kode Order)
              </label>
              <div className="mt-2 flex flex-col gap-2.5 sm:flex-row">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0B2E78]/60"
                    aria-hidden="true"
                  />
                  <input
                    id="hero-order-lookup"
                    type="text"
                    value={quickQuery}
                    onChange={(e) => setQuickQuery(e.target.value)}
                    placeholder="Contoh: 05 atau ESB-102"
                    className="h-11 w-full rounded-lg border-2 border-[#0B2E78]/30 bg-[#FAF7F0] pl-9 pr-3 text-sm font-semibold text-[#0B2E78] placeholder:font-normal placeholder:text-[#3A2618]/50 focus:border-[#0B2E78] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#C8232C] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#A61B23] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span>Lacak Pesanan</span>
                </button>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#3A2618]/75">
                <span>Pemesanan &amp; pembayaran dilakukan via POS / QR ESB.</span>
                <button
                  type="button"
                  onClick={scrollToMenu}
                  className="inline-flex items-center gap-1 font-bold text-[#0B2E78] hover:text-[#C8232C] cursor-pointer"
                >
                  <span>Lihat Buku Menu</span>
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </form>
          </div>

          {/* Ambience Hero Slot (/images/ambience/hero-bar.jpg) with Indigo-framed #F5F2EA fallback */}
          <div className="lg:col-span-6">
            <div className="relative h-64 w-full overflow-hidden rounded-xl border-2 border-[#0B2E78] bg-[#F5F2EA] sm:h-80 lg:h-[380px]">
              {!imgError ? (
                <img
                  src={heroBanner.image}
                  alt={heroBanner.subtitle}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className={`h-full w-full object-cover ${heroBanner.objectPosition ?? 'object-center'}`}
                />
              ) : (
                <div className="flex h-full w-full flex-col justify-between bg-[#F5F2EA] p-6 sm:p-8">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-widest text-[#A84A28]">
                        Purwokerto · Counter &amp; Noren Bar
                      </p>
                      <p className="font-condensed mt-1 text-3xl sm:text-4xl font-extrabold uppercase leading-none text-[#0B2E78]">
                        L.I.B.
                      </p>
                    </div>
                    <span className="lib-oval-stamp px-3 py-1 font-condensed text-xs font-extrabold uppercase tracking-wider">
                      日本の食卓
                    </span>
                  </div>
                  <div className="flex flex-wrap items-end justify-between gap-2 border-t border-[#0B2E78]/20 pt-3">
                    <div>
                      <p className="font-condensed text-base font-bold uppercase tracking-wide text-[#0B2E78]">
                        {heroBanner.title}
                      </p>
                      <p className="text-xs text-[#3A2618]/80">{heroBanner.subtitle}</p>
                    </div>
                  </div>
                </div>
              )}

              {!imgError && (
                <>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B2E78]/85 via-[#0B2E78]/15 to-transparent"
                  />
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-5 text-[#FAF7F0]">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#FAF7F0]/80">
                        {heroBanner.japanese} · {heroBanner.tagline}
                      </p>
                      <p className="font-condensed text-2xl font-extrabold uppercase tracking-wide">
                        {heroBanner.title}
                      </p>
                    </div>
                    <span className="lib-oval-stamp bg-[#FAF7F0] px-3 py-1 font-condensed text-xs font-extrabold uppercase">
                      26K+
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Full-Width Live Kitchen Pulse Strip */}
        <div
          aria-label="Status beban dapur saat ini"
          className="mt-8 grid grid-cols-1 divide-y divide-[#0B2E78]/15 rounded-xl border border-[#0B2E78]/25 bg-[#F5F2EA] sm:grid-cols-2 sm:divide-y-0 sm:divide-x lg:grid-cols-4"
        >
          <div className="px-5 py-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#3A2618]/70">
              Status Dapur Saat Ini
            </p>
            <p className="mt-1 flex items-center gap-2 text-sm font-bold text-[#0B2E78]">
              <span>{kitchenPulse.load.headline}</span>
              <span className="text-xs font-semibold text-[#C8232C]">
                ({kitchenPulse.load.level})
              </span>
            </p>
          </div>

          <div className="px-5 py-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#3A2618]/70">
              Antrean Aktif Dapur
            </p>
            <p className="mt-1 font-mono text-sm font-bold tabular-nums text-[#0B2E78] sm:whitespace-nowrap">
              {kitchenPulse.activeOrderCount} pesanan · {formatDurationHuman(kitchenPulse.tQueueSeconds)}
            </p>
          </div>

          <div className="px-5 py-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#3A2618]/70">
              Estimasi Menu Utama
            </p>
            <p className="mt-1 font-mono text-sm font-bold tabular-nums text-[#0B2E78] sm:whitespace-nowrap">
              ~{avgMinutes} Menit · tiba ~{projectedBaseArrival}
            </p>
          </div>

          <div className="px-5 py-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#3A2618]/70">
              Kapasitas Stasiun Paralel
            </p>
            <p className="mt-1 text-sm font-semibold text-[#3A2618] sm:whitespace-nowrap">
              Kompor 2 · Fryer &amp; Grill 2 · Cold Bar 1
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
