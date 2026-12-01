import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Globe,
  Moon,
  Search,
  Sun,
} from 'lucide-react';
import { CURATED_OFFERS, formatMoney, GENERATED_IMAGES, I18N } from '../data/catalog';
import type { Property, SupportedLanguage } from '../types/hospitality';
import { SafeImage } from './SafeImage';
import { PWAInstallButton } from './PwaControls';

interface PublicShowcaseProps {
  properties: Property[];
  isSignedIn: boolean;
  signingIn: boolean;
  language: SupportedLanguage;
  darkMode: boolean;
  onToggleDark: () => void;
  onLanguageChange: (lang: SupportedLanguage) => void;
  onSignIn: () => Promise<void>;
  onEnterWorkspace: (mode: 'guestora' | 'operations') => void;
  onSelectPropertyToBook: (property: Property, dates: { checkIn: string; checkOut: string; guests: number }) => void;
}

const PREVIEW_PROPERTIES: Property[] = [
  {
    id: 'prop-coastal-sanctuary',
    orgId: 'org_eventora_global',
    ownerId: 'preview',
    name: 'Amanza Cliffside Sanctuary',
    type: 'resort',
    city: 'Amalfi',
    country: 'Italy',
    description: 'Mediterranean limestone suites cantilevered above the sea with private pier, twilight pool, and coastal atelier dining.',
    imageUrl: GENERATED_IMAGES.heroResort,
    rating: 4.9,
    baseRate: 940,
    currency: 'USD',
    amenities: ['Infinity Pool', 'Private Pier', 'Thermal Spa'],
    status: 'active',
  },
  {
    id: 'prop-alpine-grand',
    orgId: 'org_eventora_global',
    ownerId: 'preview',
    name: 'Kronberg Alpine Grand',
    type: 'hotel',
    city: 'St. Moritz',
    country: 'Switzerland',
    description: 'Heritage stone and timber alpine hotel with glass conservatory dining, thermal spa suites, and concierge mountain guides.',
    imageUrl: GENERATED_IMAGES.alpineGrand,
    rating: 4.8,
    baseRate: 780,
    currency: 'USD',
    amenities: ['Glass Conservatory', 'Alpine Spa', 'Ski Valet'],
    status: 'active',
  },
  {
    id: 'prop-urban-flagship',
    orgId: 'org_eventora_global',
    ownerId: 'preview',
    name: 'Aurelia Metropolitan & Summit',
    type: 'event_venue',
    city: 'Zurich',
    country: 'Switzerland',
    description: 'Architectural urban flagship and executive summit venue featuring a coffered grand ballroom and QR delegate arrival.',
    imageUrl: GENERATED_IMAGES.urbanFlagship,
    rating: 4.9,
    baseRate: 620,
    currency: 'USD',
    amenities: ['Grand Ballroom', 'Boardrooms', 'Fine Dining'],
    status: 'active',
  },
];

export const PublicShowcase: React.FC<PublicShowcaseProps> = ({
  properties,
  isSignedIn,
  signingIn,
  language,
  darkMode,
  onToggleDark,
  onLanguageChange,
  onSignIn,
  onEnterWorkspace,
  onSelectPropertyToBook,
}) => {
  const t = I18N[language];
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'hotel' | 'resort' | 'event_venue'>('all');
  const [checkIn, setCheckIn] = useState('2026-12-12');
  const [checkOut, setCheckOut] = useState('2026-12-15');
  const [guests, setGuests] = useState(2);

  const displayProperties = properties.length > 0 ? properties : PREVIEW_PROPERTIES;
  const filteredProperties = displayProperties.filter((p) => {
    const matchesType = typeFilter === 'all' || p.type === typeFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.city.toLowerCase().includes(q) ||
      p.country.toLowerCase().includes(q);
    return matchesType && matchesQuery;
  });

  const scrollCarousel = (dir: 'left' | 'right') => {
    if (!carouselRef.current) return;
    carouselRef.current.scrollBy({
      left: dir === 'left' ? -380 : 380,
      behavior: 'smooth',
    });
  };

  return (
    <div className="min-h-screen bg-[#F8F7F3] dark:bg-[#0B131E] text-[#182333] dark:text-[#F4F3EE]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#F8F7F3]/92 dark:bg-[#0B131E]/92 backdrop-blur-md border-b border-[#14243A]/10 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-2xl font-semibold tracking-tight text-[#14243A] dark:text-[#F8F7F3] whitespace-nowrap shrink-0"
          >
            EVENTORA
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#78818D] dark:text-[#9CA7B8]">
            <a href="#properties" className="hover:text-[#14243A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Properties
            </a>
            <a href="#experiences" className="hover:text-[#14243A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Experiences
            </a>
            <a href="#ecosystem" className="hover:text-[#14243A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Guestora
            </a>
            <button
              type="button"
              onClick={() => (isSignedIn ? onEnterWorkspace('operations') : void onSignIn())}
              className="hover:text-[#14243A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Operations
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            {isSignedIn ? (
              <button
                type="button"
                onClick={() => onEnterWorkspace('guestora')}
                className="px-4 py-2 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-xs font-medium hover:opacity-90 transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.openGuestora}
              </button>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void onSignIn()}
                className="px-4 py-2 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-xs font-medium hover:opacity-90 disabled:opacity-60 transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                {signingIn ? 'Connecting...' : 'Sign In with Google'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Hero Banner */}
      <section id="top" className="relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-6 pt-6 pb-10">
          <div className="relative rounded-3xl overflow-hidden border border-[#14243A]/10 dark:border-white/10 min-h-[480px] lg:min-h-[560px] flex items-end">
            <SafeImage
              src={GENERATED_IMAGES.heroResort}
              alt="Amanza Cliffside Sanctuary at twilight"
              className="absolute inset-0 w-full h-full object-cover"
              fallbackTitle="EVENTORA Sanctuary"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#14243A]/92 via-[#14243A]/50 to-[#14243A]/15" />

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="relative z-10 p-8 md:p-12 lg:p-16 max-w-3xl space-y-5"
            >
              <p className="text-xs font-medium tracking-wider text-[#C9A96E]">
                {t.brandSub} · Guestora Experience
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold text-[#F8F7F3] leading-[1.08] tracking-tight">
                {t.heroTitle}
              </h1>
              <p className="text-sm sm:text-base text-[#F8F7F3]/85 max-w-2xl leading-relaxed">
                {t.heroBody}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <a
                  href="#properties"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#C9A96E] text-[#14243A] text-sm font-semibold hover:opacity-95 transition whitespace-nowrap shrink-0"
                >
                  {t.exploreProperties}
                  <ArrowRight className="w-4 h-4" />
                </a>
                {isSignedIn && (
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace('operations')}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-[#F8F7F3]/40 text-[#F8F7F3] text-sm font-medium hover:bg-white/10 transition whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.openOperations}
                  </button>
                )}
              </div>
            </motion.div>
          </div>

          {/* Search & Stay Bar (Placed cleanly below hero split) */}
          <div className="mt-6 bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-4 md:p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-[#78818D] dark:text-[#9CA7B8] mb-1.5">
                Destination or Property
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-[#78818D] absolute left-3 top-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm text-[#182333] dark:text-[#F4F3EE]"
                />
              </div>
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-[#78818D] dark:text-[#9CA7B8] mb-1.5">
                {t.checkInLabel}
              </label>
              <input
                type="date"
                value={checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm font-mono-tabular text-[#182333] dark:text-[#F4F3EE]"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-[#78818D] dark:text-[#9CA7B8] mb-1.5">
                {t.checkOutLabel}
              </label>
              <input
                type="date"
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm font-mono-tabular text-[#182333] dark:text-[#F4F3EE]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#78818D] dark:text-[#9CA7B8] mb-1.5">
                {t.guestsLabel}
              </label>
              <select
                value={guests}
                onChange={(e) => setGuests(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm font-mono-tabular text-[#182333] dark:text-[#F4F3EE]"
              >
                {[1, 2, 3, 4, 6].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'Guest' : 'Guests'}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Horizontal Swipeable Promotional Carousel */}
      <section id="experiences" className="max-w-7xl mx-auto px-6 py-10">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#182333] dark:text-[#F4F3EE]">
              Curated Seasonal Retreats &amp; Venues
            </h2>
            <p className="text-sm text-[#78818D] dark:text-[#9CA7B8] mt-1">
              Swipe across signature residences, winter conservatories, and executive summit programmes.
            </p>
          </div>
          <div className="hidden sm:flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollCarousel('left')}
              className="p-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 hover:bg-[#14243A]/5 cursor-pointer"
              aria-label="Previous offer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollCarousel('right')}
              className="p-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 hover:bg-[#14243A]/5 cursor-pointer"
              aria-label="Next offer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          ref={carouselRef}
          className="flex gap-5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2"
        >
          {CURATED_OFFERS.map((offer) => {
            const matchedProp =
              displayProperties.find((p) => p.id === offer.propertyId) || displayProperties[0];
            return (
              <div
                key={offer.id}
                className="snap-start shrink-0 w-[310px] sm:w-[360px] bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] overflow-hidden">
                  <SafeImage
                    src={offer.imageUrl}
                    alt={offer.title}
                    className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
                    fallbackTitle={offer.title}
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <p className="text-xs text-[#78818D] dark:text-[#9CA7B8]">
                      {offer.kicker} · {offer.rateLabel}
                    </p>
                    <h3 className="mt-1.5 font-display text-2xl font-semibold text-[#182333] dark:text-[#F4F3EE]">
                      {offer.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-[#78818D] dark:text-[#9CA7B8] leading-relaxed">
                      {offer.subtitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectPropertyToBook(matchedProp, { checkIn, checkOut, guests })
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14243A] dark:text-[#C9A96E] hover:underline cursor-pointer"
                  >
                    {t.reserveAction}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Featured International Properties */}
      <section id="properties" className="max-w-7xl mx-auto px-6 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#182333] dark:text-[#F4F3EE]">
              Featured International Properties
            </h2>
            <p className="text-sm text-[#78818D] dark:text-[#9CA7B8] mt-1">
              Connected hotels, cliffside resorts, and summit venues across our multi-organisation network.
            </p>
          </div>

          {/* Interactive Filter Controls */}
          <div className="flex items-center gap-1 p-1 bg-[#F1F2F4] dark:bg-[#142033] rounded-lg">
            {(['all', 'resort', 'hotel', 'event_venue'] as const).map((filterVal) => (
              <button
                key={filterVal}
                type="button"
                onClick={() => setTypeFilter(filterVal)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  typeFilter === filterVal
                    ? 'bg-white dark:bg-[#0B131E] text-[#14243A] dark:text-[#F8F7F3] shadow-xs'
                    : 'text-[#78818D] hover:text-[#182333] dark:hover:text-white'
                }`}
              >
                {filterVal === 'all'
                  ? 'All Properties'
                  : filterVal === 'event_venue'
                    ? 'Event Venues'
                    : filterVal === 'resort'
                      ? 'Resorts'
                      : 'Hotels'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {filteredProperties.map((prop) => (
            <article
              key={prop.id}
              className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] overflow-hidden">
                <SafeImage
                  src={prop.imageUrl}
                  alt={prop.name}
                  className="w-full h-full object-cover"
                  fallbackTitle={prop.name}
                />
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-[#78818D] dark:text-[#9CA7B8] tabular-nums">
                    <span>{prop.city}, {prop.country}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{prop.type.replace('_', ' ')}</span>
                    <span aria-hidden="true">·</span>
                    <span>From {formatMoney(prop.baseRate || 600, prop.currency || 'USD')}/night</span>
                  </div>
                  <h3 className="font-display text-2xl font-semibold text-[#182333] dark:text-[#F4F3EE]">
                    {prop.name}
                  </h3>
                  <p className="text-sm text-[#78818D] dark:text-[#9CA7B8] leading-relaxed">
                    {prop.description}
                  </p>
                </div>

                <div className="pt-4 border-t border-[#14243A]/10 dark:border-white/10 flex items-center justify-between gap-4">
                  <span className="text-xs text-[#78818D] dark:text-[#9CA7B8] truncate">
                    {(prop.amenities || []).slice(0, 3).join(' · ')}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectPropertyToBook(prop, { checkIn, checkOut, guests })}
                    className="px-4 py-2 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-xs font-medium hover:opacity-90 transition whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.reserveAction}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Unified Hospitality Ecosystem */}
      <section id="ecosystem" className="max-w-7xl mx-auto px-6 py-12">
        <div className="border-t border-[#14243A]/10 dark:border-white/10 pt-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-4">
            <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#182333] dark:text-[#F4F3EE]">
              One Unified Architecture for Guests, Staff, and Owners
            </h2>
            <p className="text-sm text-[#78818D] dark:text-[#9CA7B8] leading-relaxed">
              Built with multi-tenant organisation isolation, live Firestore synchronization, verified QR check-in and check-out, culinary orders, and executive analytics.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => (isSignedIn ? onEnterWorkspace('guestora') : void onSignIn())}
                className="px-5 py-2.5 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-xs font-semibold hover:opacity-90 transition cursor-pointer"
              >
                {t.openGuestora}
              </button>
              <button
                type="button"
                onClick={() => (isSignedIn ? onEnterWorkspace('operations') : void onSignIn())}
                className="px-5 py-2.5 rounded-lg border border-[#14243A]/20 dark:border-white/20 text-xs font-semibold text-[#182333] dark:text-[#F4F3EE] hover:bg-[#14243A]/5 transition cursor-pointer"
              >
                {t.openOperations}
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
            {[
              {
                num: '01. Guestora Guest Sanctuary',
                desc: 'Personalized dashboard with Digital Guest ID, QR arrival passes, housekeeping & spa requests, room service, and multilingual AI concierge.',
              },
              {
                num: '02. Verified Digital Check-In & Out',
                desc: 'Camera QR scanning, booking reference lookup, optional consent-based verification, and digital folio clearance before departure.',
              },
              {
                num: '03. Room & Event Venue Operations',
                desc: 'Live room inventory matrix, housekeeping turnaround, event ticket issuance, capacity monitoring, and QR gate attendance.',
              },
              {
                num: '04. Enterprise Analytics & Reports',
                desc: 'Multi-organisation dashboards, 8-department staff scheduling, interactive Recharts revenue trends, and PDF/CSV audit exports.',
              },
            ].map((item) => (
              <div
                key={item.num}
                className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 space-y-2"
              >
                <h3 className="text-sm font-semibold text-[#14243A] dark:text-[#C9A96E]">
                  {item.num}
                </h3>
                <p className="text-sm text-[#78818D] dark:text-[#9CA7B8] leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[#14243A]/10 dark:border-white/10 mt-10">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 text-xs text-[#78818D] dark:text-[#9CA7B8]">
            <span className="font-display text-base font-semibold text-[#14243A] dark:text-[#F4F3EE]">
              EVENTORA
            </span>
            <span aria-hidden="true">·</span>
            <span>Guestora Experience</span>
            <span aria-hidden="true">·</span>
            <span>International Hospitality Platform</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 text-xs">
              <Globe className="w-3.5 h-3.5 text-[#C9A96E]" />
              <select
                value={language}
                onChange={(e) => onLanguageChange(e.target.value as SupportedLanguage)}
                aria-label="Select language"
                className="bg-transparent focus:outline-none text-xs cursor-pointer"
              >
                <option value="en">EN</option>
                <option value="fr">FR</option>
                <option value="es">ES</option>
                <option value="ja">JA</option>
                <option value="ar">AR</option>
              </select>
            </div>

            <button
              type="button"
              onClick={onToggleDark}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 text-xs hover:bg-[#14243A]/5 cursor-pointer"
              aria-label="Toggle dark or light theme"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5 text-[#C9A96E]" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{darkMode ? 'Light' : 'Dark'}</span>
            </button>

            <PWAInstallButton compact />
          </div>
        </div>
      </footer>
    </div>
  );
};
