import { Clock, Search } from 'lucide-react';
import { useOrderContext } from '../context/OrderContext';
import { formatCeilingMinutes } from '../utils/formatters';

export function Navbar() {
  const {
    customerSection,
    setCustomerSection,
    activeCustomerOrder,
    kitchenPulse,
  } = useOrderContext();

  const isMenu = customerSection === 'MENU';
  const isLocation = customerSection === 'LOCATION';
  const isTracker = customerSection === 'TRACKER';
  const estMinutes = Math.max(1, formatCeilingMinutes(kitchenPulse.tQueueSeconds + 180));

  return (
    <header className="sticky top-0 z-40 border-b-2 border-[#0B2E78] bg-[#FAF7F0]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-8 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line L.I.B Brand Wordmark */}
        <button
          type="button"
          onClick={() => setCustomerSection('MENU')}
          className="inline-flex items-baseline gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0B2E78]"
        >
          <span className="font-condensed text-xl sm:text-2xl font-extrabold tracking-tight text-[#0B2E78]">
            L.I.B.
          </span>
          <span className="hidden sm:inline text-xs font-semibold tracking-wider uppercase text-[#3A2618]/80">
            Our Japanese Table
          </span>
        </button>

        {/* Zone 2: Customer-only Navigation (Buku Menu, Lokasi & Ulasan, Lacak Pesanan) */}
        <nav
          aria-label="Navigasi pelanggan"
          className="flex items-center gap-2.5 sm:gap-7 text-xs sm:text-sm font-medium"
        >
          <button
            type="button"
            onClick={() => setCustomerSection('MENU')}
            aria-current={isMenu ? 'page' : undefined}
            className={`relative py-4 sm:py-5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B2E78] ${
              isMenu
                ? 'text-[#0B2E78] font-bold after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-[#C8232C]'
                : 'text-[#3A2618]/80 hover:text-[#0B2E78]'
            }`}
          >
            <span className="sm:hidden">Menu</span>
            <span className="hidden sm:inline">Buku Menu</span>
          </button>

          <button
            type="button"
            onClick={() => setCustomerSection('LOCATION')}
            aria-current={isLocation ? 'page' : undefined}
            className={`relative py-4 sm:py-5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B2E78] ${
              isLocation
                ? 'text-[#0B2E78] font-bold after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-[#C8232C]'
                : 'text-[#3A2618]/80 hover:text-[#0B2E78]'
            }`}
          >
            Lokasi &amp; Ulasan
          </button>

          <button
            type="button"
            onClick={() => setCustomerSection('TRACKER')}
            aria-current={isTracker ? 'page' : undefined}
            className={`relative py-4 sm:py-5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B2E78] ${
              isTracker
                ? 'text-[#0B2E78] font-bold after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-[#C8232C]'
                : 'text-[#3A2618]/80 hover:text-[#0B2E78]'
            }`}
          >
            <span className="sm:hidden">Lacak</span>
            <span className="hidden sm:inline">Lacak Pesanan</span>
          </button>
        </nav>

        {/* Zone 3: Quick Lacak CTA or Active Order Pill */}
        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden lg:inline-flex items-center gap-1.5 rounded-md border border-[#0B2E78]/20 bg-[#F5F2EA] px-3 py-1.5 text-xs font-semibold text-[#0B2E78]">
            <Clock className="h-3.5 w-3.5 text-[#C8232C]" aria-hidden="true" />
            <span className="font-mono tabular-nums">
              {kitchenPulse.activeOrderCount} antrean · ~{estMinutes} mnt
            </span>
          </span>

          <button
            type="button"
            onClick={() => setCustomerSection('TRACKER')}
            className="inline-flex h-9 sm:h-10 items-center gap-1.5 sm:gap-2 rounded-lg bg-[#C8232C] px-2.5 sm:px-4 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-[#A61B23] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8232C]"
          >
            <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            <span>
              {activeCustomerOrder ? (
                activeCustomerOrder.id
              ) : (
                <>
                  <span className="sm:hidden">Cek ESB</span>
                  <span className="hidden sm:inline">Cek Pesanan ESB</span>
                </>
              )}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
