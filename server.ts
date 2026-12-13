import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, {NextFunction, Request, Response} from 'express';
import {createServer as createViteServer} from 'vite';
import {
  DEFAULT_NETWORK_THEME,
  type AdvancedCardOptions,
  type HotspotCard,
  type NetworkStats,
  type NetworkThemeConfig,
  type PublicNetworkConfig,
  type SalesLog,
} from './src/types/hotspot.ts';

dotenv.config();

interface StoredNetwork extends PublicNetworkConfig {
  ownerEmail: string;
  passwordHash: string; // salt:scryptHex
}

interface StoreData {
  networks: StoredNetwork[];
  cards: HotspotCard[];
  logs: SalesLog[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.join(DATA_DIR, 'hotspot-store.json');
const TOKEN_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const SLUG_REGEX = /^[a-zA-Z0-9_-]{2,40}$/;
const CARD_REGEX = /^[0-9]{8,9}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ensureStore(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
  if (!fs.existsSync(STORE_PATH)) {
    const empty: StoreData = {networks: [], cards: [], logs: []};
    fs.writeFileSync(STORE_PATH, JSON.stringify(empty, null, 2), 'utf8');
    return empty;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      networks: Array.isArray(parsed.networks) ? parsed.networks : [],
      cards: Array.isArray(parsed.cards) ? parsed.cards : [],
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
    };
  } catch {
    return {networks: [], cards: [], logs: []};
  }
}

function saveStore(data: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

interface AuthPayload {
  networkId: string;
  slug: string;
  ownerEmail: string;
  exp: number;
}

function signToken(payload: AuthPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): AuthPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AuthPayload;
    if (!parsed.networkId || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function isSafeImageOrWebUrl(value: unknown, allowEmpty = true): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return allowEmpty;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(trimmed)) return true;
  return false;
}

function isSafeExternalLink(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return true;
  return /^https?:\/\//i.test(trimmed);
}

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

function sanitizeTheme(
  incoming?: Partial<NetworkThemeConfig> | null,
  fallback?: NetworkThemeConfig,
): NetworkThemeConfig {
  const base = fallback || DEFAULT_NETWORK_THEME;
  const preset =
    incoming?.borderPreset === 'blue' ||
    incoming?.borderPreset === 'red' ||
    incoming?.borderPreset === 'custom'
      ? incoming.borderPreset
      : base.borderPreset;
  return {
    bgColor: HEX_COLOR_REGEX.test(incoming?.bgColor || '') ? String(incoming?.bgColor) : base.bgColor,
    surfaceColor: HEX_COLOR_REGEX.test(incoming?.surfaceColor || '')
      ? String(incoming?.surfaceColor)
      : base.surfaceColor,
    lightGoldColor: HEX_COLOR_REGEX.test(incoming?.lightGoldColor || '')
      ? String(incoming?.lightGoldColor)
      : base.lightGoldColor,
    borderPreset: preset,
    borderColor: HEX_COLOR_REGEX.test(incoming?.borderColor || '')
      ? String(incoming?.borderColor)
      : base.borderColor,
  };
}

function toPublicNetwork(net: StoredNetwork): PublicNetworkConfig {
  const {ownerEmail: _email, passwordHash: _hash, ...pub} = net;
  return pub;
}

interface AuthedRequest extends Request {
  auth?: AuthPayload;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({error: 'UNAUTHORIZED'});
    return;
  }
  const token = header.slice(7).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({error: 'INVALID_TOKEN'});
    return;
  }
  req.auth = payload;
  next();
}

function generateUniqueNumericVoucher(
  digits: 8 | 9,
  existingSet: Set<string>,
): string {
  const min = digits === 8 ? 10_000_000 : 100_000_000;
  const max = digits === 8 ? 99_999_999 : 999_999_999;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const num = String(crypto.randomInt(min, max + 1));
    if (!existingSet.has(num)) {
      existingSet.add(num);
      return num;
    }
  }
  throw new Error('EXHAUSTED_VOUCHER_SPACE');
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({limit: '4mb'}));

  // Health / Mode Check
  app.get('/api/health', (_req, res) => {
    const supabaseConfigured = Boolean(
      (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL) &&
        (process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY),
    );
    res.json({
      ok: true,
      mode: supabaseConfigured ? 'cloud' : 'local',
      supabaseUrl: process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '',
    });
  });

  // Public: list available tenant network summaries (strictly excludes demo preview)
  app.get('/api/public/networks', (_req, res) => {
    const store = ensureStore();
    const list = store.networks
      .filter((n) => n.slug.toLowerCase() !== 'demo_net' && n.ownerEmail !== 'demo@hotspot.local')
      .map((n) => ({
        slug: n.slug,
        name: n.name,
        tagline: n.tagline,
        logoUrl: n.logoUrl,
        updatedAt: n.updatedAt,
      }));
    res.json({networks: list});
  });

  // Public: get specific tenant network configuration by slug
  app.get('/api/public/network', (req, res) => {
    const slug = typeof req.query.slug === 'string' ? req.query.slug.trim().toLowerCase() : '';
    const store = ensureStore();

    let found: StoredNetwork | undefined;
    if (slug) {
      found = store.networks.find((n) => n.slug.toLowerCase() === slug);
    } else {
      const realNetworks = store.networks.filter(
        (n) => n.slug.toLowerCase() !== 'demo_net' && n.ownerEmail !== 'demo@hotspot.local',
      );
      if (realNetworks.length === 1) {
        found = realNetworks[0];
      }
    }

    if (!found) {
      res.status(404).json({found: false});
      return;
    }

    res.json({found: true, network: toPublicNetwork(found)});
  });

  // Public: delete/clear trial preview network cleanly (returns system to fresh default state)
  app.delete('/api/public/trial-default', (req, res) => {
    const requestedSlug =
      typeof req.query.slug === 'string' && SLUG_REGEX.test(req.query.slug.trim())
        ? req.query.slug.trim().toLowerCase()
        : 'demo_net';

    if (requestedSlug !== 'demo_net') {
      res.status(403).json({error: 'TRIAL_CLEAR_ONLY_FOR_DEMO'});
      return;
    }

    const store = ensureStore();
    const demoTargets = store.networks.filter(
      (n) => n.slug.toLowerCase() === 'demo_net' && n.ownerEmail === 'demo@hotspot.local',
    );
    const demoIds = new Set(demoTargets.map((n) => n.id));
    store.networks = store.networks.filter((n) => !demoIds.has(n.id));
    store.cards = store.cards.filter((c) => !demoIds.has(c.networkId));
    store.logs = store.logs.filter((l) => !demoIds.has(l.networkId));
    saveStore(store);
    res.json({ok: true});
  });

  // Public: launch or reset editable trial/default preview ONLY when empty or targeting demo_net
  app.post('/api/public/trial-default', (req, res) => {
    const body = req.body as {patch?: Partial<PublicNetworkConfig>; slug?: unknown};
    const requestedSlug =
      typeof body.slug === 'string' && SLUG_REGEX.test(body.slug.trim())
        ? body.slug.trim().toLowerCase()
        : 'demo_net';

    const store = ensureStore();
    if (requestedSlug !== 'demo_net') {
      res.status(403).json({error: 'TRIAL_RESET_ONLY_FOR_DEMO'});
      return;
    }

    const patch = body.patch || {};
    const idx = store.networks.findIndex((n) => n.slug.toLowerCase() === requestedSlug);
    const nowIso = new Date().toISOString();

    if (idx !== -1) {
      const current = store.networks[idx];
      if (current.ownerEmail !== 'demo@hotspot.local') {
        res.status(403).json({error: 'OWNER_AUTH_REQUIRED'});
        return;
      }
      const updated: StoredNetwork = {
        ...current,
        tagline: typeof patch.tagline === 'string' ? patch.tagline : current.tagline,
        welcomeMessage:
          typeof patch.welcomeMessage === 'string' ? patch.welcomeMessage : current.welcomeMessage,
        religiousCard:
          typeof patch.religiousCard === 'string' ? patch.religiousCard : current.religiousCard,
        continueTitle:
          typeof patch.continueTitle === 'string' ? patch.continueTitle : current.continueTitle,
        continueMessage:
          typeof patch.continueMessage === 'string' ? patch.continueMessage : current.continueMessage,
        supportPhone:
          typeof patch.supportPhone === 'string' ? patch.supportPhone : current.supportPhone,
        supportHours:
          typeof patch.supportHours === 'string' ? patch.supportHours : current.supportHours,
        supportMessage:
          typeof patch.supportMessage === 'string' ? patch.supportMessage : current.supportMessage,
        promoBannerText:
          typeof patch.promoBannerText === 'string' ? patch.promoBannerText : current.promoBannerText,
        unifiedWalletCode:
          typeof patch.unifiedWalletCode === 'string'
            ? patch.unifiedWalletCode
            : current.unifiedWalletCode,
        theme: sanitizeTheme(patch.theme, DEFAULT_NETWORK_THEME),
        wallets: Array.isArray(patch.wallets) ? patch.wallets : current.wallets,
        packages: Array.isArray(patch.packages) ? patch.packages : current.packages,
        posLocations: Array.isArray(patch.posLocations) ? patch.posLocations : current.posLocations,
        instructions: Array.isArray(patch.instructions) ? patch.instructions : current.instructions,
        updatedAt: nowIso,
      };
      store.networks[idx] = updated;
      saveStore(store);
      res.json({network: toPublicNetwork(updated)});
      return;
    }

    const demoNet: StoredNetwork = {
      id: crypto.randomUUID(),
      slug: requestedSlug,
      name: 'SMART HOTSPOT PRO',
      ownerEmail: 'demo@hotspot.local',
      passwordHash: hashPassword(crypto.randomBytes(16).toString('hex')),
      tagline: typeof patch.tagline === 'string' ? patch.tagline : '',
      welcomeMessage: typeof patch.welcomeMessage === 'string' ? patch.welcomeMessage : '',
      religiousCard: typeof patch.religiousCard === 'string' ? patch.religiousCard : '',
      continueTitle: typeof patch.continueTitle === 'string' ? patch.continueTitle : '',
      continueMessage: typeof patch.continueMessage === 'string' ? patch.continueMessage : '',
      supportPhone: typeof patch.supportPhone === 'string' ? patch.supportPhone : '',
      supportHours: typeof patch.supportHours === 'string' ? patch.supportHours : '',
      supportMessage: typeof patch.supportMessage === 'string' ? patch.supportMessage : '',
      logoUrl: '',
      promoBannerText: typeof patch.promoBannerText === 'string' ? patch.promoBannerText : '',
      promoBannerUrl: '',
      unifiedWalletCode: typeof patch.unifiedWalletCode === 'string' ? patch.unifiedWalletCode : '',
      theme: sanitizeTheme(patch.theme, DEFAULT_NETWORK_THEME),
      wallets: Array.isArray(patch.wallets) ? patch.wallets : [],
      packages: Array.isArray(patch.packages) ? patch.packages : [],
      posLocations: Array.isArray(patch.posLocations) ? patch.posLocations : [],
      instructions: Array.isArray(patch.instructions) ? patch.instructions : [],
      mikrotikHost: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    store.networks.push(demoNet);
    saveStore(store);
    res.status(201).json({network: toPublicNetwork(demoNet)});
  });

  // Public: redeem / verify card for a specific tenant
  app.post('/api/public/redeem', (req, res) => {
    const body = req.body as {
      networkSlug?: unknown;
      cardNumber?: unknown;
      selectedSpeed?: unknown;
      deviceId?: unknown;
      advancedOptions?: Partial<AdvancedCardOptions>;
    };

    const networkSlug =
      typeof body.networkSlug === 'string' ? body.networkSlug.trim().toLowerCase() : '';
    const cardNumber = typeof body.cardNumber === 'string' ? body.cardNumber.trim() : '';
    const selectedSpeed =
      typeof body.selectedSpeed === 'string' ? body.selectedSpeed.trim() : '';
    const deviceId = typeof body.deviceId === 'string' ? body.deviceId.trim().slice(0, 120) : '';

    if (!CARD_REGEX.test(cardNumber)) {
      res.status(400).json({ok: false, code: 'INVALID_FORMAT'});
      return;
    }

    const store = ensureStore();
    const network = store.networks.find((n) => n.slug.toLowerCase() === networkSlug);
    if (!network) {
      res.status(404).json({ok: false, code: 'NETWORK_NOT_FOUND'});
      return;
    }

    const card = store.cards.find(
      (c) => c.networkId === network.id && c.cardNumber === cardNumber,
    );
    if (!card) {
      res.status(404).json({ok: false, code: 'CARD_NOT_FOUND'});
      return;
    }

    const adv: AdvancedCardOptions = {
      disableUpdates: Boolean(body.advancedOptions?.disableUpdates),
      whatsappFacebookMode:
        body.advancedOptions?.whatsappFacebookMode === 'social_only' ? 'social_only' : 'normal',
      userCount: ['default', '1', '2', '3', '4', '5'].includes(
        String(body.advancedOptions?.userCount),
      )
        ? (String(body.advancedOptions?.userCount) as AdvancedCardOptions['userCount'])
        : 'default',
      deviceBinding: ['none', 'bind', 'unbind'].includes(
        String(body.advancedOptions?.deviceBinding),
      )
        ? (String(body.advancedOptions?.deviceBinding) as AdvancedCardOptions['deviceBinding'])
        : 'none',
      vpnMode:
        body.advancedOptions?.vpnMode === 'disable_all' ? 'disable_all' : 'gaming_calls',
    };

    if (card.status === 'used') {
      if (card.deviceBoundId && deviceId && card.deviceBoundId === deviceId) {
        if (adv.deviceBinding === 'unbind') {
          card.deviceBoundId = null;
          saveStore(store);
        }
        res.json({
          ok: true,
          code: 'RECONNECTED',
          card: {
            id: card.id,
            cardNumber: card.cardNumber,
            password: card.password,
            speedLabel: selectedSpeed || card.speedLabel,
            durationLabel: card.durationLabel,
            price: card.price,
            currency: card.currency,
            status: card.status,
            usedAt: card.usedAt || new Date().toISOString(),
            advancedOptions: card.advancedOptions || adv,
          },
        });
        return;
      }

      res.status(409).json({
        ok: false,
        code: card.deviceBoundId ? 'DEVICE_LOCKED' : 'ALREADY_USED',
        usedAt: card.usedAt,
      });
      return;
    }

    const nowIso = new Date().toISOString();
    card.status = 'used';
    card.usedAt = nowIso;
    card.advancedOptions = adv;
    if (adv.deviceBinding === 'bind' && deviceId) {
      card.deviceBoundId = deviceId;
    } else if (adv.deviceBinding === 'unbind') {
      card.deviceBoundId = null;
    }

    const effectiveSpeed = selectedSpeed || card.speedLabel;

    store.logs.unshift({
      id: crypto.randomUUID(),
      networkId: network.id,
      cardId: card.id,
      cardNumber: card.cardNumber,
      eventType: 'redeem',
      speedLabel: effectiveSpeed,
      durationLabel: card.durationLabel,
      amount: card.price,
      currency: card.currency,
      deviceId,
      details: adv as unknown as Record<string, unknown>,
      createdAt: nowIso,
    });

    saveStore(store);

    res.json({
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
        status: card.status,
        usedAt: nowIso,
        advancedOptions: adv,
      },
    });
  });

  // Admin: Register a brand-new isolated Tenant Network
  app.post('/api/admin/register', (req, res) => {
    const body = req.body as {
      slug?: unknown;
      name?: unknown;
      ownerEmail?: unknown;
      password?: unknown;
    };

    const slug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : '';
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const ownerEmail = typeof body.ownerEmail === 'string' ? body.ownerEmail.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!SLUG_REGEX.test(slug)) {
      res.status(400).json({error: 'INVALID_SLUG'});
      return;
    }
    if (name.length < 2 || name.length > 80) {
      res.status(400).json({error: 'INVALID_NAME'});
      return;
    }
    if (!EMAIL_REGEX.test(ownerEmail)) {
      res.status(400).json({error: 'INVALID_EMAIL'});
      return;
    }
    if (password.length < 6) {
      res.status(400).json({error: 'WEAK_PASSWORD'});
      return;
    }

    const store = ensureStore();
    if (store.networks.some((n) => n.slug.toLowerCase() === slug)) {
      res.status(409).json({error: 'SLUG_TAKEN'});
      return;
    }

    const nowIso = new Date().toISOString();
    const newNetwork: StoredNetwork = {
      id: crypto.randomUUID(),
      slug,
      name,
      ownerEmail,
      passwordHash: hashPassword(password),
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

    store.networks.push(newNetwork);
    saveStore(store);

    const token = signToken({
      networkId: newNetwork.id,
      slug: newNetwork.slug,
      ownerEmail: newNetwork.ownerEmail,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });

    res.status(201).json({
      token,
      network: toPublicNetwork(newNetwork),
    });
  });

  // Admin: Login to an existing isolated Tenant Network
  app.post('/api/admin/login', (req, res) => {
    const body = req.body as {
      slug?: unknown;
      password?: unknown;
    };
    const slug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    const store = ensureStore();
    const network = store.networks.find((n) => n.slug.toLowerCase() === slug);
    if (!network || !verifyPassword(password, network.passwordHash)) {
      res.status(401).json({error: 'INVALID_CREDENTIALS'});
      return;
    }

    const token = signToken({
      networkId: network.id,
      slug: network.slug,
      ownerEmail: network.ownerEmail,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });

    res.json({
      token,
      network: toPublicNetwork(network),
    });
  });

  // Admin: Get authenticated owner's network profile + stats
  app.get('/api/admin/me', requireAuth, (req: AuthedRequest, res) => {
    const store = ensureStore();
    const network = store.networks.find((n) => n.id === req.auth?.networkId);
    if (!network) {
      res.status(404).json({error: 'NETWORK_NOT_FOUND'});
      return;
    }

    const cards = store.cards.filter((c) => c.networkId === network.id);
    const logs = store.logs.filter((l) => l.networkId === network.id).slice(0, 200);
    const usedCards = cards.filter((c) => c.status === 'used');
    const totalSales = usedCards.reduce((sum, c) => sum + Number(c.price || 0), 0);
    const currency =
      network.packages[0]?.currency || usedCards[0]?.currency || cards[0]?.currency || 'ريال';

    const stats: NetworkStats = {
      totalCards: cards.length,
      availableCards: cards.length - usedCards.length,
      usedCards: usedCards.length,
      totalSales,
      currency,
    };

    res.json({
      network: toPublicNetwork(network),
      ownerEmail: network.ownerEmail,
      stats,
      cards,
      logs,
    });
  });

  // Admin: Update authenticated owner's network identity, wallets, packages, POS, instructions
  app.put('/api/admin/network', requireAuth, (req: AuthedRequest, res) => {
    const store = ensureStore();
    const idx = store.networks.findIndex((n) => n.id === req.auth?.networkId);
    if (idx === -1) {
      res.status(404).json({error: 'NETWORK_NOT_FOUND'});
      return;
    }

    const current = store.networks[idx];
    const body = req.body as Partial<PublicNetworkConfig>;

    const nextSlug =
      typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : current.slug;
    if (!SLUG_REGEX.test(nextSlug)) {
      res.status(400).json({error: 'INVALID_SLUG'});
      return;
    }
    if (
      nextSlug !== current.slug &&
      store.networks.some((n) => n.id !== current.id && n.slug.toLowerCase() === nextSlug)
    ) {
      res.status(409).json({error: 'SLUG_TAKEN'});
      return;
    }

    if (body.logoUrl !== undefined && !isSafeImageOrWebUrl(body.logoUrl, true)) {
      res.status(400).json({error: 'INVALID_LOGO_URL'});
      return;
    }
    if (body.promoBannerUrl !== undefined && !isSafeExternalLink(body.promoBannerUrl)) {
      res.status(400).json({error: 'INVALID_BANNER_URL'});
      return;
    }

    const updated: StoredNetwork = {
      ...current,
      slug: nextSlug,
      name:
        typeof body.name === 'string' && body.name.trim()
          ? body.name.trim().slice(0, 100)
          : current.name,
      tagline:
        typeof body.tagline === 'string' ? body.tagline.trim().slice(0, 200) : current.tagline,
      welcomeMessage:
        typeof body.welcomeMessage === 'string'
          ? body.welcomeMessage.trim().slice(0, 400)
          : current.welcomeMessage,
      religiousCard:
        typeof body.religiousCard === 'string'
          ? body.religiousCard.trim().slice(0, 400)
          : current.religiousCard,
      continueTitle:
        typeof body.continueTitle === 'string'
          ? body.continueTitle.trim().slice(0, 120)
          : current.continueTitle || '',
      continueMessage:
        typeof body.continueMessage === 'string'
          ? body.continueMessage.trim().slice(0, 300)
          : current.continueMessage || '',
      supportPhone:
        typeof body.supportPhone === 'string'
          ? body.supportPhone.trim().slice(0, 40)
          : current.supportPhone,
      supportHours:
        typeof body.supportHours === 'string'
          ? body.supportHours.trim().slice(0, 120)
          : current.supportHours || '',
      supportMessage:
        typeof body.supportMessage === 'string'
          ? body.supportMessage.trim().slice(0, 300)
          : current.supportMessage || '',
      logoUrl:
        typeof body.logoUrl === 'string' ? body.logoUrl.trim() : current.logoUrl,
      promoBannerText:
        typeof body.promoBannerText === 'string'
          ? body.promoBannerText.trim().slice(0, 300)
          : current.promoBannerText,
      promoBannerUrl:
        typeof body.promoBannerUrl === 'string'
          ? body.promoBannerUrl.trim().slice(0, 300)
          : current.promoBannerUrl,
      unifiedWalletCode:
        typeof body.unifiedWalletCode === 'string'
          ? body.unifiedWalletCode.trim().slice(0, 60)
          : current.unifiedWalletCode,
      theme: body.theme
        ? sanitizeTheme(body.theme, current.theme || DEFAULT_NETWORK_THEME)
        : current.theme || DEFAULT_NETWORK_THEME,
      mikrotikHost:
        typeof body.mikrotikHost === 'string'
          ? body.mikrotikHost.trim().slice(0, 120)
          : current.mikrotikHost,
      wallets: Array.isArray(body.wallets) ? body.wallets : current.wallets,
      packages: Array.isArray(body.packages) ? body.packages : current.packages,
      posLocations: Array.isArray(body.posLocations) ? body.posLocations : current.posLocations,
      instructions: Array.isArray(body.instructions) ? body.instructions : current.instructions,
      updatedAt: new Date().toISOString(),
    };

    store.networks[idx] = updated;
    saveStore(store);

    res.json({network: toPublicNetwork(updated)});
  });

  // Admin: Generate 1 to 500 pure numeric 8- or 9-digit voucher cards
  app.post('/api/admin/cards/generate', requireAuth, (req: AuthedRequest, res) => {
    const store = ensureStore();
    const network = store.networks.find((n) => n.id === req.auth?.networkId);
    if (!network) {
      res.status(404).json({error: 'NETWORK_NOT_FOUND'});
      return;
    }

    const body = req.body as {
      count?: unknown;
      digits?: unknown;
      speedLabel?: unknown;
      durationLabel?: unknown;
      price?: unknown;
      currency?: unknown;
      batchName?: unknown;
      includePassword?: unknown;
    };

    const count = Number(body.count);
    if (!Number.isInteger(count) || count < 1 || count > 500) {
      res.status(400).json({error: 'INVALID_COUNT'});
      return;
    }

    const digits: 8 | 9 = Number(body.digits) === 9 ? 9 : 8;
    const speedLabel =
      typeof body.speedLabel === 'string' && body.speedLabel.trim()
        ? body.speedLabel.trim().slice(0, 80)
        : 'سرعة متوسطة 2 ميجا';
    const durationLabel =
      typeof body.durationLabel === 'string' && body.durationLabel.trim()
        ? body.durationLabel.trim().slice(0, 60)
        : 'يوم كامل (24 ساعة)';
    const price = Number.isFinite(Number(body.price)) ? Math.max(0, Number(body.price)) : 0;
    const currency =
      typeof body.currency === 'string' && body.currency.trim()
        ? body.currency.trim().slice(0, 20)
        : 'ريال';
    const batchName =
      typeof body.batchName === 'string' ? body.batchName.trim().slice(0, 60) : '';
    const includePassword = Boolean(body.includePassword);

    const existingSet = new Set(
      store.cards.filter((c) => c.networkId === network.id).map((c) => c.cardNumber),
    );

    const nowIso = new Date().toISOString();
    const generated: HotspotCard[] = [];

    for (let i = 0; i < count; i += 1) {
      const cardNumber = generateUniqueNumericVoucher(digits, existingSet);
      const password = includePassword ? String(crypto.randomInt(1000, 9999)) : cardNumber;
      generated.push({
        id: crypto.randomUUID(),
        networkId: network.id,
        cardNumber,
        password,
        speedLabel,
        durationLabel,
        price,
        currency,
        status: 'available',
        deviceBoundId: null,
        batchName,
        usedAt: null,
        createdAt: nowIso,
      });
    }

    store.cards.unshift(...generated);
    store.logs.unshift({
      id: crypto.randomUUID(),
      networkId: network.id,
      cardNumber: `${count} cards`,
      eventType: 'generate',
      speedLabel,
      durationLabel,
      amount: price * count,
      currency,
      details: {count, digits, batchName},
      createdAt: nowIso,
    });

    saveStore(store);

    res.status(201).json({created: generated});
  });

  // Admin: Delete a single card (only if belonging to authenticated tenant)
  app.delete('/api/admin/cards/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = ensureStore();
    const targetId = req.params.id;
    const idx = store.cards.findIndex(
      (c) => c.id === targetId && c.networkId === req.auth?.networkId,
    );
    if (idx === -1) {
      res.status(404).json({error: 'CARD_NOT_FOUND'});
      return;
    }
    store.cards.splice(idx, 1);
    saveStore(store);
    res.json({ok: true});
  });

  // Admin: Reset/Delete cards by status for this tenant
  app.post('/api/admin/cards/bulk-delete', requireAuth, (req: AuthedRequest, res) => {
    const store = ensureStore();
    const filter = (req.body as {status?: string}).status;
    const before = store.cards.length;
    store.cards = store.cards.filter((c) => {
      if (c.networkId !== req.auth?.networkId) return true;
      if (filter === 'used') return c.status !== 'used';
      if (filter === 'available') return c.status !== 'available';
      return false;
    });
    saveStore(store);
    res.json({deletedCount: before - store.cards.length});
  });

  // Serve Vite or static dist
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'mpa',
    });

    app.get('/admin', (_req, res) => {
      res.redirect('/admin.html');
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/admin', (_req, res) => {
      res.sendFile(path.join(distDir, 'admin.html'));
    });
    app.get('/admin.html', (_req, res) => {
      res.sendFile(path.join(distDir, 'admin.html'));
    });
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`SMART HOTSPOT PRO server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
