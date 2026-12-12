import type {
  AdvancedCardOptions,
  ContinueSessionState,
  Language,
  SavedLocalCard,
} from '../types/hotspot';
import {DEFAULT_ADVANCED_OPTIONS} from '../types/hotspot';

const LANG_KEY = 'shp_language_v1';
const SAVED_CARDS_KEY = 'shp_saved_cards_v1';
const CONTINUE_KEY = 'shp_continue_state_v1';
const DEVICE_ID_KEY = 'shp_device_id_v1';
const ADV_OPTIONS_KEY = 'shp_adv_options_v1';

export function getStoredLanguage(): Language {
  try {
    const val = localStorage.getItem(LANG_KEY);
    return val === 'en' ? 'en' : 'ar';
  } catch {
    return 'ar';
  }
}

export function setStoredLanguage(lang: Language): void {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `dev_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_ID_KEY, generated);
    return generated;
  } catch {
    return 'device_ephemeral';
  }
}

export function getSavedCards(networkSlug?: string): SavedLocalCard[] {
  try {
    const raw = localStorage.getItem(SAVED_CARDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedLocalCard[];
    if (!Array.isArray(parsed)) return [];
    if (!networkSlug) return parsed;
    return parsed.filter((c) => c.networkSlug === networkSlug);
  } catch {
    return [];
  }
}

export function saveCardLocally(card: SavedLocalCard): SavedLocalCard[] {
  try {
    const all = getSavedCards();
    const filtered = all.filter(
      (c) => !(c.cardNumber === card.cardNumber && c.networkSlug === card.networkSlug),
    );
    const next = [card, ...filtered].slice(0, 20);
    localStorage.setItem(SAVED_CARDS_KEY, JSON.stringify(next));
    return next.filter((c) => c.networkSlug === card.networkSlug);
  } catch {
    return [card];
  }
}

export function removeSavedCardLocally(cardNumber: string, networkSlug: string): SavedLocalCard[] {
  try {
    const all = getSavedCards();
    const next = all.filter(
      (c) => !(c.cardNumber === cardNumber && c.networkSlug === networkSlug),
    );
    localStorage.setItem(SAVED_CARDS_KEY, JSON.stringify(next));
    return next.filter((c) => c.networkSlug === networkSlug);
  } catch {
    return [];
  }
}

export function getContinueState(networkSlug: string): ContinueSessionState | null {
  try {
    const raw = localStorage.getItem(CONTINUE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, ContinueSessionState>;
    return parsed[networkSlug] || null;
  } catch {
    return null;
  }
}

export function updateContinueState(
  networkSlug: string,
  patch: Partial<Omit<ContinueSessionState, 'networkSlug' | 'updatedAt'>>,
): void {
  if (!networkSlug) return;
  try {
    const raw = localStorage.getItem(CONTINUE_KEY);
    const parsed: Record<string, ContinueSessionState> = raw ? JSON.parse(raw) : {};
    const prev = parsed[networkSlug] || {networkSlug, updatedAt: new Date().toISOString()};
    parsed[networkSlug] = {
      ...prev,
      ...patch,
      networkSlug,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(CONTINUE_KEY, JSON.stringify(parsed));
  } catch {
    // ignore storage errors
  }
}

export function getStoredAdvancedOptions(): AdvancedCardOptions {
  try {
    const raw = localStorage.getItem(ADV_OPTIONS_KEY);
    if (!raw) return DEFAULT_ADVANCED_OPTIONS;
    return {...DEFAULT_ADVANCED_OPTIONS, ...JSON.parse(raw)};
  } catch {
    return DEFAULT_ADVANCED_OPTIONS;
  }
}

export function setStoredAdvancedOptions(options: AdvancedCardOptions): void {
  try {
    localStorage.setItem(ADV_OPTIONS_KEY, JSON.stringify(options));
  } catch {
    // ignore
  }
}
