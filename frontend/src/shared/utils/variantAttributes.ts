export interface VariantAttributeSource {
  color?: string | null;
  size?: string | null;
  attributes?: Record<string, string> | null;
}

/** Determina si un eje de variante representa color (para renderizar muestras visuales). */
export function isColorAxisName(axis: string): boolean {
  return /^color(es)?$/i.test(axis.trim());
}

const FORBIDDEN_ATTRIBUTE_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

/**
 * Devuelve el mapa normalizado `{ [eje]: valor }` de una variante,
 * manteniendo retrocompatibilidad con variantes creadas solo con `color` / `size`.
 */
export function getVariantAttributeMap(
  variant: VariantAttributeSource,
): Record<string, string> {
  const entries = new Map<string, string>();

  if (variant.attributes && typeof variant.attributes === 'object') {
    for (const [rawKey, rawValue] of Object.entries(variant.attributes)) {
      const key = rawKey.trim();
      const value = typeof rawValue === 'string' ? rawValue.trim() : '';
      if (key && value && !FORBIDDEN_ATTRIBUTE_KEYS.has(key.toLowerCase())) {
        entries.set(key, value);
      }
    }
  }

  if (entries.size === 0) {
    if (variant.color?.trim()) entries.set('Color', variant.color.trim());
    if (variant.size?.trim()) entries.set('Talla', variant.size.trim());
  }

  return Object.fromEntries(entries);
}

/** Obtiene el valor de un eje específico en la variante (insensible a mayúsculas). */
export function getVariantAxisValue(
  variant: VariantAttributeSource,
  axis: string,
): string | null {
  const target = axis.trim().toLowerCase();
  if (!target) return null;

  const map = getVariantAttributeMap(variant);
  for (const [key, value] of Object.entries(map)) {
    if (key.toLowerCase() === target) {
      return value;
    }
  }

  if (isColorAxisName(axis) && variant.color?.trim()) {
    return variant.color.trim();
  }
  if (/^(talla|size)$/i.test(target) && variant.size?.trim()) {
    return variant.size.trim();
  }

  return null;
}

/**
 * Resuelve los ejes activos de un producto en orden:
 * 1. Usa `product.variantAxes` si el administrador los configuró explícitamente.
 * 2. Si no, deduce los ejes presentes en las variantes existentes.
 */
export function getProductVariantAxes(
  variantAxes: readonly string[] | undefined,
  variants: readonly VariantAttributeSource[],
): string[] {
  if (variantAxes && variantAxes.length > 0) {
    return variantAxes.map((axis) => axis.trim()).filter(Boolean);
  }

  const seen = new Set<string>();
  const inferred: string[] = [];

  for (const variant of variants) {
    const map = getVariantAttributeMap(variant);
    for (const key of Object.keys(map)) {
      const normalized = key.toLowerCase();
      if (!seen.has(normalized)) {
        seen.add(normalized);
        inferred.push(key);
      }
    }
  }

  return inferred;
}

/** Lista los valores únicos (en orden de aparición) para un eje dado entre las variantes. */
export function getDistinctAxisValues(
  variants: readonly VariantAttributeSource[],
  axis: string,
): string[] {
  const seen = new Set<string>();
  const values: string[] = [];

  for (const variant of variants) {
    const val = getVariantAxisValue(variant, axis);
    if (!val) continue;
    const key = val.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      values.push(val);
    }
  }

  return values;
}

export interface VariantImageOption {
  value: string;
  label: string;
}

export interface VariantWithLabel extends VariantAttributeSource {
  label: string;
}

export interface ProductImageLike {
  id: string;
  url: string;
  color: string | null;
  isPrimary: boolean;
}

/**
 * Genera las opciones a las que el administrador puede asociar una o varias fotos:
 * - Cada valor único por atributo/eje (ej. `Color: Negro`, `Gramaje: 500 gr`).
 * - Y cada variante completa (`label`) cuando no coincide ya con un valor simple,
 *   para permitir fotos exclusivas de una combinación específica.
 */
export function getImageAssociationOptions(
  variantAxes: readonly string[] | undefined,
  variants: readonly VariantWithLabel[],
): VariantImageOption[] {
  const seen = new Set<string>();
  const options: VariantImageOption[] = [];

  const axes = getProductVariantAxes(variantAxes, variants);
  for (const axis of axes) {
    for (const val of getDistinctAxisValues(variants, axis)) {
      const key = val.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      options.push({ value: val, label: `${axis}: ${val}` });
    }
  }

  for (const variant of variants) {
    const label = variant.label.trim();
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    options.push({ value: label, label: `Variante: ${label}` });
  }

  return options;
}

/** Devuelve las claves normalizadas de coincidencia de imagen para una variante en orden de prioridad. */
export function getVariantImageMatchKeys(variant: VariantWithLabel): string[] {
  const seen = new Set<string>();
  const keys: string[] = [];

  const pushKey = (raw?: string | null) => {
    const cleaned = raw?.trim().toLowerCase();
    if (!cleaned || seen.has(cleaned)) return;
    seen.add(cleaned);
    keys.push(cleaned);
  };

  // 1. Coincidencia exacta por variante completa (mayor prioridad)
  pushKey(variant.label);
  // 2. Coincidencia por cada atributo configurado (ej. Color, Gramaje, Sabor...)
  for (const val of Object.values(getVariantAttributeMap(variant))) {
    pushKey(val);
  }
  // 3. Fallback legacy
  pushKey(variant.color);
  pushKey(variant.size);

  return keys;
}

/** Indica si una imagen está asociada a la variante dada (por etiqueta exacta o atributo). */
export function imageMatchesVariant(
  image: Pick<ProductImageLike, 'color'>,
  variant: VariantWithLabel | null,
): boolean {
  const imgTag = image.color?.trim().toLowerCase();
  if (!imgTag || !variant) return false;
  return getVariantImageMatchKeys(variant).includes(imgTag);
}

/**
 * Encuentra el índice de la primera foto asociada a una variante en la galería completa
 * (prioriza coincidencia exacta por `label`, luego por atributos).
 */
export function findFirstImageIndexForVariant<T extends ProductImageLike>(
  images: readonly T[],
  variant: VariantWithLabel | null,
): number {
  if (!variant || images.length === 0) return -1;
  const matchKeys = getVariantImageMatchKeys(variant);
  for (const key of matchKeys) {
    const idx = images.findIndex(
      (img) => img.color?.trim().toLowerCase() === key,
    );
    if (idx !== -1) return idx;
  }
  return -1;
}

/**
 * Resuelve qué variante seleccionar cuando el usuario navega manualmente a una foto en la galería:
 * - Si la foto es general (`!image.color`), devuelve `null` para no alterar la selección actual.
 * - Si la variante actual ya coincide con esa foto, la conserva (permite recorrer varias fotos de la misma variante).
 * - Si pertenece a otra opción/variante, elige la mejor coincidencia intentando conservar ejes secundarios (ej. talla) y stock.
 */
export function findVariantForImage<
  T extends VariantWithLabel & { id: string; stock: number },
>(
  variants: readonly T[],
  image: Pick<ProductImageLike, 'color'>,
  currentVariant: T | null,
  trackInventory = true,
): T | null {
  const imgTag = image.color?.trim().toLowerCase();
  if (!imgTag || variants.length === 0) return null;

  if (currentVariant && imageMatchesVariant(image, currentVariant)) {
    return currentVariant;
  }

  const isAvailable = (v: T) => !trackInventory || v.stock > 0;

  // 1. Coincidencia exacta por etiqueta de variante
  const exactLabelMatches = variants.filter(
    (v) => v.label.trim().toLowerCase() === imgTag,
  );
  if (exactLabelMatches.length > 0) {
    return exactLabelMatches.find(isAvailable) ?? exactLabelMatches[0] ?? null;
  }

  // 2. Coincidencia por cualquier atributo (ej. Gramaje, Color, Sabor)
  const attrMatches = variants.filter((v) => imageMatchesVariant(image, v));
  if (attrMatches.length === 0) return null;

  // Intenta preservar otros atributos de la variante actual (ej. misma talla al cambiar de color)
  if (currentVariant) {
    const currentAttrs = getVariantAttributeMap(currentVariant);
    const sameSecondary = attrMatches.find((candidate) => {
      if (!isAvailable(candidate)) return false;
      const candidateAttrs = getVariantAttributeMap(candidate);
      return Object.entries(currentAttrs).some(
        ([k, val]) =>
          val.toLowerCase() !== imgTag &&
          candidateAttrs[k]?.toLowerCase() === val.toLowerCase(),
      );
    });
    if (sameSecondary) return sameSecondary;
  }

  return attrMatches.find(isAvailable) ?? attrMatches[0] ?? null;
}

/** Devuelve la mejor miniatura para carrito/resumen según la variante elegida. */
export function findPrimaryImageForVariant<T extends ProductImageLike>(
  images: readonly T[],
  variant: VariantWithLabel | null,
): T | null {
  if (images.length === 0) return null;
  if (variant) {
    const matchKeys = getVariantImageMatchKeys(variant);
    for (const key of matchKeys) {
      const match = images.find(
        (img) => img.color?.trim().toLowerCase() === key,
      );
      if (match) return match;
    }
  }
  return images.find((img) => img.isPrimary) ?? images[0] ?? null;
}
