import type {NetworkThemeConfig} from '../types/hotspot';
import {DEFAULT_NETWORK_THEME} from '../types/hotspot';

function hexToRgb(hex: string): {r: number; g: number; b: number} | null {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const num = parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function clamp(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function shiftHex(hex: string, delta: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const toHex = (v: number) => clamp(v).toString(16).padStart(2, '0');
  return `#${toHex(rgb.r + delta)}${toHex(rgb.g + delta)}${toHex(rgb.b + delta)}`;
}

export function resolveEffectiveTheme(theme?: Partial<NetworkThemeConfig> | null): NetworkThemeConfig {
  const borderPreset =
    theme?.borderPreset === 'red' || theme?.borderPreset === 'custom' || theme?.borderPreset === 'blue'
      ? theme.borderPreset
      : DEFAULT_NETWORK_THEME.borderPreset;

  let borderColor = theme?.borderColor || DEFAULT_NETWORK_THEME.borderColor;
  if (borderPreset === 'blue') borderColor = '#2563EB';
  else if (borderPreset === 'red') borderColor = '#DC2626';

  return {
    bgColor: theme?.bgColor || DEFAULT_NETWORK_THEME.bgColor,
    surfaceColor: theme?.surfaceColor || DEFAULT_NETWORK_THEME.surfaceColor,
    lightGoldColor: theme?.lightGoldColor || DEFAULT_NETWORK_THEME.lightGoldColor,
    borderPreset,
    borderColor,
  };
}

export function applyThemeToDocument(theme?: Partial<NetworkThemeConfig> | null): void {
  if (typeof document === 'undefined') return;
  const effective = resolveEffectiveTheme(theme);
  const root = document.documentElement;

  const borderRgb = hexToRgb(effective.borderColor) || {r: 37, g: 99, b: 235};
  const goldRgb = hexToRgb(effective.lightGoldColor) || {r: 250, g: 204, b: 21};
  const surfaceRgb = hexToRgb(effective.surfaceColor) || {r: 18, g: 33, b: 66};

  const goldHi = shiftHex(effective.lightGoldColor, 34);
  const goldDeep = shiftHex(effective.lightGoldColor, -26);

  root.style.setProperty('--theme-bg', effective.bgColor);
  root.style.setProperty('--theme-surface', effective.surfaceColor);
  root.style.setProperty(
    '--theme-surface-rgba',
    `rgba(${surfaceRgb.r}, ${surfaceRgb.g}, ${surfaceRgb.b}, 0.94)`,
  );

  root.style.setProperty('--theme-gold-light', effective.lightGoldColor);
  root.style.setProperty('--theme-gold-hi', goldHi);
  root.style.setProperty('--theme-gold-deep', goldDeep);
  root.style.setProperty(
    '--theme-gold-glow',
    `rgba(${goldRgb.r}, ${goldRgb.g}, ${goldRgb.b}, 0.45)`,
  );

  root.style.setProperty('--theme-border-hex', effective.borderColor);
  root.style.setProperty(
    '--theme-border-soft',
    `rgba(${borderRgb.r}, ${borderRgb.g}, ${borderRgb.b}, 0.72)`,
  );
  root.style.setProperty(
    '--theme-border-strong',
    `rgba(${borderRgb.r}, ${borderRgb.g}, ${borderRgb.b}, 0.95)`,
  );
  root.style.setProperty(
    '--theme-border-subtle',
    `rgba(${borderRgb.r}, ${borderRgb.g}, ${borderRgb.b}, 0.28)`,
  );
}
