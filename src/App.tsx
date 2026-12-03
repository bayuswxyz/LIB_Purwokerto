import { useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { StaffAuthProvider } from './context/StaffAuthContext';
import { OrderProvider, useOrderContext } from './context/OrderContext';
import { StaffAuthGate } from './components/StaffAuthGate';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { MenuSection } from './components/MenuSection';
import { GoogleMapsOutletSection } from './components/GoogleMapsOutletSection';
import { OrderTracker } from './components/OrderTracker';
import { TvMonitorPortal } from './components/TvMonitorPortal';
import { KitchenKDS } from './components/KitchenKDS';
import { AdminPanel } from './components/AdminPanel';
import { ToastContainer } from './components/ToastContainer';
import { resolveGoogleMapsApiKey } from './lib/googleMapsPlace';

const runtimeEnv =
  typeof import.meta !== 'undefined'
    ? ((import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {})
    : {};
const googleMapsApiKey = resolveGoogleMapsApiKey(runtimeEnv);

function AppShell() {
  const { portalRoute, customerSection } = useOrderContext();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [portalRoute, customerSection]);

  if (portalRoute === 'TV') {
    return (
      <>
        <TvMonitorPortal />
        <ToastContainer />
      </>
    );
  }

  if (portalRoute === 'KDS') {
    return (
      <>
        <StaffAuthGate
          allowedRoles={['KDS', 'ADMIN']}
          portalTitle="Masuk Dapur (KDS)"
          portalSubtitle="Kitchen Display System · L.I.B Purwokerto"
        >
          <KitchenKDS />
        </StaffAuthGate>
        <ToastContainer />
      </>
    );
  }

  if (portalRoute === 'ADMIN') {
    return (
      <>
        <StaffAuthGate
          allowedRoles={['ADMIN']}
          portalTitle="Masuk Portal Admin"
          portalSubtitle="Kasir ESB & Manajemen · L.I.B Purwokerto"
        >
          <AdminPanel />
        </StaffAuthGate>
        <ToastContainer />
      </>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F2EA] text-[#1C1B1A]">
      <Navbar />

      <main className="flex-1">
        {customerSection === 'MENU' && (
          <>
            <HeroSection />
            <MenuSection />
          </>
        )}
        {customerSection === 'LOCATION' && <GoogleMapsOutletSection />}
        {customerSection === 'TRACKER' && <OrderTracker />}
      </main>

      <footer className="border-t border-[#0B2E78]/20 bg-[#FAF7F0]">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-xs text-[#3A2618]/80 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-condensed text-sm font-extrabold tracking-wide text-[#0B2E78]">
              L.I.B — OUR JAPANESE TABLE.
            </span>
            <span aria-hidden="true">·</span>
            <span>Purwokerto</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#A84A28] font-medium">日本の食卓</span>
          </div>
          <p className="font-condensed text-xs font-bold tracking-wider uppercase text-[#0B2E78]/80">
            GOOD FOOD BRINGS PEOPLE TOGETHER · A BOWL, A GOOD MOOD
          </p>
        </div>
      </footer>

      <ToastContainer />
    </div>
  );
}

export default function App() {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const appTree = (
    <StaffAuthProvider>
      <OrderProvider>
        {mapsQuotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}
        <AppShell />
      </OrderProvider>
    </StaffAuthProvider>
  );

  if (!googleMapsApiKey) {
    return appTree;
  }

  return (
    <APIProvider
      apiKey={googleMapsApiKey}
      language="id"
      region="ID"
      libraries={['places', 'marker']}
    >
      {appTree}
    </APIProvider>
  );
}
