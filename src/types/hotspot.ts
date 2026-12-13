export type Language = 'ar' | 'en';

export type BorderPreset = 'blue' | 'red' | 'custom';

export interface NetworkThemeConfig {
  bgColor: string;
  surfaceColor: string;
  lightGoldColor: string;
  borderPreset: BorderPreset;
  borderColor: string;
}

export const DEFAULT_NETWORK_THEME: NetworkThemeConfig = {
  bgColor: '#0A1120',       // Eye-friendly Deep Midnight Navy background
  surfaceColor: '#111D38',  // Elevated Navy card surface
  lightGoldColor: '#E5B84B',// Refined Warm Satin Gold (balanced & comfortable on the eyes)
  borderPreset: 'blue',     // Crisp Blue borders by default
  borderColor: '#3B82F6',
};

export interface WalletOption {
  id: string;
  name: string;
  code: string;
  icon?: string; // icon key (e.g. 'wallet', 'landmark', 'smartphone', 'credit-card') or image URL/base64
  steps: string[];
  note?: string;
}

export interface InternetPackage {
  id: string;
  name: string;
  speedLabel: string;
  durationLabel: string;
  price: number;
  currency: string;
  description?: string;
  featured?: boolean;
}

export interface PosLocation {
  id: string;
  name: string;
  area: string;
  phone?: string;
  hours?: string;
}

export interface GuideItem {
  id: string;
  question: string;
  answer: string;
}

export interface PublicNetworkConfig {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  welcomeMessage: string;
  religiousCard: string;
  continueTitle?: string;
  continueMessage?: string;
  supportPhone: string;
  supportHours?: string;
  supportMessage?: string;
  logoUrl: string;
  promoBannerText: string;
  promoBannerUrl: string;
  unifiedWalletCode: string;
  theme?: NetworkThemeConfig;
  wallets: WalletOption[];
  packages: InternetPackage[];
  posLocations: PosLocation[];
  instructions: GuideItem[];
  mikrotikHost: string;
  createdAt: string;
  updatedAt: string;
}

export type CardStatus = 'available' | 'used';

export interface HotspotCard {
  id: string;
  networkId: string;
  cardNumber: string; // pure 8 or 9 digits
  password: string;
  speedLabel: string;
  durationLabel: string;
  price: number;
  currency: string;
  status: CardStatus;
  deviceBoundId?: string | null;
  advancedOptions?: AdvancedCardOptions;
  batchName?: string;
  usedAt?: string | null;
  createdAt: string;
}

export interface SalesLog {
  id: string;
  networkId: string;
  cardId?: string;
  cardNumber: string;
  eventType: 'redeem' | 'generate' | 'admin_action';
  speedLabel: string;
  durationLabel: string;
  amount: number;
  currency: string;
  deviceId?: string;
  details?: Record<string, unknown>;
  createdAt: string;
}

export interface AdvancedCardOptions {
  disableUpdates: boolean;
  whatsappFacebookMode: 'normal' | 'social_only';
  userCount: 'default' | '1' | '2' | '3' | '4' | '5';
  deviceBinding: 'none' | 'bind' | 'unbind';
  vpnMode: 'gaming_calls' | 'disable_all';
}

export const DEFAULT_ADVANCED_OPTIONS: AdvancedCardOptions = {
  disableUpdates: false,
  whatsappFacebookMode: 'normal',
  userCount: 'default',
  deviceBinding: 'none',
  vpnMode: 'gaming_calls',
};

export interface SavedLocalCard {
  cardNumber: string;
  networkSlug: string;
  speedLabel?: string;
  durationLabel?: string;
  price?: number;
  currency?: string;
  savedAt: string;
}

export interface ContinueSessionState {
  networkSlug: string;
  lastCardNumber?: string;
  lastSpeed?: string;
  lastSection?: string;
  updatedAt: string;
}

export type RedeemErrorCode =
  | 'INVALID_FORMAT'
  | 'NETWORK_NOT_FOUND'
  | 'CARD_NOT_FOUND'
  | 'ALREADY_USED'
  | 'DEVICE_LOCKED';

export interface RedeemResult {
  ok: boolean;
  code: 'SUCCESS' | 'RECONNECTED' | RedeemErrorCode;
  card?: {
    id: string;
    cardNumber: string;
    password: string;
    speedLabel: string;
    durationLabel: string;
    price: number;
    currency: string;
    status: CardStatus;
    usedAt: string;
    advancedOptions: AdvancedCardOptions;
  };
  usedAt?: string | null;
}

export interface NetworkStats {
  totalCards: number;
  availableCards: number;
  usedCards: number;
  totalSales: number;
  currency: string;
}

export interface MikroTikParams {
  mac?: string;
  ip?: string;
  linkLoginOnly?: string;
  linkOrig?: string;
  chapId?: string;
  chapChallenge?: string;
}
