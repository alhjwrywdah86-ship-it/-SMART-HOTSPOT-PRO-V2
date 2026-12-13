import type {
  AdvancedCardOptions,
  HotspotCard,
  MikroTikParams,
  NetworkStats,
  PublicNetworkConfig,
  RedeemResult,
  SalesLog,
} from '../types/hotspot';
import {
  localAdminBulkDeleteCards,
  localAdminDeleteCard,
  localAdminFetchDashboard,
  localAdminGenerateCards,
  localAdminLogin,
  localAdminRegister,
  localAdminUpdateNetwork,
  localClearTrialNetwork,
  localFetchPublicNetwork,
  localListPublicNetworks,
  localMirrorPublicNetwork,
  localRedeemCard,
  localResetOrSeedDefaultNetwork,
} from './localFallbackStore';
import {buildDefaultTemplatePatch} from './starterTemplate';
import {
  isSupabaseConfigured,
  supabaseGetPublicNetwork,
  supabaseRedeemCard,
} from './supabaseClient';

export interface NetworkSummary {
  slug: string;
  name: string;
  tagline: string;
  logoUrl: string;
  updatedAt: string;
}

let backendAvailabilityPromise: Promise<boolean> | null = null;

async function isExpressBackendAvailable(): Promise<boolean> {
  if (backendAvailabilityPromise) return backendAvailabilityPromise;
  backendAvailabilityPromise = (async () => {
    try {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 1800);
      const res = await fetch('./api/health', {signal: controller.signal});
      window.clearTimeout(timeoutId);
      const ct = res.headers.get('content-type') || '';
      return res.ok && ct.includes('application/json');
    } catch {
      return false;
    }
  })();
  return backendAvailabilityPromise;
}

export function buildRelativePortalUrl(slug: string): string {
  if (typeof window === 'undefined') return `./index.html?net=${encodeURIComponent(slug)}`;
  const target = new URL('./index.html', window.location.href);
  target.search = `?net=${encodeURIComponent(slug)}`;
  return target.toString();
}

export function getQueryParam(name: string): string {
  try {
    const params = new URLSearchParams(window.location.search);
    return (params.get(name) || '').trim();
  } catch {
    return '';
  }
}

export function parseMikroTikParams(): MikroTikParams {
  return {
    mac: getQueryParam('mac') || undefined,
    ip: getQueryParam('ip') || undefined,
    linkLoginOnly: getQueryParam('link-login-only') || undefined,
    linkOrig: getQueryParam('link-orig') || undefined,
    chapId: getQueryParam('chap-id') || undefined,
    chapChallenge: getQueryParam('chap-challenge') || undefined,
  };
}

export async function getSystemMode(): Promise<'cloud' | 'local'> {
  if (isSupabaseConfigured) return 'cloud';
  if (await isExpressBackendAvailable()) {
    try {
      const res = await fetch('./api/health');
      if (res.ok) {
        const data = (await res.json()) as {mode?: string};
        return data.mode === 'cloud' ? 'cloud' : 'local';
      }
    } catch {
      // fall through
    }
  }
  return 'local';
}

export async function listPublicNetworks(): Promise<NetworkSummary[]> {
  if (await isExpressBackendAvailable()) {
    try {
      const res = await fetch('./api/public/networks');
      if (res.ok) {
        const data = (await res.json()) as {networks?: NetworkSummary[]};
        return Array.isArray(data.networks) ? data.networks : [];
      }
    } catch {
      // fall through to localStorage
    }
  }
  return localListPublicNetworks();
}

export async function fetchPublicNetwork(
  slug?: string,
): Promise<PublicNetworkConfig | null> {
  if (isSupabaseConfigured && slug) {
    try {
      const cloudNet = await supabaseGetPublicNetwork(slug);
      if (cloudNet) {
        localMirrorPublicNetwork(cloudNet);
        return cloudNet;
      }
    } catch {
      // fall through
    }
  }

  if (await isExpressBackendAvailable()) {
    try {
      const query = slug ? `?slug=${encodeURIComponent(slug)}` : '';
      const res = await fetch(`./api/public/network${query}`);
      if (res.ok) {
        const data = (await res.json()) as {found?: boolean; network?: PublicNetworkConfig};
        if (data.found && data.network) {
          localMirrorPublicNetwork(data.network);
          return data.network;
        }
      }
    } catch {
      // fall through to localStorage
    }
  }

  return localFetchPublicNetwork(slug);
}

export async function seedOrResetTrialDefaultNetwork(
  isAr: boolean,
  slug = 'demo_net',
): Promise<PublicNetworkConfig> {
  const patch = buildDefaultTemplatePatch(isAr);
  if (await isExpressBackendAvailable()) {
    try {
      const res = await fetch('./api/public/trial-default', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({patch, slug}),
      });
      if (res.ok) {
        const data = (await res.json()) as {network?: PublicNetworkConfig};
        if (data.network) {
          localMirrorPublicNetwork(data.network);
          return data.network;
        }
      }
    } catch {
      // fall through to local store
    }
  }
  return localResetOrSeedDefaultNetwork(patch, slug);
}

export async function clearTrialPreviewNetwork(slug = 'demo_net'): Promise<void> {
  if (await isExpressBackendAvailable()) {
    try {
      await fetch(`./api/public/trial-default?slug=${encodeURIComponent(slug)}`, {
        method: 'DELETE',
      });
    } catch {
      // ignore and still clean local mirror
    }
  }
  localClearTrialNetwork(slug);
}

export async function redeemHotspotCard(params: {
  networkSlug: string;
  cardNumber: string;
  selectedSpeed: string;
  deviceId: string;
  advancedOptions: AdvancedCardOptions;
}): Promise<RedeemResult> {
  if (isSupabaseConfigured) {
    try {
      const cloudRes = await supabaseRedeemCard(params);
      if (cloudRes) return cloudRes;
    } catch {
      // fall through
    }
  }

  if (await isExpressBackendAvailable()) {
    try {
      const res = await fetch('./api/public/redeem', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(params),
      });
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        return (await res.json()) as RedeemResult;
      }
    } catch {
      // fall through
    }
  }

  return localRedeemCard(params);
}

export async function adminRegisterNetwork(payload: {
  slug: string;
  name: string;
  ownerEmail: string;
  password: string;
}): Promise<{token: string; network: PublicNetworkConfig}> {
  if (await isExpressBackendAvailable()) {
    const res = await fetch('./api/admin/register', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      token?: string;
      network?: PublicNetworkConfig;
      error?: string;
    };
    if (!res.ok || !data.token || !data.network) {
      throw new Error(data.error || 'REGISTER_FAILED');
    }
    localMirrorPublicNetwork(data.network);
    return {token: data.token, network: data.network};
  }

  return localAdminRegister(payload);
}

export async function adminLoginNetwork(payload: {
  slug: string;
  password: string;
}): Promise<{token: string; network: PublicNetworkConfig}> {
  if (await isExpressBackendAvailable()) {
    const res = await fetch('./api/admin/login', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      token?: string;
      network?: PublicNetworkConfig;
      error?: string;
    };
    if (!res.ok || !data.token || !data.network) {
      throw new Error(data.error || 'LOGIN_FAILED');
    }
    localMirrorPublicNetwork(data.network);
    return {token: data.token, network: data.network};
  }

  return localAdminLogin(payload);
}

export async function adminFetchDashboard(token: string): Promise<{
  network: PublicNetworkConfig;
  ownerEmail: string;
  stats: NetworkStats;
  cards: HotspotCard[];
  logs: SalesLog[];
}> {
  if (token.startsWith('local_') || !(await isExpressBackendAvailable())) {
    return localAdminFetchDashboard(token);
  }
  const res = await fetch('./api/admin/me', {
    headers: {Authorization: `Bearer ${token}`},
  });
  if (!res.ok) {
    throw new Error('UNAUTHORIZED');
  }
  const data = (await res.json()) as {
    network: PublicNetworkConfig;
    ownerEmail: string;
    stats: NetworkStats;
    cards: HotspotCard[];
    logs: SalesLog[];
  };
  if (data.network) localMirrorPublicNetwork(data.network);
  return data;
}

export async function adminUpdateNetwork(
  token: string,
  patch: Partial<PublicNetworkConfig>,
): Promise<PublicNetworkConfig> {
  if (token.startsWith('local_') || !(await isExpressBackendAvailable())) {
    return localAdminUpdateNetwork(token, patch);
  }
  const res = await fetch('./api/admin/network', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(patch),
  });
  const data = (await res.json()) as {network?: PublicNetworkConfig; error?: string};
  if (!res.ok || !data.network) {
    throw new Error(data.error || 'UPDATE_FAILED');
  }
  localMirrorPublicNetwork(data.network);
  return data.network;
}

export async function adminGenerateCards(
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
): Promise<HotspotCard[]> {
  if (token.startsWith('local_') || !(await isExpressBackendAvailable())) {
    return localAdminGenerateCards(token, payload);
  }
  const res = await fetch('./api/admin/cards/generate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as {created?: HotspotCard[]; error?: string};
  if (!res.ok || !data.created) {
    throw new Error(data.error || 'GENERATE_FAILED');
  }
  return data.created;
}

export async function adminDeleteCard(token: string, cardId: string): Promise<void> {
  if (token.startsWith('local_') || !(await isExpressBackendAvailable())) {
    localAdminDeleteCard(token, cardId);
    return;
  }
  const res = await fetch(`./api/admin/cards/${encodeURIComponent(cardId)}`, {
    method: 'DELETE',
    headers: {Authorization: `Bearer ${token}`},
  });
  if (!res.ok) throw new Error('DELETE_FAILED');
}

export async function adminBulkDeleteCards(
  token: string,
  status: 'used' | 'available' | 'all',
): Promise<number> {
  if (token.startsWith('local_') || !(await isExpressBackendAvailable())) {
    return localAdminBulkDeleteCards(token, status);
  }
  const res = await fetch('./api/admin/cards/bulk-delete', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({status}),
  });
  const data = (await res.json()) as {deletedCount?: number};
  if (!res.ok) throw new Error('BULK_DELETE_FAILED');
  return data.deletedCount || 0;
}
