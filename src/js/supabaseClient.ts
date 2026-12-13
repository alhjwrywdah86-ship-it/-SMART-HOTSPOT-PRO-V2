import {createClient, type SupabaseClient} from '@supabase/supabase-js';
import type {AdvancedCardOptions, PublicNetworkConfig, RedeemResult} from '../types/hotspot';

const DEFAULT_SUPABASE_URL = 'https://cxnkbjxqrsvrvpprpwsi.supabase.co';

declare global {
  interface Window {
    __SMART_HOTSPOT_CONFIG__?: {
      supabaseUrl?: string;
      supabaseAnonKey?: string;
    };
  }
}

export function getPublicSupabaseConfig(): {url: string; anonKey: string} {
  const runtimeCfg =
    typeof window !== 'undefined' ? window.__SMART_HOTSPOT_CONFIG__ : undefined;
  const url = (
    import.meta.env.VITE_SUPABASE_URL ||
    runtimeCfg?.supabaseUrl ||
    DEFAULT_SUPABASE_URL
  ).trim();
  const anonKey = (
    import.meta.env.VITE_SUPABASE_ANON_KEY ||
    runtimeCfg?.supabaseAnonKey ||
    ''
  ).trim();
  return {url, anonKey};
}

export const isSupabaseConfigured = Boolean(
  getPublicSupabaseConfig().url && getPublicSupabaseConfig().anonKey,
);

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  const {url, anonKey} = getPublicSupabaseConfig();
  if (!url || !anonKey) return null;
  if (!cachedClient) {
    cachedClient = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  }
  return cachedClient;
}

export async function supabaseGetPublicNetwork(
  slug: string,
): Promise<PublicNetworkConfig | null> {
  const client = getSupabaseClient();
  if (!client || !slug) return null;

  const {data, error} = await client.rpc('get_public_network', {p_slug: slug});
  if (error || !data || !data.found || !data.network) return null;

  const net = data.network as Record<string, unknown>;
  return {
    id: String(net.id || ''),
    slug: String(net.slug || slug),
    name: String(net.name || ''),
    tagline: String(net.tagline || ''),
    welcomeMessage: String(net.welcome_message || ''),
    religiousCard: String(net.religious_card || ''),
    continueTitle: String(net.continue_title || ''),
    continueMessage: String(net.continue_message || ''),
    supportPhone: String(net.support_phone || ''),
    supportHours: String(net.support_hours || ''),
    supportMessage: String(net.support_message || ''),
    logoUrl: String(net.logo_url || ''),
    promoBannerText: String(net.promo_banner_text || ''),
    promoBannerUrl: String(net.promo_banner_url || ''),
    unifiedWalletCode: String(net.unified_wallet_code || ''),
    theme: (net.theme as PublicNetworkConfig['theme']) || undefined,
    wallets: Array.isArray(net.wallets) ? net.wallets : [],
    packages: Array.isArray(net.packages) ? net.packages : [],
    posLocations: Array.isArray(net.pos_locations) ? net.pos_locations : [],
    instructions: Array.isArray(net.instructions) ? net.instructions : [],
    mikrotikHost: String(net.mikrotik_host || ''),
    createdAt: String(net.created_at || ''),
    updatedAt: String(net.updated_at || ''),
  };
}

export async function supabaseRedeemCard(params: {
  networkSlug: string;
  cardNumber: string;
  selectedSpeed: string;
  deviceId: string;
  advancedOptions: AdvancedCardOptions;
}): Promise<RedeemResult | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const {data, error} = await client.rpc('redeem_hotspot_card', {
    p_network_slug: params.networkSlug,
    p_card_number: params.cardNumber,
    p_selected_speed: params.selectedSpeed,
    p_device_id: params.deviceId,
    p_advanced_options: params.advancedOptions,
  });

  if (error || !data) return null;

  if (!data.ok) {
    return {
      ok: false,
      code: data.code || 'CARD_NOT_FOUND',
      usedAt: data.used_at || null,
    };
  }

  const card = data.card as Record<string, unknown>;
  return {
    ok: true,
    code: data.code === 'RECONNECTED' ? 'RECONNECTED' : 'SUCCESS',
    card: {
      id: String(card.id || ''),
      cardNumber: String(card.card_number || params.cardNumber),
      password: String(card.password || params.cardNumber),
      speedLabel: String(card.speed_label || params.selectedSpeed),
      durationLabel: String(card.duration_label || ''),
      price: Number(card.price || 0),
      currency: 'ريال',
      status: 'used',
      usedAt: String(card.used_at || new Date().toISOString()),
      advancedOptions: params.advancedOptions,
    },
  };
}
