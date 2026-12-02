const COLOR_HEX_MAP: Record<string, string> = {
  negro: '#111111',
  black: '#111111',
  blanco: '#FFFFFF',
  white: '#FFFFFF',
  hueso: '#F5F2EB',
  crema: '#EFE9DC',
  beige: '#D6C7B2',
  arena: '#C8B89E',
  gris: '#71717A',
  gray: '#71717A',
  grafito: '#3F3F46',
  azul: '#1D4ED8',
  blue: '#1D4ED8',
  marino: '#1E293B',
  navy: '#1E293B',
  celeste: '#93C5FD',
  verde: '#15803D',
  green: '#15803D',
  oliva: '#556B2F',
  olive: '#556B2F',
  salvia: '#84A98C',
  rojo: '#B91C1C',
  red: '#B91C1C',
  vino: '#7F1D1D',
  vinotinto: '#7F1D1D',
  terracota: '#B4533C',
  cafe: '#6F4E37',
  marron: '#6F4E37',
  brown: '#6F4E37',
  camel: '#B5895A',
  rosa: '#E198B4',
  rosado: '#E198B4',
  pink: '#E198B4',
  amarillo: '#CA8A04',
  mostaza: '#B48327',
  naranja: '#C2410C',
  morado: '#6D28D9',
  lila: '#C4B5FD',
};

const LIGHT_COLORS = new Set(['blanco', 'white', 'hueso', 'crema', 'beige']);

function normalizeColorKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

/** Traduce un nombre de color en español/inglés a un tono editorial discreto para swatches. */
export function resolveColorSwatch(colorName: string): {
  hex: string;
  isLight: boolean;
} {
  const key = normalizeColorKey(colorName);
  const direct = COLOR_HEX_MAP[key];
  if (direct) {
    return { hex: direct, isLight: LIGHT_COLORS.has(key) };
  }

  for (const [token, hex] of Object.entries(COLOR_HEX_MAP)) {
    if (key.includes(token)) {
      return { hex, isLight: LIGHT_COLORS.has(token) };
    }
  }

  return { hex: '#A1A1AA', isLight: false };
}
