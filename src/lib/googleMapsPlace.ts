export interface GoogleMapsPhotoInfo {
  uri: string;
  widthPx?: number;
  heightPx?: number;
  googleMapsUri?: string;
  authorAttributions: {
    displayName: string;
    uri?: string;
  }[];
}

export interface GoogleMapsReviewInfo {
  rating?: number;
  text: string;
  relativePublishTimeDescription?: string;
  publishTime?: string;
  googleMapsUri?: string;
  authorAttribution: {
    displayName: string;
    uri?: string;
    photoUri?: string;
  };
}

export interface GoogleMapsOutletInfo {
  placeId: string;
  displayName: string;
  primaryTypeDisplayName?: string;
  editorialSummary?: string;
  businessStatus?: string;
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  priceRangeText?: string;
  formattedAddress?: string;
  shortFormattedAddress?: string;
  plusCode?: string;
  location?: { lat: number; lng: number };
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  googleMapsUri?: string;
  reviewsUri?: string;
  writeAReviewUri?: string;
  directionsUri?: string;
  isOpenNow?: boolean | null;
  weekdayDescriptions: string[];
  photos: GoogleMapsPhotoInfo[];
  reviews: GoogleMapsReviewInfo[];
  facilities: string[];
  fetchedAtMs: number;
}

export const DEFAULT_PLACE_SEARCH_QUERIES = [
  'L.I.B Our Japanese Table Purwokerto',
  'LIB Noodle Bar Purwokerto',
  'LIB Purwokerto',
];

export const GOOGLE_MAPS_CORE_FIELDS: string[] = [
  'id',
  'displayName',
  'primaryTypeDisplayName',
  'businessStatus',
  'rating',
  'userRatingCount',
  'priceLevel',
  'formattedAddress',
  'shortFormattedAddress',
  'plusCode',
  'location',
  'nationalPhoneNumber',
  'internationalPhoneNumber',
  'websiteURI',
  'googleMapsURI',
  'regularOpeningHours',
  'utcOffsetMinutes',
  'photos',
  'reviews',
];

export const GOOGLE_MAPS_PLACE_FIELDS: string[] = [
  ...GOOGLE_MAPS_CORE_FIELDS,
  'googleMapsLinks',
  'editorialSummary',
  'priceRange',
  'hasDineIn',
  'hasTakeout',
  'hasDelivery',
  'hasCurbsidePickup',
  'isReservable',
  'hasOutdoorSeating',
  'isGoodForGroups',
  'isGoodForChildren',
  'hasRestroom',
  'hasLiveMusic',
  'hasMenuForChildren',
  'isGoodForWatchingSports',
  'allowsDogs',
  'servesBreakfast',
  'servesBrunch',
  'servesLunch',
  'servesDinner',
  'servesCoffee',
  'servesDessert',
  'servesVegetarianFood',
  'servesBeer',
  'servesWine',
  'servesCocktails',
  'parkingOptions',
  'paymentOptions',
  'accessibilityOptions',
];

export function resolveGoogleMapsApiKey(env: Record<string, string | undefined>): string {
  return (env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();
}

export function resolvePreferredPlaceId(env: Record<string, string | undefined>): string {
  return (env.VITE_GOOGLE_MAPS_PLACE_ID ?? '').trim();
}

export function isMapsQuotaOrAuthError(err: unknown): boolean {
  if (!err) return false;
  const text =
    err instanceof Error
      ? `${err.name} ${err.message}`
      : typeof err === 'object'
      ? JSON.stringify(err)
      : String(err);
  const upper = text.toUpperCase();
  return (
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('OVER_QUERY_LIMIT') ||
    upper.includes('OVERQUOTAMAPERROR') ||
    upper.includes('QUOTAEXCEEDEDERROR') ||
    upper.includes('REQUEST_DENIED') ||
    upper.includes('STATUS: 429') ||
    upper.includes('(429)')
  );
}

export function formatPriceLevelIndonesian(priceLevel?: string | null): string | null {
  if (!priceLevel) return null;
  const upper = String(priceLevel).toUpperCase();
  if (upper.includes('INEXPENSIVE')) return 'Terjangkau ($)';
  if (upper.includes('MODERATE')) return 'Menengah ($$)';
  if (upper.includes('VERY_EXPENSIVE')) return 'Premium ($$$$)';
  if (upper.includes('EXPENSIVE')) return 'Eksklusif ($$$)';
  if (upper.includes('FREE')) return 'Gratis';
  return null;
}

interface PriceMoneySource {
  units?: number | string | null;
  nanos?: number | null;
  currencyCode?: string | null;
}

export interface PriceRangeSource {
  startPrice?: PriceMoneySource | null;
  endPrice?: PriceMoneySource | null;
}

function formatMoneyAmount(money?: PriceMoneySource | null): string | null {
  if (!money || money.units === undefined || money.units === null) return null;
  const numericUnits = Number(money.units);
  if (!Number.isFinite(numericUnits)) return null;
  const currency = String(money.currencyCode ?? 'IDR').toUpperCase();
  if (currency === 'IDR') {
    return `Rp${Math.round(numericUnits).toLocaleString('id-ID')}`;
  }
  return `${currency} ${numericUnits.toLocaleString('id-ID')}`;
}

export function formatPriceRangeIndonesian(priceRange?: PriceRangeSource | null): string | undefined {
  if (!priceRange) return undefined;
  const start = formatMoneyAmount(priceRange.startPrice);
  const end = formatMoneyAmount(priceRange.endPrice);
  if (start && end) return `${start}–${end} / orang`;
  if (start) return `Mulai ${start} / orang`;
  if (end) return `Hingga ${end} / orang`;
  return undefined;
}

export function formatBusinessStatusIndonesian(status?: string | null): string | null {
  if (!status) return null;
  const upper = String(status).toUpperCase();
  if (upper === 'OPERATIONAL') return 'Beroperasi';
  if (upper === 'CLOSED_TEMPORARILY') return 'Tutup Sementara';
  if (upper === 'CLOSED_PERMANENTLY') return 'Tutup Permanen';
  if (upper === 'FUTURE_OPENING') return 'Segera Buka';
  return null;
}

export interface OpeningHoursPointSource {
  day: number;
  hour: number;
  minute: number;
}

export interface OpeningHoursPeriodSource {
  open?: OpeningHoursPointSource | null;
  close?: OpeningHoursPointSource | null;
}

export interface RegularOpeningHoursSource {
  periods?: OpeningHoursPeriodSource[] | null;
  weekdayDescriptions?: string[] | null;
}

const MINUTES_PER_WEEK = 7 * 24 * 60;

function toWeekMinute(point: OpeningHoursPointSource): number {
  return ((point.day % 7) * 24 + point.hour) * 60 + point.minute;
}

export function computeIsOpenFromPeriods(
  regularOpeningHours?: RegularOpeningHoursSource | null,
  utcOffsetMinutes?: number | null,
  nowMs = Date.now()
): boolean | null {
  const periods = regularOpeningHours?.periods;
  if (!Array.isArray(periods) || periods.length === 0) return null;

  if (
    periods.length === 1 &&
    periods[0]?.open &&
    !periods[0]?.close &&
    periods[0].open.hour === 0 &&
    periods[0].open.minute === 0
  ) {
    return true;
  }

  const offsetMin = typeof utcOffsetMinutes === 'number' && Number.isFinite(utcOffsetMinutes)
    ? utcOffsetMinutes
    : 420; // Default WIB (UTC+7)
  const localDate = new Date(nowMs + offsetMin * 60 * 1000);
  const currentWeekMin =
    (localDate.getUTCDay() * 24 + localDate.getUTCHours()) * 60 + localDate.getUTCMinutes();

  for (const period of periods) {
    if (!period?.open) continue;
    const startMin = toWeekMinute(period.open);
    if (!period.close) {
      if (currentWeekMin >= startMin) return true;
      continue;
    }
    const endMin = toWeekMinute(period.close);
    if (endMin > startMin) {
      if (currentWeekMin >= startMin && currentWeekMin < endMin) return true;
    } else {
      // Wraps past Saturday 23:59 into Sunday 00:00+
      const wrappedEnd = endMin + MINUTES_PER_WEEK;
      const adjustedNow =
        currentWeekMin < startMin ? currentWeekMin + MINUTES_PER_WEEK : currentWeekMin;
      if (adjustedNow >= startMin && adjustedNow < wrappedEnd) return true;
    }
  }

  return false;
}

export interface PlaceFacilitySource {
  hasDineIn?: boolean | null;
  dineIn?: boolean | null;
  hasTakeout?: boolean | null;
  takeout?: boolean | null;
  hasDelivery?: boolean | null;
  delivery?: boolean | null;
  hasCurbsidePickup?: boolean | null;
  curbsidePickup?: boolean | null;
  isReservable?: boolean | null;
  reservable?: boolean | null;
  hasOutdoorSeating?: boolean | null;
  outdoorSeating?: boolean | null;
  isGoodForGroups?: boolean | null;
  goodForGroups?: boolean | null;
  isGoodForChildren?: boolean | null;
  goodForChildren?: boolean | null;
  hasRestroom?: boolean | null;
  restroom?: boolean | null;
  hasLiveMusic?: boolean | null;
  liveMusic?: boolean | null;
  hasMenuForChildren?: boolean | null;
  menuForChildren?: boolean | null;
  isGoodForWatchingSports?: boolean | null;
  allowsDogs?: boolean | null;
  servesBreakfast?: boolean | null;
  servesBrunch?: boolean | null;
  servesLunch?: boolean | null;
  servesDinner?: boolean | null;
  servesCoffee?: boolean | null;
  servesDessert?: boolean | null;
  servesVegetarianFood?: boolean | null;
  servesBeer?: boolean | null;
  servesWine?: boolean | null;
  servesCocktails?: boolean | null;
  accessibilityOptions?: {
    hasWheelchairAccessibleEntrance?: boolean | null;
    wheelchairAccessibleEntrance?: boolean | null;
    hasWheelchairAccessibleParking?: boolean | null;
    wheelchairAccessibleParking?: boolean | null;
    hasWheelchairAccessibleRestroom?: boolean | null;
    wheelchairAccessibleRestroom?: boolean | null;
    hasWheelchairAccessibleSeating?: boolean | null;
    wheelchairAccessibleSeating?: boolean | null;
  } | null;
  parkingOptions?: {
    hasFreeParkingLot?: boolean | null;
    freeParkingLot?: boolean | null;
    hasFreeStreetParking?: boolean | null;
    freeStreetParking?: boolean | null;
    hasFreeGarageParking?: boolean | null;
    freeGarageParking?: boolean | null;
    hasPaidParkingLot?: boolean | null;
    paidParkingLot?: boolean | null;
    hasPaidStreetParking?: boolean | null;
    paidStreetParking?: boolean | null;
    hasPaidGarageParking?: boolean | null;
    paidGarageParking?: boolean | null;
    hasValetParking?: boolean | null;
    valetParking?: boolean | null;
  } | null;
  paymentOptions?: {
    acceptsCreditCards?: boolean | null;
    acceptsDebitCards?: boolean | null;
    acceptsCashOnly?: boolean | null;
    acceptsNFC?: boolean | null;
    acceptsNfc?: boolean | null;
  } | null;
}

export function extractFacilityBadges(place: PlaceFacilitySource): string[] {
  const badges: string[] = [];
  if (place.hasDineIn ?? place.dineIn) badges.push('Makan di tempat');
  if (place.hasTakeout ?? place.takeout) badges.push('Bawa pulang');
  if (place.hasDelivery ?? place.delivery) badges.push('Pesan antar');
  if (place.hasCurbsidePickup ?? place.curbsidePickup) badges.push('Ambil di tepi jalan');
  if (place.isReservable ?? place.reservable) badges.push('Bisa reservasi');
  if (place.hasOutdoorSeating ?? place.outdoorSeating) badges.push('Area outdoor');
  if (place.isGoodForGroups ?? place.goodForGroups) badges.push('Cocok untuk grup');
  if (place.isGoodForChildren ?? place.goodForChildren) badges.push('Ramah anak');
  if (place.hasMenuForChildren ?? place.menuForChildren) badges.push('Menu anak');
  if (place.hasRestroom ?? place.restroom) badges.push('Tersedia toilet');
  if (place.hasLiveMusic ?? place.liveMusic) badges.push('Live music');
  if (place.isGoodForWatchingSports) badges.push('Nonton bareng');
  if (place.allowsDogs) badges.push('Ramah hewan peliharaan');
  if (place.servesBreakfast) badges.push('Sarapan');
  if (place.servesBrunch) badges.push('Brunch');
  if (place.servesLunch) badges.push('Makan siang');
  if (place.servesDinner) badges.push('Makan malam');
  if (place.servesCoffee) badges.push('Tersedia kopi');
  if (place.servesDessert) badges.push('Makanan penutup');
  if (place.servesVegetarianFood) badges.push('Menu vegetarian');

  const acc = place.accessibilityOptions;
  if (
    acc?.hasWheelchairAccessibleEntrance ||
    acc?.wheelchairAccessibleEntrance ||
    acc?.hasWheelchairAccessibleSeating ||
    acc?.wheelchairAccessibleSeating
  ) {
    badges.push('Akses kursi roda');
  }

  const park = place.parkingOptions;
  if (
    park?.hasFreeParkingLot ||
    park?.freeParkingLot ||
    park?.hasFreeStreetParking ||
    park?.freeStreetParking ||
    park?.hasFreeGarageParking ||
    park?.freeGarageParking
  ) {
    badges.push('Parkir gratis');
  } else if (
    park?.hasPaidParkingLot ||
    park?.paidParkingLot ||
    park?.hasPaidStreetParking ||
    park?.paidStreetParking ||
    park?.hasPaidGarageParking ||
    park?.paidGarageParking ||
    park?.hasValetParking ||
    park?.valetParking
  ) {
    badges.push('Tersedia area parkir');
  }

  const pay = place.paymentOptions;
  if (pay?.acceptsNFC || pay?.acceptsNfc || pay?.acceptsCreditCards || pay?.acceptsDebitCards) {
    badges.push('Kartu & NFC / QRIS');
  } else if (pay?.acceptsCashOnly) {
    badges.push('Tunai');
  }

  return badges;
}

export function buildGoogleMapsDirectionsUri(
  displayName: string,
  placeId: string,
  location?: { lat: number; lng: number }
): string {
  const params = new URLSearchParams({ api: '1' });
  if (location) {
    params.set('destination', `${location.lat},${location.lng}`);
  } else {
    params.set('destination', displayName);
  }
  if (placeId) {
    params.set('destination_place_id', placeId);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function buildGoogleMapsWriteReviewUri(
  placeId?: string,
  sdkWriteReviewUri?: string | null
): string | undefined {
  const trimmedSdk = typeof sdkWriteReviewUri === 'string' ? sdkWriteReviewUri.trim() : '';
  if (trimmedSdk) return trimmedSdk;
  const trimmedId = typeof placeId === 'string' ? placeId.trim() : '';
  if (!trimmedId) return undefined;
  return `https://search.google.com/local/writereview?placeid=${encodeURIComponent(trimmedId)}`;
}

export interface GoogleMapsPublicLinks {
  placeSearchUri: string;
  directionsUri: string;
  writeAReviewUri: string;
}

export function buildGoogleMapsPublicLinks(preferredPlaceId?: string): GoogleMapsPublicLinks {
  const cleanId = typeof preferredPlaceId === 'string' ? preferredPlaceId.trim() : '';
  const queryLabel = 'LIB Noodle Bar Purwokerto';

  const searchParams = new URLSearchParams({
    api: '1',
    query: queryLabel,
  });
  if (cleanId) {
    searchParams.set('query_place_id', cleanId);
  }
  const placeSearchUri = `https://www.google.com/maps/search/?${searchParams.toString()}`;
  const directionsUri = buildGoogleMapsDirectionsUri(queryLabel, cleanId);
  const writeAReviewUri = buildGoogleMapsWriteReviewUri(cleanId) ?? placeSearchUri;

  return {
    placeSearchUri,
    directionsUri,
    writeAReviewUri,
  };
}

export function mapSdkPlaceToOutletInfo(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  place: any,
  isOpenNow?: boolean | null,
  fetchedAtMs = Date.now()
): GoogleMapsOutletInfo {
  const rawLoc = place?.location;
  const lat =
    rawLoc && typeof rawLoc.lat === 'function'
      ? Number(rawLoc.lat())
      : typeof rawLoc?.lat === 'number'
      ? rawLoc.lat
      : undefined;
  const lng =
    rawLoc && typeof rawLoc.lng === 'function'
      ? Number(rawLoc.lng())
      : typeof rawLoc?.lng === 'number'
      ? rawLoc.lng
      : undefined;
  const location =
    lat !== undefined && lng !== undefined && Number.isFinite(lat) && Number.isFinite(lng)
      ? { lat, lng }
      : undefined;

  const placeId = String(place?.id ?? '');
  const displayName =
    typeof place?.displayName === 'string'
      ? place.displayName
      : place?.displayName?.text ?? 'L.I.B Purwokerto';

  const rawPhotos = Array.isArray(place?.photos) ? place.photos.slice(0, 8) : [];
  const photos: GoogleMapsPhotoInfo[] = rawPhotos
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .map((photo: any) => {
      let uri = '';
      try {
        uri = typeof photo?.getURI === 'function' ? photo.getURI({ maxWidth: 800, maxHeight: 600 }) : '';
      } catch {
        uri = '';
      }
      if (!uri) return null;
      const rawAttributions = Array.isArray(photo?.authorAttributions)
        ? photo.authorAttributions
        : [];
      return {
        uri,
        widthPx: typeof photo?.widthPx === 'number' ? photo.widthPx : undefined,
        heightPx: typeof photo?.heightPx === 'number' ? photo.heightPx : undefined,
        googleMapsUri: typeof photo?.googleMapsURI === 'string' ? photo.googleMapsURI : undefined,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        authorAttributions: rawAttributions.map((attr: any) => ({
          displayName: String(attr?.displayName ?? 'Kontributor Google Maps'),
          uri: typeof attr?.uri === 'string' ? attr.uri : undefined,
        })),
      };
    })
    .filter((p: GoogleMapsPhotoInfo | null): p is GoogleMapsPhotoInfo => p !== null);

  const rawReviews = Array.isArray(place?.reviews) ? place.reviews.slice(0, 5) : [];
  const reviews: GoogleMapsReviewInfo[] = rawReviews
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .map((rev: any) => {
      const text =
        typeof rev?.text === 'string'
          ? rev.text
          : typeof rev?.originalText === 'string'
          ? rev.originalText
          : rev?.text?.text ?? rev?.originalText?.text ?? '';
      const authorName =
        rev?.authorAttribution?.displayName ?? 'Pengunjung Google Maps';
      return {
        rating: typeof rev?.rating === 'number' ? rev.rating : undefined,
        text: String(text).trim(),
        relativePublishTimeDescription:
          typeof rev?.relativePublishTimeDescription === 'string'
            ? rev.relativePublishTimeDescription
            : undefined,
        publishTime:
          rev?.publishTime instanceof Date
            ? rev.publishTime.toISOString()
            : typeof rev?.publishTime === 'string'
            ? rev.publishTime
            : undefined,
        googleMapsUri: typeof rev?.googleMapsURI === 'string'
          ? rev.googleMapsURI
          : typeof rev?.googleMapsUri === 'string'
          ? rev.googleMapsUri
          : undefined,
        authorAttribution: {
          displayName: String(authorName),
          uri: typeof rev?.authorAttribution?.uri === 'string' ? rev.authorAttribution.uri : undefined,
          photoUri:
            typeof rev?.authorAttribution?.photoURI === 'string'
              ? rev.authorAttribution.photoURI
              : typeof rev?.authorAttribution?.photoUri === 'string'
              ? rev.authorAttribution.photoUri
              : undefined,
        },
      };
    });

  const weekdayDescriptions: string[] = Array.isArray(
    place?.regularOpeningHours?.weekdayDescriptions
  )
    ? place.regularOpeningHours.weekdayDescriptions.map(String)
    : [];

  const computedOpen =
    isOpenNow !== undefined
      ? isOpenNow
      : computeIsOpenFromPeriods(
          place?.regularOpeningHours,
          typeof place?.utcOffsetMinutes === 'number' ? place.utcOffsetMinutes : undefined,
          fetchedAtMs
        );

  const plusCode =
    typeof place?.plusCode === 'string'
      ? place.plusCode
      : place?.plusCode?.compoundCode ?? place?.plusCode?.globalCode ?? undefined;

  const googleMapsUri =
    typeof place?.googleMapsURI === 'string'
      ? place.googleMapsURI
      : typeof place?.googleMapsUri === 'string'
      ? place.googleMapsUri
      : undefined;

  const links = place?.googleMapsLinks;
  const reviewsUri =
    typeof links?.reviewsURI === 'string'
      ? links.reviewsURI
      : typeof links?.reviewsUri === 'string'
      ? links.reviewsUri
      : googleMapsUri;
  const writeAReviewUri = buildGoogleMapsWriteReviewUri(
    placeId,
    links?.writeAReviewURI ?? links?.writeAReviewUri
  );

  const priceRangeText = formatPriceRangeIndonesian(place?.priceRange);

  return {
    placeId,
    displayName,
    primaryTypeDisplayName:
      typeof place?.primaryTypeDisplayName === 'string'
        ? place.primaryTypeDisplayName
        : place?.primaryTypeDisplayName?.text ?? undefined,
    editorialSummary:
      typeof place?.editorialSummary === 'string'
        ? place.editorialSummary
        : place?.editorialSummary?.text ?? undefined,
    businessStatus:
      typeof place?.businessStatus === 'string' ? place.businessStatus : undefined,
    rating: typeof place?.rating === 'number' ? place.rating : undefined,
    userRatingCount:
      typeof place?.userRatingCount === 'number' ? place.userRatingCount : undefined,
    priceLevel: typeof place?.priceLevel === 'string' ? place.priceLevel : undefined,
    priceRangeText,
    formattedAddress:
      typeof place?.formattedAddress === 'string' ? place.formattedAddress : undefined,
    shortFormattedAddress:
      typeof place?.shortFormattedAddress === 'string'
        ? place.shortFormattedAddress
        : undefined,
    plusCode,
    location,
    nationalPhoneNumber:
      typeof place?.nationalPhoneNumber === 'string' ? place.nationalPhoneNumber : undefined,
    internationalPhoneNumber:
      typeof place?.internationalPhoneNumber === 'string'
        ? place.internationalPhoneNumber
        : undefined,
    websiteUri:
      typeof place?.websiteURI === 'string'
        ? place.websiteURI
        : typeof place?.websiteUri === 'string'
        ? place.websiteUri
        : undefined,
    googleMapsUri,
    reviewsUri,
    writeAReviewUri,
    directionsUri: buildGoogleMapsDirectionsUri(displayName, placeId, location),
    isOpenNow: computedOpen,
    weekdayDescriptions,
    photos,
    reviews,
    facilities: extractFacilityBadges(place ?? {}),
    fetchedAtMs,
  };
}
