import {
  DEFAULT_NETWORK_THEME,
  type AdvancedCardOptions,
  type HotspotCard,
  type NetworkStats,
  type PublicNetworkConfig,
  type RedeemResult,
  type SalesLog,
} from '../types/hotspot';

interface LocalStoredNetwork extends PublicNetworkConfig {
  ownerEmail: string;
  passwordSalt: string;
  passwordDigest: string;
}

interface LocalTenantStore {
  networks: LocalStoredNetwork[];
  cards: HotspotCard[];
  logs: SalesLog[];
}

const LOCAL_STORE_KEY = 'shp_multi_tenant_fallback_v1';
const SLUG_REGEX = /^[a-zA-Z0-9_-]{2,40}$/;
const CARD_REGEX = /^[0-9]{8,9}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Session tokens kept strictly in memory (never written to localStorage)
const memorySessions = new Map<string, {networkId: string; exp: number}>();

function createUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
}

async function digestPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const bytes = new TextEncoder().encode(input);
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic encoding only if subtle crypto is unavailable in insecure HTTP context
  let acc = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    acc ^= input.charCodeAt(i);
    acc = Math.imul(acc, 16777619);
  }
  return `f_${(acc >>> 0).toString(16)}`;
}

function isDemoTenant(net: LocalStoredNetwork): boolean {
  return net.slug.toLowerCase() === 'demo_net' || net.ownerEmail === 'demo@hotspot.local';
}

function loadLocalStore(): LocalTenantStore {
  try {
    const raw = localStorage.getItem(LOCAL_STORE_KEY);
    if (!raw) return {networks: [], cards: [], logs: []};
    const parsed = JSON.parse(raw) as Partial<LocalTenantStore>;
    const rawNetworks = Array.isArray(parsed.networks) ? parsed.networks : [];
    // Purge any legacy hardcoded seed network entries if left in browser cache
    const cleanedNetworks = rawNetworks.filter((n) => !/اليماني|yamani/i.test(n.name || ''));
    const validIds = new Set(cleanedNetworks.map((n) => n.id));
    const cleanedCards = (Array.isArray(parsed.cards) ? parsed.cards : []).filter((c) =>
      validIds.has(c.networkId),
    );
    const cleanedLogs = (Array.isArray(parsed.logs) ? parsed.logs : []).filter((l) =>
      validIds.has(l.networkId),
    );
    if (cleanedNetworks.length !== rawNetworks.length) {
      saveLocalStore({networks: cleanedNetworks, cards: cleanedCards, logs: cleanedLogs});
    }
    return {
      networks: cleanedNetworks,
      cards: cleanedCards,
      logs: cleanedLogs,
    };
  } catch {
    return {networks: [], cards: [], logs: []};
  }
}

function saveLocalStore(store: LocalTenantStore): void {
  try {
    localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota errors gracefully
  }
}

function toPublic(net: LocalStoredNetwork): PublicNetworkConfig {
  const {ownerEmail: _e, passwordSalt: _s, passwordDigest: _d, ...pub} = net;
  return pub;
}

function requireMemorySession(token: string): string {
  const rec = memorySessions.get(token);
  if (!rec || Date.now() > rec.exp) {
    throw new Error('UNAUTHORIZED');
  }
  return rec.networkId;
}

export function localListPublicNetworks() {
  const store = loadLocalStore();
  return store.networks
    .filter((n) => !isDemoTenant(n))
    .map((n) => ({
      slug: n.slug,
      name: n.name,
      tagline: n.tagline,
      logoUrl: n.logoUrl,
      updatedAt: n.updatedAt,
    }));
}

export function localFetchPublicNetwork(slug?: string): PublicNetworkConfig | null {
  const store = loadLocalStore();
  if (store.networks.length === 0) return null;
  if (slug) {
    const found = store.networks.find(
      (n) => n.slug.toLowerCase() === slug.trim().toLowerCase(),
    );
    return found ? toPublic(found) : null;
  }
  const realNetworks = store.networks.filter((n) => !isDemoTenant(n));
  if (realNetworks.length === 1) {
    return toPublic(realNetworks[0]);
  }
  return null;
}

export function localRedeemCard(params: {
  networkSlug: string;
  cardNumber: string;
  selectedSpeed: string;
  deviceId: string;
  advancedOptions: AdvancedCardOptions;
}): RedeemResult {
  const cardNum = params.cardNumber.trim();
  if (!CARD_REGEX.test(cardNum)) {
    return {ok: false, code: 'INVALID_FORMAT'};
  }

  const store = loadLocalStore();
  const net = store.networks.find(
    (n) => n.slug.toLowerCase() === params.networkSlug.trim().toLowerCase(),
  );
  if (!net) {
    return {ok: false, code: 'NETWORK_NOT_FOUND'};
  }

  const card = store.cards.find(
    (c) => c.networkId === net.id && c.cardNumber === cardNum,
  );
  if (!card) {
    return {ok: false, code: 'CARD_NOT_FOUND'};
  }

  if (card.status === 'used') {
    if (card.deviceBoundId && params.deviceId && card.deviceBoundId === params.deviceId) {
      if (params.advancedOptions.deviceBinding === 'unbind') {
        card.deviceBoundId = null;
        saveLocalStore(store);
      }
      return {
        ok: true,
        code: 'RECONNECTED',
        card: {
          id: card.id,
          cardNumber: card.cardNumber,
          password: card.password,
          speedLabel: params.selectedSpeed || card.speedLabel,
          durationLabel: card.durationLabel,
          price: card.price,
          currency: card.currency,
          status: card.status,
          usedAt: card.usedAt || new Date().toISOString(),
          advancedOptions: card.advancedOptions || params.advancedOptions,
        },
      };
    }
    return {
      ok: false,
      code: card.deviceBoundId ? 'DEVICE_LOCKED' : 'ALREADY_USED',
      usedAt: card.usedAt || null,
    };
  }

  const nowIso = new Date().toISOString();
  card.status = 'used';
  card.usedAt = nowIso;
  card.advancedOptions = params.advancedOptions;
  if (params.advancedOptions.deviceBinding === 'bind' && params.deviceId) {
    card.deviceBoundId = params.deviceId;
  } else if (params.advancedOptions.deviceBinding === 'unbind') {
    card.deviceBoundId = null;
  }

  const effectiveSpeed = params.selectedSpeed || card.speedLabel;
  store.logs.unshift({
    id: createUuid(),
    networkId: net.id,
    cardId: card.id,
    cardNumber: card.cardNumber,
    eventType: 'redeem',
    speedLabel: effectiveSpeed,
    durationLabel: card.durationLabel,
    amount: card.price,
    currency: card.currency,
    deviceId: params.deviceId,
    details: params.advancedOptions as unknown as Record<string, unknown>,
    createdAt: nowIso,
  });

  saveLocalStore(store);

  return {
    ok: true,
    code: 'SUCCESS',
    card: {
      id: card.id,
      cardNumber: card.cardNumber,
      password: card.password,
      speedLabel: effectiveSpeed,
      durationLabel: card.durationLabel,
      price: card.price,
      currency: card.currency,
      status: 'used',
      usedAt: nowIso,
      advancedOptions: params.advancedOptions,
    },
  };
}

export async function localAdminRegister(payload: {
  slug: string;
  name: string;
  ownerEmail: string;
  password: string;
}): Promise<{token: string; network: PublicNetworkConfig}> {
  const slug = payload.slug.trim().toLowerCase();
  const name = payload.name.trim();
  const email = payload.ownerEmail.trim().toLowerCase();
  const password = payload.password;

  if (!SLUG_REGEX.test(slug)) throw new Error('INVALID_SLUG');
  if (name.length < 2) throw new Error('INVALID_NAME');
  if (!EMAIL_REGEX.test(email)) throw new Error('INVALID_EMAIL');
  if (password.length < 6) throw new Error('WEAK_PASSWORD');

  const store = loadLocalStore();
  if (store.networks.some((n) => n.slug.toLowerCase() === slug)) {
    throw new Error('SLUG_TAKEN');
  }

  const salt = createUuid().replace(/-/g, '').slice(0, 16);
  const digest = await digestPassword(password, salt);
  const nowIso = new Date().toISOString();

  const net: LocalStoredNetwork = {
    id: createUuid(),
    slug,
    name,
    ownerEmail: email,
    passwordSalt: salt,
    passwordDigest: digest,
    tagline: '',
    welcomeMessage: '',
    religiousCard: '',
    continueTitle: '',
    continueMessage: '',
    supportPhone: '',
    supportHours: '',
    supportMessage: '',
    logoUrl: '',
    promoBannerText: '',
    promoBannerUrl: '',
    unifiedWalletCode: '',
    theme: {...DEFAULT_NETWORK_THEME},
    wallets: [],
    packages: [],
    posLocations: [],
    instructions: [],
    mikrotikHost: '',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  store.networks.push(net);
  saveLocalStore(store);

  const token = `local_${createUuid()}`;
  memorySessions.set(token, {networkId: net.id, exp: Date.now() + 1000 * 60 * 60 * 24 * 7});
  return {token, network: toPublic(net)};
}

export async function localAdminLogin(payload: {
  slug: string;
  password: string;
}): Promise<{token: string; network: PublicNetworkConfig}> {
  const slug = payload.slug.trim().toLowerCase();
  const store = loadLocalStore();
  const net = store.networks.find((n) => n.slug.toLowerCase() === slug);
  if (!net) throw new Error('INVALID_CREDENTIALS');

  const digest = await digestPassword(payload.password, net.passwordSalt);
  if (digest !== net.passwordDigest) throw new Error('INVALID_CREDENTIALS');

  const token = `local_${createUuid()}`;
  memorySessions.set(token, {networkId: net.id, exp: Date.now() + 1000 * 60 * 60 * 24 * 7});
  return {token, network: toPublic(net)};
}

export function localAdminFetchDashboard(token: string): {
  network: PublicNetworkConfig;
  ownerEmail: string;
  stats: NetworkStats;
  cards: HotspotCard[];
  logs: SalesLog[];
} {
  const networkId = requireMemorySession(token);
  const store = loadLocalStore();
  const net = store.networks.find((n) => n.id === networkId);
  if (!net) throw new Error('NETWORK_NOT_FOUND');

  const cards = store.cards.filter((c) => c.networkId === net.id);
  const logs = store.logs.filter((l) => l.networkId === net.id).slice(0, 200);
  const usedCards = cards.filter((c) => c.status === 'used');
  const totalSales = usedCards.reduce((sum, c) => sum + Number(c.price || 0), 0);
  const currency =
    net.packages[0]?.currency || usedCards[0]?.currency || cards[0]?.currency || 'ريال';

  return {
    network: toPublic(net),
    ownerEmail: net.ownerEmail,
    stats: {
      totalCards: cards.length,
      availableCards: cards.length - usedCards.length,
      usedCards: usedCards.length,
      totalSales,
      currency,
    },
    cards,
    logs,
  };
}

export function localAdminUpdateNetwork(
  token: string,
  patch: Partial<PublicNetworkConfig>,
): PublicNetworkConfig {
  const networkId = requireMemorySession(token);
  const store = loadLocalStore();
  const idx = store.networks.findIndex((n) => n.id === networkId);
  if (idx === -1) throw new Error('NETWORK_NOT_FOUND');

  const current = store.networks[idx];
  const nextSlug =
    typeof patch.slug === 'string' ? patch.slug.trim().toLowerCase() : current.slug;
  if (!SLUG_REGEX.test(nextSlug)) throw new Error('INVALID_SLUG');
  if (
    nextSlug !== current.slug &&
    store.networks.some((n) => n.id !== current.id && n.slug.toLowerCase() === nextSlug)
  ) {
    throw new Error('SLUG_TAKEN');
  }

  const updated: LocalStoredNetwork = {
    ...current,
    ...patch,
    id: current.id,
    slug: nextSlug,
    ownerEmail: current.ownerEmail,
    passwordSalt: current.passwordSalt,
    passwordDigest: current.passwordDigest,
    updatedAt: new Date().toISOString(),
  };
  store.networks[idx] = updated;
  saveLocalStore(store);
  return toPublic(updated);
}

export function localAdminGenerateCards(
  token: string,
  payload: {
    count: number;
    digits: 8 | 9;
    speedLabel: string;
    durationLabel: string;
    price: number;
    currency: string;
    batchName?: string;
    includePassword?: boolean;
  },
): HotspotCard[] {
  const networkId = requireMemorySession(token);
  const count = Number(payload.count);
  if (!Number.isInteger(count) || count < 1 || count > 500) {
    throw new Error('INVALID_COUNT');
  }

  const store = loadLocalStore();
  const existingSet = new Set(
    store.cards.filter((c) => c.networkId === networkId).map((c) => c.cardNumber),
  );
  const min = payload.digits === 9 ? 100_000_000 : 10_000_000;
  const max = payload.digits === 9 ? 999_999_999 : 99_999_999;

  const nowIso = new Date().toISOString();
  const created: HotspotCard[] = [];

  for (let i = 0; i < count; i += 1) {
    let num = '';
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const candidate = String(Math.floor(min + Math.random() * (max - min + 1)));
      if (!existingSet.has(candidate)) {
        existingSet.add(candidate);
        num = candidate;
        break;
      }
    }
    if (!num) throw new Error('EXHAUSTED_VOUCHER_SPACE');
    const pin = payload.includePassword
      ? String(Math.floor(1000 + Math.random() * 9000))
      : num;
    created.push({
      id: createUuid(),
      networkId,
      cardNumber: num,
      password: pin,
      speedLabel: payload.speedLabel,
      durationLabel: payload.durationLabel,
      price: payload.price,
      currency: payload.currency || 'ريال',
      status: 'available',
      deviceBoundId: null,
      batchName: payload.batchName || '',
      usedAt: null,
      createdAt: nowIso,
    });
  }

  store.cards.unshift(...created);
  store.logs.unshift({
    id: createUuid(),
    networkId,
    cardNumber: `${count} cards`,
    eventType: 'generate',
    speedLabel: payload.speedLabel,
    durationLabel: payload.durationLabel,
    amount: payload.price * count,
    currency: payload.currency || 'ريال',
    details: {count, digits: payload.digits, batchName: payload.batchName},
    createdAt: nowIso,
  });

  saveLocalStore(store);
  return created;
}

export function localAdminDeleteCard(token: string, cardId: string): void {
  const networkId = requireMemorySession(token);
  const store = loadLocalStore();
  store.cards = store.cards.filter(
    (c) => !(c.id === cardId && c.networkId === networkId),
  );
  saveLocalStore(store);
}

export function localAdminBulkDeleteCards(
  token: string,
  status: 'used' | 'available' | 'all',
): number {
  const networkId = requireMemorySession(token);
  const store = loadLocalStore();
  const before = store.cards.length;
  store.cards = store.cards.filter((c) => {
    if (c.networkId !== networkId) return true;
    if (status === 'used') return c.status !== 'used';
    if (status === 'available') return c.status !== 'available';
    return false;
  });
  saveLocalStore(store);
  return before - store.cards.length;
}

export function localMirrorPublicNetwork(net: PublicNetworkConfig): void {
  const store = loadLocalStore();
  const idx = store.networks.findIndex((n) => n.id === net.id || n.slug === net.slug);
  if (idx !== -1) {
    store.networks[idx] = {
      ...store.networks[idx],
      ...net,
    };
  } else {
    store.networks.push({
      ...net,
      ownerEmail: 'synced@local',
      passwordSalt: '',
      passwordDigest: '',
    });
  }
  saveLocalStore(store);
}

export function localResetOrSeedDefaultNetwork(
  patch: Partial<PublicNetworkConfig>,
  targetSlug = 'demo_net',
): PublicNetworkConfig {
  const store = loadLocalStore();
  const slug = targetSlug.toLowerCase();
  const idx = store.networks.findIndex((n) => n.slug.toLowerCase() === slug);
  const nowIso = new Date().toISOString();

  if (idx !== -1) {
    store.networks[idx] = {
      ...store.networks[idx],
      ...patch,
      updatedAt: nowIso,
    };
    saveLocalStore(store);
    return toPublic(store.networks[idx]);
  }

  const newNet: LocalStoredNetwork = {
    id: createUuid(),
    slug,
    name: patch.name || 'SMART HOTSPOT PRO',
    ownerEmail: 'demo@hotspot.local',
    passwordSalt: '',
    passwordDigest: '',
    tagline: patch.tagline || '',
    welcomeMessage: patch.welcomeMessage || '',
    religiousCard: patch.religiousCard || '',
    continueTitle: patch.continueTitle || '',
    continueMessage: patch.continueMessage || '',
    supportPhone: patch.supportPhone || '',
    supportHours: patch.supportHours || '',
    supportMessage: patch.supportMessage || '',
    logoUrl: patch.logoUrl || '',
    promoBannerText: patch.promoBannerText || '',
    promoBannerUrl: patch.promoBannerUrl || '',
    unifiedWalletCode: patch.unifiedWalletCode || '',
    theme: patch.theme,
    wallets: patch.wallets || [],
    packages: patch.packages || [],
    posLocations: patch.posLocations || [],
    instructions: patch.instructions || [],
    mikrotikHost: '',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  store.networks.push(newNet);
  saveLocalStore(store);
  return toPublic(newNet);
}

export function localClearTrialNetwork(targetSlug = 'demo_net'): void {
  const slug = targetSlug.toLowerCase();
  const store = loadLocalStore();
  const demoIds = new Set(
    store.networks
      .filter((n) => n.slug.toLowerCase() === slug && isDemoTenant(n))
      .map((n) => n.id),
  );
  if (demoIds.size === 0) return;
  store.networks = store.networks.filter((n) => !demoIds.has(n.id));
  store.cards = store.cards.filter((c) => !demoIds.has(c.networkId));
  store.logs = store.logs.filter((l) => !demoIds.has(l.networkId));
  saveLocalStore(store);
}

