import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGoogleMapsDirectionsUri,
  buildGoogleMapsPublicLinks,
  buildGoogleMapsWriteReviewUri,
  computeIsOpenFromPeriods,
  extractFacilityBadges,
  formatBusinessStatusIndonesian,
  formatPriceLevelIndonesian,
  formatPriceRangeIndonesian,
  isMapsQuotaOrAuthError,
  mapSdkPlaceToOutletInfo,
  resolveGoogleMapsApiKey,
} from './googleMapsPlace';

test('resolveGoogleMapsApiKey and quota error detection work safely without false positives', () => {
  assert.equal(resolveGoogleMapsApiKey({ VITE_GOOGLE_MAPS_API_KEY: ' key-123 ' }), 'key-123');
  assert.equal(resolveGoogleMapsApiKey({}), '');

  assert.equal(isMapsQuotaOrAuthError(new Error('RESOURCE_EXHAUSTED: quota exceeded')), true);
  assert.equal(isMapsQuotaOrAuthError(new Error('OVER_QUERY_LIMIT')), true);
  assert.equal(isMapsQuotaOrAuthError(new Error('HTTP status: 429')), true);
  assert.equal(isMapsQuotaOrAuthError(new Error('No places found')), false);
  assert.equal(isMapsQuotaOrAuthError(null), false);
});

test('price level, price range, business status, and JS SDK facility badges map cleanly to Indonesian', () => {
  assert.equal(formatPriceLevelIndonesian('PRICE_LEVEL_MODERATE'), 'Menengah ($$)');
  assert.equal(formatPriceLevelIndonesian('INEXPENSIVE'), 'Terjangkau ($)');
  assert.equal(
    formatPriceRangeIndonesian({
      startPrice: { units: 25000, currencyCode: 'IDR' },
      endPrice: { units: 50000, currencyCode: 'IDR' },
    }),
    'Rp25.000–Rp50.000 / orang'
  );
  assert.equal(formatBusinessStatusIndonesian('OPERATIONAL'), 'Beroperasi');
  assert.equal(formatBusinessStatusIndonesian('CLOSED_TEMPORARILY'), 'Tutup Sementara');

  const badges = extractFacilityBadges({
    hasDineIn: true,
    hasTakeout: true,
    hasDelivery: false,
    isGoodForGroups: true,
    parkingOptions: { hasPaidParkingLot: true },
    paymentOptions: { acceptsNFC: true },
    accessibilityOptions: { hasWheelchairAccessibleEntrance: true },
  });
  assert.deepEqual(badges, [
    'Makan di tempat',
    'Bawa pulang',
    'Cocok untuk grup',
    'Akses kursi roda',
    'Tersedia area parkir',
    'Kartu & NFC / QRIS',
  ]);
});

test('computeIsOpenFromPeriods handles overnight hours (10:00-02:00 WIB) accurately', () => {
  const periods = [
    { open: { day: 0, hour: 10, minute: 0 }, close: { day: 1, hour: 2, minute: 0 } },
    { open: { day: 6, hour: 10, minute: 0 }, close: { day: 0, hour: 2, minute: 0 } },
  ];
  // Sunday 18:00 WIB = 11:00 UTC on 2026-11-29 (Sunday)
  const openSundayEvening = Date.UTC(2026, 10, 29, 11, 0, 0);
  assert.equal(computeIsOpenFromPeriods({ periods }, 420, openSundayEvening), true);

  // Sunday 01:15 WIB (carried over from Saturday 10:00–02:00) = Saturday 18:15 UTC on 2026-11-28
  const openSundayEarlyAm = Date.UTC(2026, 10, 28, 18, 15, 0);
  assert.equal(computeIsOpenFromPeriods({ periods }, 420, openSundayEarlyAm), true);

  // Sunday 05:00 WIB = Saturday 22:00 UTC on 2026-11-28
  const closedEarlyMorning = Date.UTC(2026, 10, 28, 22, 0, 0);
  assert.equal(computeIsOpenFromPeriods({ periods }, 420, closedEarlyMorning), false);
});

test('mapSdkPlaceToOutletInfo extracts rating, reviews with attribution, photos, hours, and directions link', () => {
  const mapped = mapSdkPlaceToOutletInfo(
    {
      id: 'ChIJTestPurwokerto123',
      displayName: 'LIB Noodle Bar',
      primaryTypeDisplayName: 'Restoran',
      businessStatus: 'OPERATIONAL',
      rating: 4.8,
      userRatingCount: 209,
      priceLevel: 'INEXPENSIVE',
      priceRange: {
        startPrice: { units: 25000, currencyCode: 'IDR' },
        endPrice: { units: 50000, currencyCode: 'IDR' },
      },
      formattedAddress: 'Jl. Gelora Indah I No.39, Purwokerto',
      location: { lat: () => -7.4204662, lng: () => 109.2515312 },
      nationalPhoneNumber: '0896-0555-5662',
      googleMapsURI: 'https://maps.google.com/?cid=12115119761975002131',
      googleMapsLinks: {
        reviewsURI: 'https://www.google.com/maps/place//data=!reviews',
        writeAReviewURI: 'https://www.google.com/maps/place//data=!writereview',
      },
      regularOpeningHours: {
        weekdayDescriptions: ['Senin: 10.00–02.00', 'Selasa: 10.00–02.00'],
      },
      photos: [
        {
          getURI: () => 'https://lh3.googleusercontent.com/place-photo-1',
          widthPx: 800,
          heightPx: 600,
          authorAttributions: [{ displayName: 'Budi', uri: 'https://maps.google.com/contrib/1' }],
        },
      ],
      reviews: [
        {
          rating: 5,
          text: 'Ramen dan yakitori enak sekali!',
          relativePublishTimeDescription: 'seminggu yang lalu',
          authorAttribution: {
            displayName: 'Siti',
            uri: 'https://maps.google.com/contrib/2',
            photoURI: 'https://lh3.googleusercontent.com/avatar-2',
          },
        },
      ],
      hasDineIn: true,
    },
    true,
    1700000000000
  );

  assert.equal(mapped.placeId, 'ChIJTestPurwokerto123');
  assert.equal(mapped.rating, 4.8);
  assert.equal(mapped.userRatingCount, 209);
  assert.equal(mapped.priceRangeText, 'Rp25.000–Rp50.000 / orang');
  assert.equal(mapped.isOpenNow, true);
  assert.deepEqual(mapped.location, { lat: -7.4204662, lng: 109.2515312 });
  assert.equal(mapped.photos.length, 1);
  assert.equal(mapped.photos[0].authorAttributions[0].displayName, 'Budi');
  assert.equal(mapped.reviews.length, 1);
  assert.equal(mapped.reviews[0].authorAttribution.displayName, 'Siti');
  assert.equal(mapped.facilities.includes('Makan di tempat'), true);
  assert.equal(mapped.reviewsUri, 'https://www.google.com/maps/place//data=!reviews');
  assert.equal(mapped.writeAReviewUri, 'https://www.google.com/maps/place//data=!writereview');
  assert.equal(
    mapped.directionsUri,
    buildGoogleMapsDirectionsUri('LIB Noodle Bar', 'ChIJTestPurwokerto123', {
      lat: -7.4204662,
      lng: 109.2515312,
    })
  );
});

test('buildGoogleMapsWriteReviewUri prefers SDK writeAReviewURI and falls back safely to Place ID URL', () => {
  assert.equal(
    buildGoogleMapsWriteReviewUri('ChIJTest123', 'https://www.google.com/maps/place//data=!12e1'),
    'https://www.google.com/maps/place//data=!12e1'
  );
  assert.equal(
    buildGoogleMapsWriteReviewUri('ChIJTest 123', null),
    'https://search.google.com/local/writereview?placeid=ChIJTest%20123'
  );
  assert.equal(buildGoogleMapsWriteReviewUri('', ''), undefined);
});

test('buildGoogleMapsPublicLinks constructs clean free fallback links with or without Place ID', () => {
  const withoutId = buildGoogleMapsPublicLinks('');
  assert.equal(
    withoutId.placeSearchUri,
    'https://www.google.com/maps/search/?api=1&query=LIB+Noodle+Bar+Purwokerto'
  );
  assert.equal(
    withoutId.directionsUri,
    'https://www.google.com/maps/dir/?api=1&destination=LIB+Noodle+Bar+Purwokerto'
  );
  assert.equal(withoutId.writeAReviewUri, withoutId.placeSearchUri);

  const withId = buildGoogleMapsPublicLinks('ChIJMxSwKgBfZS4RE8TVHzyNIag');
  assert.equal(
    withId.placeSearchUri,
    'https://www.google.com/maps/search/?api=1&query=LIB+Noodle+Bar+Purwokerto&query_place_id=ChIJMxSwKgBfZS4RE8TVHzyNIag'
  );
  assert.equal(
    withId.directionsUri,
    'https://www.google.com/maps/dir/?api=1&destination=LIB+Noodle+Bar+Purwokerto&destination_place_id=ChIJMxSwKgBfZS4RE8TVHzyNIag'
  );
  assert.equal(
    withId.writeAReviewUri,
    'https://search.google.com/local/writereview?placeid=ChIJMxSwKgBfZS4RE8TVHzyNIag'
  );
});
