import type { DepartmentName, SupportedLanguage } from '../types/hospitality';

export const GENERATED_IMAGES = {
  heroResort: '/src/assets/images/hero_luxury_resort_1796128321124.jpg',
  alpineGrand: '/src/assets/images/property_alpine_grand_1796128321409.jpg',
  urbanFlagship: '/src/assets/images/property_urban_tower_1796128321539.jpg',
  presidentialSuite: '/src/assets/images/suite_presidential_1796128321750.jpg',
  diningAtelier: '/src/assets/images/dining_atelier_1796128322002.jpg',
  galaBallroom: '/src/assets/images/event_gala_ballroom_1796128322935.jpg',
} as const;

export const DEPARTMENTS: DepartmentName[] = [
  'Reception',
  'Housekeeping',
  'Restaurant',
  'Kitchen',
  'Security',
  'Maintenance',
  'Event Management',
  'Administration',
];

export interface MenuItem {
  id: string;
  name: string;
  category: 'Tasting Plates' | 'Mains' | 'Artisanal Pastry' | 'Cellar & Botanicals';
  description: string;
  price: number;
  currency: string;
  dietary: string;
  available: boolean;
  imageUrl: string;
}

export const CULINARY_MENU: MenuItem[] = [
  {
    id: 'menu-1',
    name: 'Wild Sea Bass & Saffron Velouté',
    category: 'Mains',
    description: 'Line-caught Mediterranean sea bass, charred fennel, citrus olive oil.',
    price: 54,
    currency: 'USD',
    dietary: 'Gluten-Free',
    available: true,
    imageUrl: GENERATED_IMAGES.diningAtelier,
  },
  {
    id: 'menu-2',
    name: 'Black Truffle Brioche Tartine',
    category: 'Tasting Plates',
    description: 'Warm cultured butter, shaved Périgord truffle, aged Comté espuma.',
    price: 38,
    currency: 'USD',
    dietary: 'Vegetarian',
    available: true,
    imageUrl: GENERATED_IMAGES.diningAtelier,
  },
  {
    id: 'menu-3',
    name: 'Wagyu Tenderloin & Smoked Jus',
    category: 'Mains',
    description: 'A4 Miyazaki strip loin, roasted sunchoke purée, charred shallot.',
    price: 88,
    currency: 'USD',
    dietary: 'Chef Signature',
    available: true,
    imageUrl: GENERATED_IMAGES.diningAtelier,
  },
  {
    id: 'menu-4',
    name: 'Valrhona Dark Ganache Mille-Feuille',
    category: 'Artisanal Pastry',
    description: 'Caramelized puff pastry, sea-salt espresso crémeux, gold leaf.',
    price: 26,
    currency: 'USD',
    dietary: 'Vegetarian',
    available: true,
    imageUrl: GENERATED_IMAGES.diningAtelier,
  },
  {
    id: 'menu-5',
    name: 'Amalfi Bergamot Botanical Spritz',
    category: 'Cellar & Botanicals',
    description: 'Zero-proof distilled bergamot, rosemary hydrosol, sparkling mineral water.',
    price: 22,
    currency: 'USD',
    dietary: 'Zero-Proof',
    available: true,
    imageUrl: GENERATED_IMAGES.diningAtelier,
  },
];

export interface CuratedOffer {
  id: string;
  kicker: string;
  title: string;
  subtitle: string;
  propertyId: string;
  imageUrl: string;
  rateLabel: string;
}

export const CURATED_OFFERS: CuratedOffer[] = [
  {
    id: 'offer-1',
    kicker: 'Coastal Sanctuary · Amalfi',
    title: 'Twilight Cliffside Residence Retreat',
    subtitle: 'Private terrace suite, express QR arrival, and sunset tasting dinner for two.',
    propertyId: 'prop-coastal-sanctuary',
    imageUrl: GENERATED_IMAGES.heroResort,
    rateLabel: 'From $940 / night',
  },
  {
    id: 'offer-2',
    kicker: 'Alpine Grand · Engadin',
    title: 'Winter Conservatory & Thermal Spa',
    subtitle: 'Mountain panoramic suite with reserved conservatory dining and hydrotherapy access.',
    propertyId: 'prop-alpine-grand',
    imageUrl: GENERATED_IMAGES.alpineGrand,
    rateLabel: 'From $780 / night',
  },
  {
    id: 'offer-3',
    kicker: 'Executive Venues · Zurich',
    title: 'Global Leadership Summit Package',
    subtitle: 'Grand ballroom briefing access, executive lounge, and digital delegate pass.',
    propertyId: 'prop-urban-flagship',
    imageUrl: GENERATED_IMAGES.galaBallroom,
    rateLabel: 'From $620 / night',
  },
  {
    id: 'offer-4',
    kicker: 'Presidential Collection',
    title: 'Oceanfront Suite Extended Stay',
    subtitle: 'Dedicated butler desk, airport transfer request, and 4 PM verified check-out.',
    propertyId: 'prop-coastal-sanctuary',
    imageUrl: GENERATED_IMAGES.presidentialSuite,
    rateLabel: 'From $1,450 / night',
  },
];

export const I18N: Record<SupportedLanguage, {
  brandSub: string;
  heroTitle: string;
  heroBody: string;
  exploreProperties: string;
  openGuestora: string;
  openOperations: string;
  searchPlaceholder: string;
  checkInLabel: string;
  checkOutLabel: string;
  guestsLabel: string;
  reserveAction: string;
  digitalGuestId: string;
}> = {
  en: {
    brandSub: 'International Hospitality Ecosystem',
    heroTitle: 'Refined Hospitality Across Every Property and Guest Journey',
    heroBody: 'EVENTORA unifies multi-property hotel operations, digital QR check-in, event venues, dining, and the Guestora guest sanctuary in one connected platform.',
    exploreProperties: 'Explore Properties',
    openGuestora: 'Open Guestora',
    openOperations: 'Operations Suite',
    searchPlaceholder: 'Search city, resort, or venue...',
    checkInLabel: 'Arrival',
    checkOutLabel: 'Departure',
    guestsLabel: 'Guests',
    reserveAction: 'Reserve Stay',
    digitalGuestId: 'Digital Guest ID',
  },
  fr: {
    brandSub: 'Écosystème Hôtelier International',
    heroTitle: 'L’hospitalité d’exception sur chaque établissement et séjour',
    heroBody: 'EVENTORA réunit la gestion multi-propriétés, l’enregistrement numérique par QR, les événements, la gastronomie et l’espace invité Guestora.',
    exploreProperties: 'Découvrir les adresses',
    openGuestora: 'Ouvrir Guestora',
    openOperations: 'Suite Opérations',
    searchPlaceholder: 'Rechercher une ville ou un hôtel...',
    checkInLabel: 'Arrivée',
    checkOutLabel: 'Départ',
    guestsLabel: 'Hôtes',
    reserveAction: 'Réserver',
    digitalGuestId: 'Carte Hôte Numérique',
  },
  es: {
    brandSub: 'Ecosistema Internacional de Hospitalidad',
    heroTitle: 'Hospitalidad refinada en cada propiedad y estancia',
    heroBody: 'EVENTORA integra gestión multipropiedad, registro digital QR, eventos, gastronomía y la experiencia Guestora en una sola plataforma.',
    exploreProperties: 'Explorar propiedades',
    openGuestora: 'Abrir Guestora',
    openOperations: 'Centro Operativo',
    searchPlaceholder: 'Buscar ciudad, resort o recinto...',
    checkInLabel: 'Llegada',
    checkOutLabel: 'Salida',
    guestsLabel: 'Huéspedes',
    reserveAction: 'Reservar estancia',
    digitalGuestId: 'Identidad Digital',
  },
  ja: {
    brandSub: '国際ホスピタリティ統合エコシステム',
    heroTitle: 'すべての施設とゲスト体験を結ぶ洗練されたホスピタリティ',
    heroBody: 'EVENTORAは複数施設のホテル運営、QRデジタルチェックイン、イベント会場、ダイニング、Guestora体験を一つに統合します。',
    exploreProperties: '施設を探す',
    openGuestora: 'Guestoraを開く',
    openOperations: '運営コンソール',
    searchPlaceholder: '都市、リゾート、会場を検索...',
    checkInLabel: 'チェックイン',
    checkOutLabel: 'チェックアウト',
    guestsLabel: '人数',
    reserveAction: '宿泊を予約',
    digitalGuestId: 'デジタルゲストID',
  },
  ar: {
    brandSub: 'منظومة الضيافة الدولية المتكاملة',
    heroTitle: 'ضيافة راقية عبر كل فندق وتجربة ضيف متكاملة',
    heroBody: 'توحد EVENTORA إدارة الفنادق والمنتجعات المتعددة، تسجيل الدخول الرقمي عبر QR، الفعاليات، المطاعم، وتجربة ضيف Guestora.',
    exploreProperties: 'استكشاف الفنادق',
    openGuestora: 'فتح Guestora',
    openOperations: 'لوحة العمليات',
    searchPlaceholder: 'ابحث عن مدينة أو منتجع...',
    checkInLabel: 'الوصول',
    checkOutLabel: 'المغادرة',
    guestsLabel: 'الضيوف',
    reserveAction: 'احجز الإقامة',
    digitalGuestId: 'الهوية الرقمية للضيف',
  },
};

export function formatMoney(amount: number, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}
