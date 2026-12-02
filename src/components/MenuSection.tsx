import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useOrderContext } from '../context/OrderContext';
import {
  AMBIENCE_BANNERS,
  MENU_CATEGORIES,
  PEOPLE_LOVE_IDS,
  type AmbienceBanner,
  type CategoryMeta,
} from '../data/initialMenuData';
import type { MenuCategory, MenuItem } from '../types';
import { formatDurationHuman, formatRupiah } from '../utils/formatters';
import { STATION_LABELS } from '../utils/waitTimeEngine';

function CategoryLineArt({ category, name }: { category: MenuCategory; name: string }) {
  const lower = name.toLowerCase();

  if (category === 'BROTH NOODLE' || category === 'DRY NOODLE') {
    return (
      <svg viewBox="0 0 120 96" className="h-20 w-24" fill="none" aria-hidden="true">
        <path
          d="M20 44 C20 72, 100 72, 100 44 Z"
          fill="#FAF7F0"
          stroke="#0B2E78"
          strokeWidth="2.5"
        />
        <rect x="42" y="68" width="36" height="7" rx="2" fill="#0B2E78" />
        <path d="M32 42 Q46 30, 60 40 T88 42" stroke="#C8232C" strokeWidth="2.2" fill="none" />
        <circle cx="48" cy="36" r="7" fill="#FAF7F0" stroke="#0B2E78" strokeWidth="2" />
        <circle cx="48" cy="36" r="3" fill="#C8232C" />
        <line x1="72" y1="16" x2="98" y2="38" stroke="#3A2618" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="80" y1="12" x2="104" y2="33" stroke="#3A2618" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (category === 'DON SERIES') {
    return (
      <svg viewBox="0 0 120 96" className="h-20 w-24" fill="none" aria-hidden="true">
        <path d="M22 44 C22 72, 98 72, 98 44 Z" fill="#0B2E78" fillOpacity="0.1" stroke="#0B2E78" strokeWidth="2.5" />
        <path d="M28 44 C36 28, 84 28, 92 44 Z" fill="#FAF7F0" stroke="#0B2E78" strokeWidth="2" />
        <circle cx="60" cy="35" r="7" fill="#C8232C" fillOpacity="0.85" />
        <rect x="44" y="68" width="32" height="7" rx="2" fill="#0B2E78" />
      </svg>
    );
  }

  if (category === 'YAKITORI') {
    return (
      <svg viewBox="0 0 120 96" className="h-20 w-24" fill="none" aria-hidden="true">
        <line x1="20" y1="68" x2="96" y2="24" stroke="#3A2618" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="38" y="42" width="14" height="12" rx="4" transform="rotate(-30 38 42)" fill="#A84A28" stroke="#0B2E78" strokeWidth="2" />
        <rect x="54" y="33" width="14" height="12" rx="4" transform="rotate(-30 54 33)" fill="#A84A28" stroke="#0B2E78" strokeWidth="2" />
        <rect x="70" y="24" width="14" height="12" rx="4" transform="rotate(-30 70 24)" fill="#C8232C" stroke="#0B2E78" strokeWidth="2" />
        <line x1="28" y1="80" x2="102" y2="38" stroke="#3A2618" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="50" y="54" width="14" height="11" rx="4" transform="rotate(-30 50 54)" fill="#A84A28" stroke="#0B2E78" strokeWidth="2" />
        <rect x="66" y="45" width="14" height="11" rx="4" transform="rotate(-30 66 45)" fill="#A84A28" stroke="#0B2E78" strokeWidth="2" />
      </svg>
    );
  }

  if (category === 'SUSHI') {
    return (
      <svg viewBox="0 0 120 96" className="h-20 w-24" fill="none" aria-hidden="true">
        <rect x="18" y="56" width="84" height="14" rx="3" fill="#3A2618" />
        <ellipse cx="42" cy="46" rx="14" ry="11" fill="#0B2E78" />
        <ellipse cx="42" cy="43" rx="11" ry="8" fill="#FAF7F0" />
        <circle cx="42" cy="43" r="4" fill="#C8232C" />
        <ellipse cx="78" cy="46" rx="14" ry="11" fill="#0B2E78" />
        <ellipse cx="78" cy="43" rx="11" ry="8" fill="#FAF7F0" />
        <circle cx="78" cy="43" r="4" fill="#A84A28" />
      </svg>
    );
  }

  if (category === 'SWEET THINGS') {
    const isPopsicle = lower.includes('popsicle');
    return (
      <svg viewBox="0 0 120 96" className="h-20 w-24" fill="none" aria-hidden="true">
        {isPopsicle ? (
          <>
            <rect x="44" y="16" width="32" height="48" rx="16" fill="#C8232C" fillOpacity="0.22" stroke="#0B2E78" strokeWidth="2.5" />
            <rect x="56" y="64" width="8" height="20" rx="4" fill="#3A2618" />
          </>
        ) : (
          <>
            <path d="M36 66 L44 38 C46 32, 74 32, 76 38 L84 66 Z" fill="#FAF7F0" stroke="#0B2E78" strokeWidth="2.5" />
            <path d="M44 38 C46 32, 74 32, 76 38 L74 45 C65 42, 55 46, 46 44 Z" fill="#A84A28" />
            <ellipse cx="60" cy="70" rx="32" ry="6" fill="#FAF7F0" stroke="#0B2E78" strokeWidth="2" />
          </>
        )}
      </svg>
    );
  }

  if (category === 'DRINKS') {
    const isOcha = lower.includes('ocha');
    const isYuzu = lower.includes('yuzu');
    const fill = isOcha ? '#7A9A65' : isYuzu ? '#D9A738' : '#C8232C';
    return (
      <svg viewBox="0 0 120 96" className="h-20 w-24" fill="none" aria-hidden="true">
        <rect x="40" y="22" width="40" height="58" rx="5" fill="#FAF7F0" stroke="#0B2E78" strokeWidth="2.5" />
        <rect x="42" y="42" width="36" height="36" rx="3" fill={fill} fillOpacity="0.75" />
        <line x1="68" y1="12" x2="58" y2="66" stroke="#C8232C" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }

  // SMALL PLATES & JAPANESE PLATES
  return (
    <svg viewBox="0 0 120 96" className="h-20 w-24" fill="none" aria-hidden="true">
      <ellipse cx="60" cy="54" rx="38" ry="20" fill="#FAF7F0" stroke="#0B2E78" strokeWidth="2.5" />
      <ellipse cx="60" cy="54" rx="28" ry="13" stroke="#0B2E78" strokeWidth="1.2" strokeDasharray="3 3" />
      <circle cx="52" cy="51" r="6" fill="#A84A28" fillOpacity="0.85" />
      <circle cx="67" cy="52" r="6" fill="#C8232C" fillOpacity="0.85" />
      <circle cx="60" cy="45" r="5" fill="#0B2E78" fillOpacity="0.2" />
    </svg>
  );
}

function MenuFallbackVisual({ item }: { item: MenuItem }) {
  return (
    <div className="flex h-full w-full flex-col justify-between bg-[#F5F2EA] p-3.5">
      <div className="flex h-full w-full flex-col justify-between rounded-lg border border-[#0B2E78]/40 bg-[#FAF7F0]/70 p-3">
        <div className="flex items-start justify-between gap-2">
          <span className="font-condensed text-[11px] font-bold uppercase tracking-wider text-[#0B2E78]">
            L.I.B · {item.category}
          </span>
          {item.japaneseName && (
            <span className="text-xs font-semibold text-[#C8232C]">{item.japaneseName}</span>
          )}
        </div>

        <div className="flex items-center justify-center py-1">
          <CategoryLineArt category={item.category} name={item.name} />
        </div>

        <div
          data-image-slot={item.image}
          className="flex items-center justify-between gap-2 border-t border-[#0B2E78]/15 pt-1.5"
        >
          <span className="truncate font-condensed text-xs font-bold uppercase tracking-wide text-[#0B2E78]">
            {item.name}
          </span>
          <span className="font-condensed text-[11px] font-bold uppercase tracking-wider text-[#A84A28] shrink-0">
            OUR TABLE
          </span>
        </div>
      </div>
    </div>
  );
}

function AmbienceBannerCard({ banner }: { banner: AmbienceBanner }) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="overflow-hidden rounded-xl border-2 border-[#0B2E78] bg-[#F5F2EA]">
      {!imgError ? (
        <div className="relative h-44 sm:h-52 w-full">
          <img
            src={banner.image}
            alt={banner.title}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className={`h-full w-full object-cover ${banner.objectPosition ?? 'object-center'}`}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B2E78]/85 via-[#0B2E78]/50 to-transparent"
          />
          <div className="absolute inset-0 flex flex-col justify-between p-6 text-[#FAF7F0]">
            <p className="text-xs font-bold uppercase tracking-widest text-[#FAF7F0]/85">
              {banner.japanese} · {banner.tagline}
            </p>
            <div>
              <h3 className="font-condensed text-2xl sm:text-3xl font-extrabold uppercase tracking-tight">
                {banner.title}
              </h3>
              <p className="mt-1 max-w-xl text-xs sm:text-sm text-[#FAF7F0]/90">{banner.subtitle}</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:px-7 sm:py-6">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5 text-xs font-bold uppercase tracking-wider">
              <span className="text-[#C8232C]">{banner.japanese}</span>
              <span aria-hidden="true" className="text-[#0B2E78]/40">
                ·
              </span>
              <span className="text-[#A84A28]">{banner.tagline}</span>
            </div>
            <h3 className="font-condensed text-xl sm:text-2xl font-extrabold uppercase tracking-tight text-[#0B2E78]">
              {banner.title}
            </h3>
            <p className="text-xs sm:text-sm text-[#3A2618]/85">{banner.subtitle}</p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-center shrink-0">
            <span className="lib-oval-stamp px-3 py-1 font-condensed text-xs font-extrabold uppercase tracking-wider">
              OUR JAPANESE TABLE
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function MenuCard({ item, compact = false }: { item: MenuItem; compact?: boolean }) {
  const [imgError, setImgError] = useState(false);
  const [variantIndex, setVariantIndex] = useState(0);

  const hasVariants = Boolean(item.variants && item.variants.length > 0);
  const activeVariant = hasVariants ? item.variants![variantIndex] ?? item.variants![0] : undefined;
  const displayPrice = activeVariant ? activeVariant.price : item.price;

  return (
    <article
      className={`flex flex-col overflow-hidden rounded-xl border border-[#0B2E78]/25 bg-[#FAF7F0] transition-transform duration-150 ${
        item.available ? 'hover:-translate-y-0.5 hover:border-[#0B2E78]/60 hover:shadow-sm' : 'opacity-80'
      }`}
    >
      {/* Image / Indigo-Framed Cream Fallback */}
      <div
        className={`relative w-full overflow-hidden border-b border-[#0B2E78]/20 bg-[#F5F2EA] ${
          compact ? 'aspect-[16/10]' : 'aspect-[4/3]'
        }`}
      >
        {item.image && !imgError ? (
          <img
            src={item.image}
            alt={item.name}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className={`h-full w-full object-cover ${!item.available ? 'grayscale opacity-75' : ''}`}
          />
        ) : (
          <MenuFallbackVisual item={item} />
        )}

        {!item.available && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#3A2618]/55">
            <span className="rounded-md bg-[#FAF7F0] border border-[#C8232C] px-3 py-1.5 font-condensed text-xs font-extrabold uppercase tracking-wider text-[#C8232C]">
              Sold out
            </span>
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs font-medium text-[#3A2618]/75">
            <span>
              {STATION_LABELS[item.station]} ·{' '}
              <span className="font-mono tabular-nums text-[#0B2E78]">
                {formatDurationHuman(item.prep_time_seconds)}
              </span>
            </span>
            {item.japaneseName && (
              <span className="font-semibold text-[#A84A28] shrink-0">{item.japaneseName}</span>
            )}
          </div>

          <h3 className="mt-1.5 font-condensed text-xl font-extrabold uppercase tracking-tight text-[#0B2E78]">
            {item.name}
          </h3>

          <p className="mt-1.5 text-sm leading-relaxed text-[#3A2618]/90 line-clamp-2">
            {item.description}
          </p>

          {/* Variant Selector (Yakitori 2 PCS / 6 PCS & Sushi 4 PCS / 6 PCS) */}
          {hasVariants && (
            <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={`Pilih porsi ${item.name}`}>
              {item.variants!.map((variant, idx) => {
                const isSelected = idx === variantIndex;
                return (
                  <button
                    key={variant.label}
                    type="button"
                    onClick={() => setVariantIndex(idx)}
                    aria-pressed={isSelected}
                    className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'border-[#0B2E78] bg-[#0B2E78] text-[#FAF7F0]'
                        : 'border-[#0B2E78]/30 bg-[#F5F2EA] text-[#0B2E78] hover:border-[#0B2E78]'
                    }`}
                  >
                    <span>{variant.label}</span>
                    <span className="mx-1 opacity-60">·</span>
                    <span className="font-mono tabular-nums">{formatRupiah(variant.price)}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Price + Availability Row (Digital Menu Reference) */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-[#0B2E78]/15 pt-4">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {item.priceBadge ? (
              <>
                <span className="lib-oval-stamp shrink-0 px-2.5 py-0.5 font-condensed text-sm font-extrabold tracking-wide">
                  {item.priceBadge}
                </span>
                <span className="font-mono text-xs font-medium tabular-nums text-[#3A2618]/75 whitespace-nowrap">
                  {formatRupiah(displayPrice)}
                </span>
              </>
            ) : (
              <span className="lib-oval-stamp shrink-0 px-3 py-0.5 font-mono text-sm font-bold tabular-nums whitespace-nowrap">
                {formatRupiah(displayPrice)}
              </span>
            )}
          </div>

          <span
            className={`text-xs font-semibold whitespace-nowrap ${
              item.available ? 'text-[#0B2E78]/80' : 'text-[#C8232C]'
            }`}
          >
            {item.available ? 'Pesan via ESB' : 'Sold out'}
          </span>
        </div>
      </div>
    </article>
  );
}

function AddonRowCard({ item }: { item: MenuItem }) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-[#0B2E78]/25 bg-[#F5F2EA] p-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md border border-[#0B2E78]/30 bg-[#FAF7F0]">
          {!imgError ? (
            <img
              src={item.image}
              alt={item.name}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-center text-[10px] font-bold text-[#0B2E78]">
              {item.japaneseName ?? '追加'}
            </div>
          )}
        </div>
        <div className="min-w-0">
          <p className="truncate font-condensed text-base font-bold uppercase text-[#0B2E78]">
            {item.name}
          </p>
          <p className="text-xs text-[#3A2618]/75">
            {item.japaneseName} ·{' '}
            <span className="font-bold text-[#C8232C]">{item.priceBadge ?? formatRupiah(item.price)}</span>
          </p>
        </div>
      </div>

      <span
        className={`text-xs font-semibold shrink-0 ${
          item.available ? 'text-[#0B2E78]/75' : 'text-[#C8232C]'
        }`}
      >
        {item.available ? formatRupiah(item.price) : 'Sold out'}
      </span>
    </div>
  );
}

function CategorySectionHeader({ meta, count }: { meta: CategoryMeta; count: number }) {
  return (
    <div className="flex flex-col gap-1 border-b-2 border-[#0B2E78] pb-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <div className="flex flex-wrap items-baseline gap-3">
          <h3 className="font-condensed text-3xl font-extrabold uppercase tracking-tight text-[#0B2E78]">
            {meta.heading ?? `${meta.id}.`}
          </h3>
          {meta.japanese && (
            <span className="text-base font-bold text-[#C8232C]">{meta.japanese}</span>
          )}
        </div>
        {meta.tagline && (
          <p className="mt-1 text-xs sm:text-sm text-[#3A2618]/85">{meta.tagline}</p>
        )}
      </div>

      <div className="flex items-center gap-3 text-xs shrink-0">
        {meta.sideNote && (
          <span className="font-condensed font-bold uppercase tracking-wider text-[#A84A28]">
            {meta.sideNote}
          </span>
        )}
        <span className="font-mono text-[#0B2E78]/70 tabular-nums">{count} item</span>
      </div>
    </div>
  );
}

const BANNER_BEFORE_CATEGORY: Partial<Record<MenuCategory, AmbienceBanner>> = {
  'BROTH NOODLE': AMBIENCE_BANNERS.DINING_ROOM,
  'DRY NOODLE': AMBIENCE_BANNERS.CHOPSTICKS_COBALT,
  'DON SERIES': AMBIENCE_BANNERS.RAMEN_FLATLAY,
  YAKITORI: AMBIENCE_BANNERS.YAKITORI_GRILL,
  'SMALL PLATES': AMBIENCE_BANNERS.SMALL_PLATES_BENCH,
  SUSHI: AMBIENCE_BANNERS.SUSHI_TABLE,
  'SWEET THINGS': AMBIENCE_BANNERS.DESSERT_COBALT,
  DRINKS: AMBIENCE_BANNERS.DRINKS_TABLE,
};

export function MenuSection() {
  const { menuItems } = useOrderContext();
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | MenuCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  const peopleLoveItems = useMemo(
    () =>
      PEOPLE_LOVE_IDS.map((id) => menuItems.find((m) => m.id === id)).filter(
        (m): m is MenuItem => Boolean(m)
      ),
    [menuItems]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems.filter((item) => {
      const matchesCategory = selectedCategory === 'ALL' || item.category === selectedCategory;
      const matchesAvailability = !onlyAvailable || item.available;
      const matchesQuery =
        q === '' ||
        item.name.toLowerCase().includes(q) ||
        (item.japaneseName?.toLowerCase().includes(q) ?? false) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchesCategory && matchesAvailability && matchesQuery;
    });
  }, [menuItems, selectedCategory, onlyAvailable, searchQuery]);

  const orderedCategories = useMemo(
    () => MENU_CATEGORIES.filter((c): c is CategoryMeta & { id: MenuCategory } => c.id !== 'ALL'),
    []
  );

  const selectedCategoryMeta = useMemo(
    () => orderedCategories.find((c) => c.id === selectedCategory),
    [orderedCategories, selectedCategory]
  );

  const showPeopleLove =
    selectedCategory === 'ALL' && searchQuery.trim() === '' && peopleLoveItems.length > 0;

  const renderCategoryItems = (catId: MenuCategory, items: MenuItem[]) => {
    if (catId === 'DRY NOODLE') {
      const mainDry = items.filter((i) => !i.isAddon);
      const addons = items.filter((i) => i.isAddon);
      return (
        <div className="space-y-6">
          {mainDry.length > 0 && (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {mainDry.map((item) => (
                <MenuCard key={item.id} item={item} />
              ))}
            </div>
          )}

          {addons.length > 0 && (
            <div className="rounded-xl border-2 border-[#0B2E78]/25 bg-[#FAF7F0] p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#0B2E78]/20 pb-2.5">
                <div className="flex items-baseline gap-2.5">
                  <h4 className="font-condensed text-xl font-extrabold uppercase tracking-tight text-[#0B2E78]">
                    Add Something.
                  </h4>
                  <span className="text-sm font-bold text-[#C8232C]">追加トッピング</span>
                </div>
                <span className="text-xs font-medium text-[#3A2618]/75">
                  Topping tambahan untuk Broth &amp; Dry Noodle
                </span>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {addons.map((addon) => (
                  <AddonRowCard key={addon.id} item={addon} />
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <MenuCard key={item.id} item={item} />
        ))}
      </div>
    );
  };

  return (
    <section id="menu-catalog" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      {/* People love this! Spotlight */}
      {showPeopleLove && (
        <div className="mb-12 rounded-2xl border-2 border-[#0B2E78]/30 bg-[#FAF7F0] p-6 sm:p-7">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
            <div>
              <div className="flex items-baseline gap-3">
                <h2 className="font-condensed text-2xl font-extrabold uppercase tracking-tight text-[#0B2E78] sm:text-3xl">
                  People love this!
                </h2>
                <span className="text-sm font-bold text-[#C8232C]">人気メニュー</span>
              </div>
              <p className="mt-1 text-sm text-[#3A2618]/85">
                Rekomendasi favorit meja di L.I.B Purwokerto — good food brings people together.
              </p>
            </div>
            <span className="font-condensed text-xs font-bold uppercase tracking-wider text-[#A84A28]">
              {peopleLoveItems.length} menu pilihan
            </span>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {peopleLoveItems.map((item) => (
              <MenuCard key={`love-${item.id}`} item={item} compact />
            ))}
          </div>
        </div>
      )}

      {/* Menu Header & Controls */}
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#A84A28]">
            Our Japanese Table · Buku Menu L.I.B Purwokerto
          </p>
          <h2 className="font-condensed mt-1 text-3xl font-extrabold uppercase tracking-tight text-[#0B2E78] sm:text-4xl">
            Daftar Menu L.I.B. ({filteredItems.length} item)
          </h2>
          <p className="mt-1.5 text-sm text-[#3A2618]/85">
            Harga &amp; kategori diselaraskan dengan buku menu L.I.B. Ketersediaan dan durasi masak
            dapat diatur dari panel Admin.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => setOnlyAvailable((v) => !v)}
            aria-pressed={onlyAvailable}
            className={`h-10 rounded-lg border-2 px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              onlyAvailable
                ? 'border-[#0B2E78] bg-[#0B2E78] text-[#FAF7F0]'
                : 'border-[#0B2E78]/30 bg-[#FAF7F0] text-[#0B2E78] hover:border-[#0B2E78]'
            }`}
          >
            {onlyAvailable ? 'Menampilkan: Tersedia Saja' : 'Filter: Hanya Tersedia'}
          </button>

          {/* Search Input */}
          <div className="relative w-full sm:w-64">
            <label htmlFor="menu-search" className="sr-only">
              Cari menu
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0B2E78]/60"
              aria-hidden="true"
            />
            <input
              id="menu-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari ramen, yakitori, sushi..."
              className="h-10 w-full rounded-lg border border-[#0B2E78]/30 bg-[#FAF7F0] pl-9 pr-9 text-sm text-[#1C1B1A] placeholder:text-[#3A2618]/50 focus:border-[#0B2E78] focus:outline-none focus:ring-2 focus:ring-[#0B2E78]/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#3A2618]/60 hover:text-[#0B2E78] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filter kategori menu"
        className="mt-6 flex items-center gap-1.5 overflow-x-auto rounded-xl border border-[#0B2E78]/20 bg-[#FAF7F0] p-1.5"
      >
        {MENU_CATEGORIES.map((cat) => {
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedCategory(cat.id)}
              className={`rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B2E78] ${
                active
                  ? 'bg-[#0B2E78] text-[#FAF7F0] shadow-sm'
                  : 'text-[#3A2618]/80 hover:text-[#0B2E78] hover:bg-[#F5F2EA]'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Menu Grid */}
      {filteredItems.length === 0 ? (
        <div className="mt-8 rounded-xl border border-[#0B2E78]/25 bg-[#FAF7F0] p-12 text-center">
          <p className="font-condensed text-xl font-bold uppercase text-[#0B2E78]">
            Menu tidak ditemukan
          </p>
          <p className="mt-1 text-sm text-[#3A2618]/80">
            Tidak ada menu yang cocok dengan filter atau kata kunci saat ini.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('ALL');
              setSearchQuery('');
              setOnlyAvailable(false);
            }}
            className="mt-4 rounded-lg border-2 border-[#0B2E78] bg-[#FAF7F0] px-4 py-2 text-sm font-semibold text-[#0B2E78] hover:bg-[#0B2E78] hover:text-[#FAF7F0] cursor-pointer"
          >
            Tampilkan Semua Menu
          </button>
        </div>
      ) : selectedCategory === 'ALL' ? (
        <div className="mt-10 space-y-12">
          {orderedCategories.map((cat) => {
            const catItems = filteredItems.filter((item) => item.category === cat.id);
            if (catItems.length === 0) return null;
            const banner = searchQuery.trim() === '' ? BANNER_BEFORE_CATEGORY[cat.id] : undefined;
            return (
              <div key={cat.id} className="space-y-6">
                {banner && <AmbienceBannerCard banner={banner} />}
                <CategorySectionHeader meta={cat} count={catItems.length} />
                {renderCategoryItems(cat.id, catItems)}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          {selectedCategoryMeta && BANNER_BEFORE_CATEGORY[selectedCategoryMeta.id] && (
            <AmbienceBannerCard banner={BANNER_BEFORE_CATEGORY[selectedCategoryMeta.id]!} />
          )}
          {selectedCategoryMeta && (
            <CategorySectionHeader meta={selectedCategoryMeta} count={filteredItems.length} />
          )}
          {renderCategoryItems(selectedCategory, filteredItems)}
        </div>
      )}
    </section>
  );
}
