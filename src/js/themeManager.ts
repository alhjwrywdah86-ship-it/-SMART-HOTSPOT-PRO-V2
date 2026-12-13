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

export function resolveEffectiveTheme(theme?: Partial<NetworkThemeConfig> | null): NetworkThemeConfig {
  const borderPreset =
    theme?.borderPreset === 'red' || theme?.borderPreset === 'custom' || theme?.borderPreset === 'blue'
      ? theme.borderPreset
      : DEFAULT_NETWORK_THEME.borderPreset;

  let borderColor = theme?.borderColor || DEFAULT_NETWORK_THEME.borderColor;
  if (borderPreset === 'blue') borderColor = '#3B82F6';
  else if (borderPreset === 'red') borderColor = '#EF4444';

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

  const borderRgb = hexToRgb(effective.borderColor) || {r: 59, g: 130, b: 246};
  const goldRgb = hexToRgb(effective.lightGoldColor) || {r: 247, g: 223, b: 142};
  const surfaceRgb = hexToRgb(effective.surfaceColor) || {r: 17, g: 27, b: 51};

  root.style.setProperty('--theme-bg', effective.bgColor);
  root.style.setProperty('--theme-surface', effective.surfaceColor);
  root.style.setProperty(
    '--theme-surface-rgba',
    `rgba(${surfaceRgb.r}, ${surfaceRgb.g}, ${surfaceRgb.b}, 0.92)`,
  );
  root.style.setProperty('--theme-gold-light', effective.lightGoldColor);
  root.style.setProperty(
    '--theme-gold-glow',
    `rgba(${goldRgb.r}, ${goldRgb.g}, ${goldRgb.b}, 0.24)`,
  );
  root.style.setProperty('--theme-border-hex', effective.borderColor);
  root.style.setProperty(
    '--theme-border-soft',
    `rgba(${borderRgb.r}, ${borderRgb.g}, ${borderRgb.b}, 0.35)`,
  );
  root.style.setProperty(
    '--theme-border-strong',
    `rgba(${borderRgb.r}, ${borderRgb.g}, ${borderRgb.b}, 0.68)`,
  );
  root.style.setProperty(
    '--theme-border-subtle',
    `rgba(${borderRgb.r}, ${borderRgb.g}, ${borderRgb.b}, 0.2)`,
  );
}
