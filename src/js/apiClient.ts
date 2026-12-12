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
  try {
    const res = await fetch('/api/health');
    if (res.ok) {
      const data = (await res.json()) as {mode?: string};
      return data.mode === 'cloud' ? 'cloud' : 'local';
    }
  } catch {
    // ignore
  }
  return 'local';
}

export async function listPublicNetworks(): Promise<NetworkSummary[]> {
  try {
    const res = await fetch('/api/public/networks');
    if (!res.ok) return [];
    const data = (await res.json()) as {networks?: NetworkSummary[]};
    return Array.isArray(data.networks) ? data.networks : [];
  } catch {
    return [];
  }
}

export async function fetchPublicNetwork(
  slug?: string,
): Promise<PublicNetworkConfig | null> {
  if (isSupabaseConfigured && slug) {
    const cloudNet = await supabaseGetPublicNetwork(slug);
    if (cloudNet) return cloudNet;
  }

  try {
    const query = slug ? `?slug=${encodeURIComponent(slug)}` : '';
    const res = await fetch(`/api/public/network${query}`);
    if (!res.ok) return null;
    const data = (await res.json()) as {found?: boolean; network?: PublicNetworkConfig};
    return data.found && data.network ? data.network : null;
  } catch {
    return null;
  }
}

export async function redeemHotspotCard(params: {
  networkSlug: string;
  cardNumber: string;
  selectedSpeed: string;
  deviceId: string;
  advancedOptions: AdvancedCardOptions;
}): Promise<RedeemResult> {
  if (isSupabaseConfigured) {
    const cloudRes = await supabaseRedeemCard(params);
    if (cloudRes) return cloudRes;
  }

  const res = await fetch('/api/public/redeem', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(params),
  });
  const data = (await res.json()) as RedeemResult;
  return data;
}

export async function adminRegisterNetwork(payload: {
  slug: string;
  name: string;
  ownerEmail: string;
  password: string;
}): Promise<{token: string; network: PublicNetworkConfig}> {
  const res = await fetch('/api/admin/register', {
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
  return {token: data.token, network: data.network};
}

export async function adminLoginNetwork(payload: {
  slug: string;
  password: string;
}): Promise<{token: string; network: PublicNetworkConfig}> {
  const res = await fetch('/api/admin/login', {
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
  return {token: data.token, network: data.network};
}

export async function adminFetchDashboard(token: string): Promise<{
  network: PublicNetworkConfig;
  ownerEmail: string;
  stats: NetworkStats;
  cards: HotspotCard[];
  logs: SalesLog[];
}> {
  const res = await fetch('/api/admin/me', {
    headers: {Authorization: `Bearer ${token}`},
  });
  if (!res.ok) {
    throw new Error('UNAUTHORIZED');
  }
  return res.json();
}

export async function adminUpdateNetwork(
  token: string,
  patch: Partial<PublicNetworkConfig>,
): Promise<PublicNetworkConfig> {
  const res = await fetch('/api/admin/network', {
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
  const res = await fetch('/api/admin/cards/generate', {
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
  const res = await fetch(`/api/admin/cards/${encodeURIComponent(cardId)}`, {
    method: 'DELETE',
    headers: {Authorization: `Bearer ${token}`},
  });
  if (!res.ok) throw new Error('DELETE_FAILED');
}

export async function adminBulkDeleteCards(
  token: string,
  status: 'used' | 'available' | 'all',
): Promise<number> {
  const res = await fetch('/api/admin/cards/bulk-delete', {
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
