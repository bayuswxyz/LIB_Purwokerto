import { useEffect, useState } from 'react';
import {
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Clock,
  ExternalLink,
  Globe,
  MapPin,
  MessageSquarePlus,
  Navigation,
  Phone,
  RefreshCw,
  Star,
} from 'lucide-react';
import {
  DEFAULT_PLACE_SEARCH_QUERIES,
  GOOGLE_MAPS_CORE_FIELDS,
  GOOGLE_MAPS_PLACE_FIELDS,
  buildGoogleMapsPublicLinks,
  computeIsOpenFromPeriods,
  formatBusinessStatusIndonesian,
  formatPriceLevelIndonesian,
  isMapsQuotaOrAuthError,
  mapSdkPlaceToOutletInfo,
  resolveGoogleMapsApiKey,
  resolvePreferredPlaceId,
  type GoogleMapsOutletInfo,
} from '../lib/googleMapsPlace';
import { AMBIENCE_BANNERS } from '../data/initialMenuData';

const SESSION_CACHE_KEY = 'lib_gmp_outlet_session_v3';
const SESSION_CACHE_TTL_MS = 15 * 60 * 1000;

function readSessionPlaceCache(cacheKey: string): GoogleMapsOutletInfo | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.sessionStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { key?: string; data?: GoogleMapsOutletInfo };
    if (
      parsed.key === cacheKey &&
      parsed.data &&
      Date.now() - parsed.data.fetchedAtMs < SESSION_CACHE_TTL_MS
    ) {
      return parsed.data;
    }
    return null;
  } catch {
    return null;
  }
}

function writeSessionPlaceCache(cacheKey: string, data: GoogleMapsOutletInfo): void {
  try {
    if (typeof window === 'undefined') return;
    window.sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify({ key: cacheKey, data }));
  } catch {
    // ignore storage quota
  }
}

function renderStars(rating: number) {
  const rounded = Math.round(rating);
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`Rating ${rating.toFixed(1)} dari 5`}>
      {[1, 2, 3, 4, 5].map((starIdx) => (
        <Star
          key={starIdx}
          className={`h-4 w-4 ${
            starIdx <= rounded ? 'fill-[#C8232C] text-[#C8232C]' : 'text-[#0B2E78]/25'
          }`}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

function InteractiveOutletMap({ outlet }: { outlet: GoogleMapsOutletInfo }) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(true);

  if (!outlet.location) {
    return (
      <div className="flex h-80 lg:h-full min-h-[340px] flex-col items-center justify-center rounded-xl border border-[#0B2E78]/25 bg-[#F5F2EA] p-6 text-center">
        <MapPin className="h-7 w-7 text-[#0B2E78]" aria-hidden="true" />
        <p className="font-condensed mt-2 text-lg font-bold uppercase text-[#0B2E78]">
          {outlet.displayName}
        </p>
        {outlet.formattedAddress && (
          <p className="mt-1 max-w-sm text-xs text-[#3A2618]/80">{outlet.formattedAddress}</p>
        )}
      </div>
    );
  }

  return (
    <div className="h-80 lg:h-full min-h-[360px] w-full overflow-hidden rounded-xl border-2 border-[#0B2E78] bg-[#F5F2EA]">
      <Map
        mapId="DEMO_MAP_ID"
        defaultCenter={outlet.location}
        defaultZoom={16}
        gestureHandling="cooperative"
        mapTypeControl={false}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        <AdvancedMarker
          ref={markerRef}
          position={outlet.location}
          title={outlet.displayName}
          onClick={() => setInfoOpen((prev) => !prev)}
        >
          <Pin background="#C8232C" borderColor="#0B2E78" glyphColor="#FAF7F0" scale={1.15} />
        </AdvancedMarker>

        {infoOpen && marker && (
          <InfoWindow anchor={marker} maxWidth={260} onCloseClick={() => setInfoOpen(false)}>
            <div className="space-y-1 p-1 text-[#1C1B1A]">
              <p className="text-sm font-bold text-[#0B2E78]">{outlet.displayName}</p>
              {outlet.rating !== undefined && (
                <p className="font-mono text-xs font-semibold text-[#C8232C]">
                  ★ {outlet.rating.toFixed(1)} ({outlet.userRatingCount ?? 0} ulasan)
                </p>
              )}
              {outlet.shortFormattedAddress && (
                <p className="text-xs text-[#3A2618]">{outlet.shortFormattedAddress}</p>
              )}
              {outlet.googleMapsUri && (
                <a
                  href={outlet.googleMapsUri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 pt-1 text-xs font-bold text-[#0B2E78] underline"
                >
                  <span>Buka di Google Maps</span>
                </a>
              )}
            </div>
          </InfoWindow>
        )}
      </Map>
    </div>
  );
}

function LoadedGoogleMapsSection({ preferredPlaceId }: { preferredPlaceId: string }) {
  const placesLib = useMapsLibrary('places');
  const loadingStatus = useApiLoadingStatus();
  const cacheKey = preferredPlaceId || DEFAULT_PLACE_SEARCH_QUERIES[0];

  const [outlet, setOutlet] = useState<GoogleMapsOutletInfo | null>(() =>
    readSessionPlaceCache(cacheKey)
  );
  const [fetching, setFetching] = useState<boolean>(() => readSessionPlaceCache(cacheKey) === null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    if (loadingStatus === APILoadingStatus.AUTH_FAILURE) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      setErrorMsg('Layanan Google Maps tidak dapat dimuat karena batas kuota atau otorisasi.');
      setFetching(false);
    } else if (loadingStatus === APILoadingStatus.FAILED) {
      setErrorMsg('Gagal memuat Google Maps SDK. Periksa koneksi internet Anda.');
      setFetching(false);
    }
  }, [loadingStatus]);

  useEffect(() => {
    if (!placesLib) return;

    if (reloadNonce === 0) {
      const cached = readSessionPlaceCache(cacheKey);
      if (cached) {
        setOutlet(cached);
        setFetching(false);
        return;
      }
    }

    let cancelled = false;
    setFetching(true);
    setErrorMsg(null);

    const fetchWithFieldSet = async (fields: string[]) => {
      if (preferredPlaceId) {
        const directPlace = new placesLib.Place({
          id: preferredPlaceId,
          requestedLanguage: 'id',
          requestedRegion: 'id',
        });
        await directPlace.fetchFields({ fields });
        return directPlace;
      }

      for (const query of DEFAULT_PLACE_SEARCH_QUERIES) {
        const response = await placesLib.Place.searchByText({
          textQuery: query,
          fields,
          maxResultCount: 3,
          language: 'id',
          region: 'id',
        });
        const candidates = response?.places ?? [];
        if (candidates.length > 0) {
          return candidates[0];
        }
      }
      return null;
    };

    const loadPlaceDetails = async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let matchedPlace: any = null;

        try {
          matchedPlace = await fetchWithFieldSet(GOOGLE_MAPS_PLACE_FIELDS);
        } catch (primaryErr) {
          if (isMapsQuotaOrAuthError(primaryErr)) {
            throw primaryErr;
          }
          matchedPlace = await fetchWithFieldSet(GOOGLE_MAPS_CORE_FIELDS);
        }

        if (cancelled) return;

        if (!matchedPlace) {
          setOutlet(null);
          setErrorMsg('Profil outlet di Google Maps belum ditemukan untuk kueri saat ini.');
          setFetching(false);
          return;
        }

        const isOpenNow = computeIsOpenFromPeriods(
          matchedPlace.regularOpeningHours,
          matchedPlace.utcOffsetMinutes
        );
        const mapped = mapSdkPlaceToOutletInfo(matchedPlace, isOpenNow);
        writeSessionPlaceCache(cacheKey, mapped);
        setOutlet(mapped);
      } catch (err) {
        if (cancelled) return;
        console.warn('Google Maps Places load error:', err);
        if (isMapsQuotaOrAuthError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setErrorMsg('Kuota Google Maps API tercapai. Silakan coba beberapa saat lagi.');
        } else {
          setErrorMsg('Tidak dapat memuat data Google Maps saat ini. Periksa koneksi atau coba ulang.');
        }
      } finally {
        if (!cancelled) {
          setFetching(false);
        }
      }
    };

    void loadPlaceDetails();

    return () => {
      cancelled = true;
    };
  }, [placesLib, preferredPlaceId, cacheKey, reloadNonce]);

  const priceLabel = formatPriceLevelIndonesian(outlet?.priceLevel);
  const statusLabel = formatBusinessStatusIndonesian(outlet?.businessStatus);

  return (
    <section
      id="lokasi-ulasan"
      aria-labelledby="google-maps-outlet-heading"
      className="bg-[#FAF7F0]"
    >
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col gap-4 border-b border-[#0B2E78]/20 pb-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#A84A28]">
              Google Maps · Informasi Resmi Outlet
            </p>
            <h2
              id="google-maps-outlet-heading"
              className="font-condensed mt-1 text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-[#0B2E78] [text-wrap:balance]"
            >
              Lokasi, Jam Buka &amp; Ulasan Pelanggan.
            </h2>
          </div>

          {outlet && (
            <div className="flex flex-wrap items-center gap-2.5">
              {outlet.directionsUri && (
                <a
                  href={outlet.directionsUri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#C8232C] px-4 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-[#A61B23] whitespace-nowrap shrink-0"
                >
                  <Navigation className="h-4 w-4" aria-hidden="true" />
                  <span>Petunjuk Arah</span>
                </a>
              )}
              {outlet.writeAReviewUri && (
                <a
                  href={outlet.writeAReviewUri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0B2E78] px-4 text-xs sm:text-sm font-semibold text-[#FAF7F0] transition-colors hover:bg-[#082259] whitespace-nowrap shrink-0"
                >
                  <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
                  <span>Tulis Ulasan</span>
                </a>
              )}
              {outlet.googleMapsUri && (
                <a
                  href={outlet.googleMapsUri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-2 rounded-lg border-2 border-[#0B2E78] bg-[#F5F2EA] px-4 text-xs sm:text-sm font-semibold text-[#0B2E78] transition-colors hover:bg-[#0B2E78] hover:text-[#FAF7F0] whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  <span>Buka di Google Maps</span>
                </a>
              )}
            </div>
          )}
        </div>

        {/* Loading State */}
        {fetching && !outlet && (
          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12" aria-busy="true">
            <div className="h-80 rounded-xl border border-[#0B2E78]/20 bg-[#F5F2EA] lg:col-span-6 animate-pulse" />
            <div className="h-80 rounded-xl border border-[#0B2E78]/20 bg-[#F5F2EA] lg:col-span-6 animate-pulse" />
          </div>
        )}

        {/* Error / Empty Fallback */}
        {!fetching && !outlet && (
          <div className="mt-8 space-y-6">
            <div className="flex flex-col gap-4 rounded-xl border border-[#0B2E78]/25 bg-[#F5F2EA] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
              <div>
                <p className="font-condensed text-xl font-bold uppercase text-[#0B2E78]">
                  Pratinjau Langsung Sedang Dialihkan ke Google Maps Resmi
                </p>
                <p className="mt-1 text-sm text-[#3A2618]/80">
                  {errorMsg ??
                    'Anda tetap dapat melihat rute, foto outlet, dan ulasan pelanggan langsung di Google Maps.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="inline-flex h-10 items-center gap-2 self-start rounded-lg border-2 border-[#0B2E78] bg-[#FAF7F0] px-4 text-xs font-semibold text-[#0B2E78] hover:bg-[#0B2E78] hover:text-[#FAF7F0] whitespace-nowrap shrink-0 cursor-pointer sm:self-center"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Muat Ulang Data Maps</span>
              </button>
            </div>

            <FreeGoogleMapsOutletCards preferredPlaceId={preferredPlaceId} />
          </div>
        )}

        {/* Main Loaded Content */}
        {outlet && (
          <div className="mt-8 space-y-10">
            {/* 2-Column Split: Interactive Google Map + Outlet Profile Details */}
            <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12 lg:gap-8">
              <div className="lg:col-span-6">
                <InteractiveOutletMap outlet={outlet} />
              </div>

              <div className="lg:col-span-6 rounded-xl border border-[#0B2E78]/25 bg-[#F5F2EA] p-6 sm:p-7 flex flex-col justify-between gap-6">
                {/* Identity & Live Rating */}
                <div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold uppercase tracking-wider text-[#A84A28]">
                    {outlet.primaryTypeDisplayName && <span>{outlet.primaryTypeDisplayName}</span>}
                    {statusLabel && (
                      <>
                        {outlet.primaryTypeDisplayName && <span aria-hidden="true">·</span>}
                        <span className="text-[#0B2E78]">{statusLabel}</span>
                      </>
                    )}
                    {(outlet.priceRangeText || priceLabel) && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {[outlet.priceRangeText, priceLabel].filter(Boolean).join(' · ')}
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="font-condensed mt-1.5 text-2xl sm:text-3xl font-extrabold uppercase text-[#0B2E78]">
                    {outlet.displayName}
                  </h3>

                  {outlet.rating !== undefined && (
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-y border-[#0B2E78]/15 py-3">
                      <span className="font-mono text-3xl font-bold tabular-nums text-[#0B2E78]">
                        {outlet.rating.toFixed(1)}
                      </span>
                      {renderStars(outlet.rating)}
                      <span className="font-mono text-sm font-semibold tabular-nums text-[#3A2618]">
                        {outlet.userRatingCount?.toLocaleString('id-ID') ?? 0} ulasan Google
                      </span>
                      {outlet.isOpenNow !== null && outlet.isOpenNow !== undefined && (
                        <>
                          <span aria-hidden="true" className="text-[#3A2618]/40">
                            ·
                          </span>
                          <span
                            className={`text-xs font-bold uppercase tracking-wider ${
                              outlet.isOpenNow ? 'text-emerald-800' : 'text-[#C8232C]'
                            }`}
                          >
                            {outlet.isOpenNow ? 'Buka Sekarang' : 'Sedang Tutup'}
                          </span>
                        </>
                      )}
                    </div>
                  )}

                  {outlet.editorialSummary && (
                    <p className="mt-3 text-sm leading-relaxed text-[#3A2618]">
                      {outlet.editorialSummary}
                    </p>
                  )}

                  {/* Address, Phone, Website */}
                  <dl className="mt-4 space-y-2.5 text-sm text-[#3A2618]">
                    {outlet.formattedAddress && (
                      <div className="flex items-start gap-2.5">
                        <MapPin
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#C8232C]"
                          aria-hidden="true"
                        />
                        <div>
                          <dt className="sr-only">Alamat</dt>
                          <dd className="leading-snug">
                            {outlet.formattedAddress}
                            {outlet.plusCode && (
                              <span className="block font-mono text-xs text-[#3A2618]/70 mt-0.5">
                                Plus Code: {outlet.plusCode}
                              </span>
                            )}
                          </dd>
                        </div>
                      </div>
                    )}

                    {(outlet.nationalPhoneNumber || outlet.internationalPhoneNumber) && (
                      <div className="flex items-center gap-2.5">
                        <Phone className="h-4 w-4 shrink-0 text-[#0B2E78]" aria-hidden="true" />
                        <dt className="sr-only">Telepon</dt>
                        <dd>
                          <a
                            href={`tel:${outlet.internationalPhoneNumber || outlet.nationalPhoneNumber}`}
                            className="font-mono font-semibold text-[#0B2E78] hover:text-[#C8232C]"
                          >
                            {outlet.nationalPhoneNumber || outlet.internationalPhoneNumber}
                          </a>
                        </dd>
                      </div>
                    )}

                    {outlet.websiteUri && (
                      <div className="flex items-center gap-2.5">
                        <Globe className="h-4 w-4 shrink-0 text-[#0B2E78]" aria-hidden="true" />
                        <dt className="sr-only">Situs Web</dt>
                        <dd className="min-w-0 truncate">
                          <a
                            href={outlet.websiteUri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-[#0B2E78] underline hover:text-[#C8232C]"
                          >
                            {outlet.websiteUri}
                          </a>
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>

                {/* Opening Hours */}
                {outlet.weekdayDescriptions.length > 0 && (
                  <div className="border-t border-[#0B2E78]/15 pt-4">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0B2E78]">
                      <Clock className="h-3.5 w-3.5 text-[#C8232C]" aria-hidden="true" />
                      <span>Jam Operasional</span>
                    </div>
                    <ul className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2 text-xs text-[#3A2618]">
                      {outlet.weekdayDescriptions.map((line) => (
                        <li key={line} className="font-mono tabular-nums leading-relaxed">
                          {line}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Facilities / Attributes (Zero-Pill Clean Typography) */}
                {outlet.facilities.length > 0 && (
                  <div className="border-t border-[#0B2E78]/15 pt-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#0B2E78]">
                      Layanan &amp; Fasilitas Outlet
                    </p>
                    <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#3A2618]">
                      {outlet.facilities.join(' · ')}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Official Google Maps Photos (with mandatory author attribution) */}
            {outlet.photos.length > 0 && (
              <div>
                <div className="flex items-baseline justify-between border-b border-[#0B2E78]/15 pb-2">
                  <h3 className="font-condensed text-2xl font-extrabold uppercase text-[#0B2E78]">
                    Foto Pengunjung &amp; Suasana Outlet
                  </h3>
                  <span className="text-xs font-semibold text-[#3A2618]/75">
                    Sumber: Google Maps
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {outlet.photos.map((photo, idx) => (
                    <figure
                      key={`${photo.uri}-${idx}`}
                      className="overflow-hidden rounded-xl border border-[#0B2E78]/20 bg-[#F5F2EA]"
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden bg-[#F5F2EA]">
                        <img
                          src={photo.uri}
                          alt={`Foto ${outlet.displayName} ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      {photo.authorAttributions.length > 0 && (
                        <figcaption className="truncate px-2.5 py-1.5 text-[11px] text-[#3A2618]/75">
                          Foto:{' '}
                          {photo.authorAttributions[0].uri ? (
                            <a
                              href={photo.authorAttributions[0].uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline hover:text-[#0B2E78]"
                            >
                              {photo.authorAttributions[0].displayName}
                            </a>
                          ) : (
                            photo.authorAttributions[0].displayName
                          )}
                        </figcaption>
                      )}
                    </figure>
                  ))}
                </div>
              </div>
            )}

            {/* Official Google Maps Customer Reviews (with mandatory authorAttribution) */}
            {outlet.reviews.length > 0 && (
              <div>
                <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#0B2E78]/15 pb-3">
                  <div>
                    <h3 className="font-condensed text-2xl font-extrabold uppercase text-[#0B2E78]">
                      Ulasan Google Maps Terbaru
                    </h3>
                    <p className="mt-0.5 text-xs text-[#3A2618]/75">
                      Urutan relevan bawaan Google Maps · Rating &amp; ulasan dikirim langsung melalui halaman resmi Google Maps.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {outlet.writeAReviewUri && (
                      <a
                        href={outlet.writeAReviewUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#0B2E78] px-3.5 text-xs font-semibold text-[#FAF7F0] transition-colors hover:bg-[#082259] whitespace-nowrap shrink-0"
                      >
                        <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Tulis Ulasan di Google Maps</span>
                      </a>
                    )}
                    {(outlet.reviewsUri || outlet.googleMapsUri) && (
                      <a
                        href={outlet.reviewsUri || outlet.googleMapsUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-bold text-[#0B2E78] underline hover:text-[#C8232C] whitespace-nowrap"
                      >
                        Lihat semua di Google Maps
                      </a>
                    )}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {outlet.reviews.map((rev, idx) => (
                    <article
                      key={`${rev.authorAttribution.displayName}-${idx}`}
                      className="flex flex-col justify-between rounded-xl border border-[#0B2E78]/20 bg-[#F5F2EA] p-5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          {rev.rating !== undefined ? (
                            renderStars(rev.rating)
                          ) : (
                            <span className="text-xs font-semibold text-[#0B2E78]">Ulasan</span>
                          )}
                          {rev.relativePublishTimeDescription && (
                            <span className="text-xs text-[#3A2618]/70">
                              {rev.relativePublishTimeDescription}
                            </span>
                          )}
                        </div>

                        <p className="mt-3 text-sm leading-relaxed text-[#3A2618]">
                          {rev.text || 'Memberikan penilaian di Google Maps.'}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#0B2E78]/15 pt-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          {rev.authorAttribution.photoUri ? (
                            <img
                              src={rev.authorAttribution.photoUri}
                              alt={rev.authorAttribution.displayName}
                              referrerPolicy="no-referrer"
                              className="h-7 w-7 shrink-0 rounded-full border border-[#0B2E78]/20 object-cover"
                            />
                          ) : (
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#0B2E78]/25 bg-[#FAF7F0] text-xs font-bold text-[#0B2E78]">
                              {rev.authorAttribution.displayName.charAt(0).toUpperCase()}
                            </span>
                          )}
                          <div className="min-w-0">
                            {rev.authorAttribution.uri ? (
                              <a
                                href={rev.authorAttribution.uri}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block truncate text-xs font-bold text-[#0B2E78] hover:text-[#C8232C] hover:underline"
                              >
                                {rev.authorAttribution.displayName}
                              </a>
                            ) : (
                              <p className="truncate text-xs font-bold text-[#0B2E78]">
                                {rev.authorAttribution.displayName}
                              </p>
                            )}
                          </div>
                        </div>

                        {rev.googleMapsUri && (
                          <a
                            href={rev.googleMapsUri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="shrink-0 text-[11px] font-semibold text-[#3A2618]/75 underline hover:text-[#0B2E78]"
                          >
                            Ulasan
                          </a>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function FreeGoogleMapsOutletCards({ preferredPlaceId }: { preferredPlaceId: string }) {
  const [heroImgError, setHeroImgError] = useState(false);
  const links = buildGoogleMapsPublicLinks(preferredPlaceId);
  const heroBanner = AMBIENCE_BANNERS.HERO_BAR;

  return (
    <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12 lg:gap-8">
      {/* Left: Editorial Outlet Visual + Quick Map Launch */}
      <div className="lg:col-span-6">
        <div className="relative h-72 w-full overflow-hidden rounded-xl border-2 border-[#0B2E78] bg-[#F5F2EA] sm:h-80 lg:h-[460px]">
          {!heroImgError ? (
            <img
              src={heroBanner.image}
              alt={heroBanner.subtitle}
              referrerPolicy="no-referrer"
              onError={() => setHeroImgError(true)}
              className="h-full w-full object-cover object-center"
            />
          ) : (
            <div className="flex h-full flex-col justify-between bg-[#F5F2EA] p-6">
              <span className="lib-oval-stamp self-start px-3 py-1 font-condensed text-xs font-extrabold uppercase tracking-wider">
                日本の食卓
              </span>
              <div>
                <p className="font-condensed text-3xl font-extrabold uppercase text-[#0B2E78]">
                  L.I.B. Purwokerto
                </p>
                <p className="mt-1 text-sm text-[#3A2618]/80">{heroBanner.subtitle}</p>
              </div>
            </div>
          )}

          {!heroImgError && (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B2E78]/90 via-[#0B2E78]/25 to-transparent"
              />
              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 text-[#FAF7F0]">
                <p className="text-xs font-bold uppercase tracking-widest text-[#FAF7F0]/80">
                  L.I.B Purwokerto · 日本の食卓
                </p>
                <p className="font-condensed mt-1 text-2xl sm:text-3xl font-extrabold uppercase">
                  OUR JAPANESE TABLE.
                </p>
                <a
                  href={links.directionsUri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-[#C8232C] px-4 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-[#A61B23]"
                >
                  <Navigation className="h-4 w-4" aria-hidden="true" />
                  <span>Buka Rute di Google Maps</span>
                </a>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Right: Direct Official Google Maps Shortcuts */}
      <div className="lg:col-span-6 rounded-xl border border-[#0B2E78]/25 bg-[#F5F2EA] p-6 sm:p-7 flex flex-col justify-between gap-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#A84A28]">
            Google Maps · Tautan Resmi Outlet
          </p>
          <h3 className="font-condensed mt-1.5 text-2xl sm:text-3xl font-extrabold uppercase text-[#0B2E78]">
            L.I.B — Purwokerto
          </h3>
          <p className="mt-2.5 text-sm leading-relaxed text-[#3A2618]">
            Akses lokasi akurat, jam operasional terbaru, foto suasana outlet, serta rating dan
            ulasan pelanggan langsung melalui halaman resmi Google Maps.
          </p>

          <div className="mt-5 space-y-3">
            <a
              href={links.directionsUri}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 rounded-xl border border-[#0B2E78]/20 bg-[#FAF7F0] p-4 transition-colors hover:border-[#0B2E78]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#C8232C] text-white">
                  <Navigation className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-condensed text-lg font-extrabold uppercase text-[#0B2E78]">
                    Petunjuk Arah &amp; Peta
                  </p>
                  <p className="text-xs text-[#3A2618]/75">
                    Buka rute navigasi langsung di aplikasi Google Maps
                  </p>
                </div>
              </div>
              <ExternalLink className="h-4 w-4 shrink-0 text-[#0B2E78]" aria-hidden="true" />
            </a>

            <a
              href={links.writeAReviewUri}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 rounded-xl border border-[#0B2E78]/20 bg-[#FAF7F0] p-4 transition-colors hover:border-[#0B2E78]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0B2E78] text-[#FAF7F0]">
                  <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-condensed text-lg font-extrabold uppercase text-[#0B2E78]">
                    Tulis Ulasan &amp; Rating Bintang
                  </p>
                  <p className="text-xs text-[#3A2618]/75">
                    Kirim penilaian langsung melalui formulir resmi Google Maps
                  </p>
                </div>
              </div>
              <ExternalLink className="h-4 w-4 shrink-0 text-[#0B2E78]" aria-hidden="true" />
            </a>

            <a
              href={links.placeSearchUri}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 rounded-xl border border-[#0B2E78]/20 bg-[#FAF7F0] p-4 transition-colors hover:border-[#0B2E78]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#0B2E78]/25 bg-[#F5F2EA] text-[#0B2E78]">
                  <Star className="h-4 w-4 fill-[#C8232C] text-[#C8232C]" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-condensed text-lg font-extrabold uppercase text-[#0B2E78]">
                    Lihat Ulasan &amp; Foto Pengunjung
                  </p>
                  <p className="text-xs text-[#3A2618]/75">
                    Cek jam buka hari ini dan seluruh ulasan terbaru di Google Maps
                  </p>
                </div>
              </div>
              <ExternalLink className="h-4 w-4 shrink-0 text-[#0B2E78]" aria-hidden="true" />
            </a>
          </div>
        </div>

        <p className="border-t border-[#0B2E78]/15 pt-3 text-xs text-[#3A2618]/75">
          Seluruh rute, jam buka terkini, foto, dan ulasan terhubung langsung ke profil resmi Google Maps.
        </p>
      </div>
    </div>
  );
}

function FreeGoogleMapsOutletSection({ preferredPlaceId }: { preferredPlaceId: string }) {
  const links = buildGoogleMapsPublicLinks(preferredPlaceId);

  return (
    <section
      id="lokasi-ulasan"
      aria-labelledby="google-maps-outlet-heading"
      className="bg-[#FAF7F0]"
    >
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="flex flex-col gap-4 border-b border-[#0B2E78]/20 pb-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#A84A28]">
              Google Maps · Informasi Resmi Outlet
            </p>
            <h2
              id="google-maps-outlet-heading"
              className="font-condensed mt-1 text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-[#0B2E78] [text-wrap:balance]"
            >
              Lokasi, Rute &amp; Ulasan Pelanggan.
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={links.directionsUri}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#C8232C] px-4 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-[#A61B23] whitespace-nowrap shrink-0"
            >
              <Navigation className="h-4 w-4" aria-hidden="true" />
              <span>Petunjuk Arah</span>
            </a>
            <a
              href={links.writeAReviewUri}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0B2E78] px-4 text-xs sm:text-sm font-semibold text-[#FAF7F0] transition-colors hover:bg-[#082259] whitespace-nowrap shrink-0"
            >
              <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
              <span>Tulis Ulasan</span>
            </a>
            <a
              href={links.placeSearchUri}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-lg border-2 border-[#0B2E78] bg-[#F5F2EA] px-4 text-xs sm:text-sm font-semibold text-[#0B2E78] transition-colors hover:bg-[#0B2E78] hover:text-[#FAF7F0] whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              <span>Buka di Google Maps</span>
            </a>
          </div>
        </div>

        <div className="mt-8">
          <FreeGoogleMapsOutletCards preferredPlaceId={preferredPlaceId} />
        </div>
      </div>
    </section>
  );
}

export function GoogleMapsOutletSection() {
  const runtimeEnv =
    typeof import.meta !== 'undefined'
      ? ((import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {})
      : {};
  const apiKey = resolveGoogleMapsApiKey(runtimeEnv);
  const preferredPlaceId = resolvePreferredPlaceId(runtimeEnv);

  if (!apiKey) {
    return <FreeGoogleMapsOutletSection preferredPlaceId={preferredPlaceId} />;
  }

  return <LoadedGoogleMapsSection preferredPlaceId={preferredPlaceId} />;
}
